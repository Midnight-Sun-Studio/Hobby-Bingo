/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        prepare-release.js
 * Description: Deploy step that stamps the app version into src/version.js and src/service-worker.js, and writes the release notes for a new version and the release history for the change log.
 *
 * This file is part of Hobby Bingo.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
	buildCommitQuery,
	buildReleaseHistory,
	buildReleaseNotes,
	chooseIssueNumber,
	COMMIT_HASH_PATTERN,
	findMergedPullRequest,
	formatVersion,
	readMajorVersion,
	splitIntoBatches,
	stampReleaseHistory,
	stampVersion,
} from './release-logic.js';

// Keeps each GraphQL request well inside GitHub's size limits, even for the first release, which covers all history.
const COMMITS_PER_QUERY = 50;
const HISTORY_FILE = 'src/change-log/release-history.js';
// Prints one release per line with only what the change log needs, named as GitHubRelease in release-logic.js.
const RELEASE_FIELDS = '.[] | {isDraft: .draft, notes: .body, publishedAt: .published_at, tag: .tag_name}';
const SERVICE_WORKER_FILE = 'src/service-worker.js';
const VERSION_FILE = 'src/version.js';

if (isRunDirectly()) {
	main();
}

/**
 * Asks GitHub for the pull request each commit was merged from, a batch of commits at a time.
 * @param {function(string, string[]): string} run - Runs a command and returns what it prints.
 * @param {{owner: string, name: string}} repository - The repository to ask about.
 * @param {string[]} commits - Full commit hashes.
 * @returns {(import('./release-logic.js').PullRequest|null)[]} The pull request for each commit, or null, in order.
 */
function fetchMergedPullRequests(run, repository, commits) {
	return splitIntoBatches(commits, COMMITS_PER_QUERY).flatMap((batch) => {
		const output = run('gh', [
			'api', 'graphql',
			'-f', `query=${buildCommitQuery(batch)}`,
			'-f', `owner=${repository.owner}`,
			'-f', `name=${repository.name}`,
		]);
		const answers = JSON.parse(output).data.repository;

		return batch.map((_, index) => findMergedPullRequest(answers[`c${index}`]));
	});
}

/**
 * Reads all of the repository's releases from GitHub.
 * @param {function(string, string[]): string} run - Runs a command and returns what it prints.
 * @param {{owner: string, name: string}} repository - The repository to ask about.
 * @returns {import('./release-logic.js').GitHubRelease[]} The releases, drafts included.
 * @throws {Error} If they cannot be read, which stops the deploy before an incomplete history is published.
 */
function fetchReleases(run, { name, owner }) {
	const output = run('gh', ['api', `repos/${owner}/${name}/releases?per_page=100`, '--paginate', '--jq', RELEASE_FIELDS]);

	return output.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

/**
 * Finds the nearest earlier release tag on main's first-parent history.
 * @param {function(string, string[]): string} run - Runs a command and returns what it prints.
 * @param {string} sha - The deployed commit.
 * @returns {string|null} The tag, or null when there has been no release yet.
 */
function findPreviousReleaseTag(run, sha) {
	try {
		return run('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*', '--first-parent', sha]).trim();
	}
	catch {
		// git describe fails when no tag matches, which is the normal case before the first release.
		return null;
	}
}

/**
 * Tells whether this file was started with node, rather than imported by a test.
 * @returns {boolean} True when run as a script.
 */
function isRunDirectly() {
	return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
}

/**
 * Lists the commits on main's first-parent history since the previous release tag, or all of them before the first.
 * @param {function(string, string[]): string} run - Runs a command and returns what it prints.
 * @param {string} sha - The deployed commit.
 * @returns {string[]} Full commit hashes, oldest first.
 */
function listCommitsSincePreviousRelease(run, sha) {
	const previousTag = findPreviousReleaseTag(run, sha);
	const range = previousTag ? `${previousTag}..${sha}` : sha;

	return run('git', ['rev-list', '--first-parent', '--reverse', range]).split('\n').filter(Boolean);
}

/**
 * Runs the step in GitHub Actions: prepares the release and passes the result to later steps as step outputs.
 */
function main() {
	const notesPath = join(process.env.RUNNER_TEMP || tmpdir(), 'release-notes.md');
	const result = prepareRelease({
		env: process.env,
		notesPath,
		now: new Date(),
		readText: (path) => readFileSync(path, 'utf8'),
		run: (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
		writeText: (path, text) => writeFileSync(path, text, 'utf8'),
	});
	const outputs = [
		`is-new-release=${result.isNewRelease}`,
		`notes-path=${notesPath}`,
		`tag=${result.tag}`,
		`version=${result.version}`,
	];

	console.log(`App version ${result.version}${result.isNewRelease ? ', new release' : ', already released'}`);
	if (process.env.GITHUB_OUTPUT) {
		appendFileSync(process.env.GITHUB_OUTPUT, `${outputs.join('\n')}\n`, 'utf8');
	}
}

/**
 * Splits GITHUB_REPOSITORY into its owner and name.
 * @param {string|undefined} value - The repository as owner/name.
 * @returns {{owner: string, name: string}} The owner and name.
 * @throws {Error} If the value is not owner/name.
 */
function parseRepository(value) {
	const [owner, name, extra] = (value || '').split('/');

	if (!owner || !name || extra !== undefined) {
		throw new Error(`GITHUB_REPOSITORY must be owner/name, not "${value}".`);
	}

	return { name, owner };
}

/**
 * Stamps the version for the deployed commit into src/version.js and src/service-worker.js and, when that version has no
 * tag yet, writes its release notes. It also writes the whole release history into the change log's file. The version
 * comes from the last merge that changed src/, so a docs-only commit or a re-run gives the same number as the deploy
 * before it.
 * @param {object} options - What to work on and how to reach git, GitHub and the files.
 * @param {{GITHUB_REPOSITORY: string, GITHUB_SHA: string}} options.env - The repository as owner/name and the deployed commit.
 * @param {string} options.notesPath - Where to write the release notes.
 * @param {Date} options.now - The time of the deploy, which dates a new release in the history.
 * @param {function(string): string} options.readText - Reads a text file.
 * @param {function(string, string[]): string} options.run - Runs a command and returns what it prints.
 * @param {function(string, string): void} options.writeText - Writes a text file.
 * @returns {{isNewRelease: boolean, tag: string, version: string}} The version, its tag, and whether a release is needed.
 * @throws {Error} If the repository is not owner/name, the commit is not a full hash, or the last merge that changed
 * src/ has no merged pull request, the GitHub releases cannot be read, or the version has a tag but no GitHub release.
 */
export function prepareRelease({ env, notesPath, now, readText, run, writeText }) {
	const repository = parseRepository(env.GITHUB_REPOSITORY);
	const sha = env.GITHUB_SHA;

	if (!COMMIT_HASH_PATTERN.test(sha || '')) {
		throw new Error(`GITHUB_SHA must be a full commit hash, not "${sha}".`);
	}
	const versionCommit = run('git', ['rev-list', '-1', '--first-parent', sha, '--', 'src']).trim();
	const build = Number(run('git', ['rev-list', '--count', '--first-parent', sha, '--', 'src']).trim());
	const pullRequest = fetchMergedPullRequests(run, repository, [versionCommit])[0];

	if (!pullRequest) {
		throw new Error(`No merged pull request was found for commit ${versionCommit}.`);
	}

	const source = readText(VERSION_FILE);
	const version = formatVersion({ build, issue: chooseIssueNumber(pullRequest), major: readMajorVersion(source) });
	const tag = `v${version}`;
	writeText(VERSION_FILE, stampVersion(source, version));
	writeText(SERVICE_WORKER_FILE, stampVersion(readText(SERVICE_WORKER_FILE), version));

	const isNewRelease = run('git', ['tag', '--list', tag]).trim() === '';
	let newRelease = null;
	if (isNewRelease) {
		const commits = listCommitsSincePreviousRelease(run, sha);
		const pullRequests = fetchMergedPullRequests(run, repository, commits).filter(Boolean);
		const notes = buildReleaseNotes(pullRequests);
		writeText(notesPath, notes);
		newRelease = { isDraft: false, notes, publishedAt: now.toISOString(), tag };
	}

	const history = buildReleaseHistory(fetchReleases(run, repository), newRelease);
	if (!history.some((release) => release.version === version)) {
		throw new Error(`${tag} has no published GitHub release, so the change log would leave it out. Create the release, or delete the tag, then run the deploy again.`);
	}
	writeText(HISTORY_FILE, stampReleaseHistory(readText(HISTORY_FILE), history));

	return { isNewRelease, tag, version };
}
