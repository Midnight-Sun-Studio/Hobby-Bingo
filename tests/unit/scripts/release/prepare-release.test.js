/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        prepare-release.test.js
 * Description: Unit tests for the deploy step that stamps the version and writes the release notes and history, with git and GitHub faked.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { prepareRelease } from '../../../../scripts/release/prepare-release.js';

const DEPLOYED_SHA = 'd'.repeat(40);
const HISTORY_FILE = 'src/change-log/release-history.js';
const HISTORY_SOURCE = 'export const RELEASE_HISTORY = Object.freeze([\n]);\n';
const NOTES_PATH = 'notes.md';
const NOW = new Date('2026-12-14T01:00:00Z');
const OLDER_SHA = 'c'.repeat(40);
const PREVIOUS_RELEASE = { isDraft: false, notes: '- #80 Use the custom domain\n', publishedAt: '2026-12-13T09:00:00Z', tag: 'v1.3.80' };
const RELEASED = { isDraft: false, notes: '- #83 Edited on GitHub\n', publishedAt: '2026-12-14T01:01:11Z', tag: 'v1.4.83' };
const REPOSITORY = 'Midnight-Sun-Studio/Hobby-Bingo';
const SERVICE_WORKER_FILE = 'src/service-worker.js';
const SERVICE_WORKER_SOURCE = 'const APP_VERSION = \'1.0.0\';\n';
const VERSION_FILE = 'src/version.js';
const VERSION_SOURCE = 'export const APP_VERSION = \'1.0.0\';\n';

describe('prepareRelease', () => {
	test('stamps VERSION.BUILD.ISSUE into the version file', () => {
		const { files } = runPrepareRelease();

		assert.equal(files.get(VERSION_FILE), 'export const APP_VERSION = \'1.4.83\';\n');
	});

	test('stamps the same version into the service worker, so browsers notice the update', () => {
		const { files } = runPrepareRelease();

		assert.equal(files.get(SERVICE_WORKER_FILE), 'const APP_VERSION = \'1.4.83\';\n');
	});

	test('returns the version and its tag', () => {
		const { result } = runPrepareRelease();

		assert.equal(result.version, '1.4.83');
		assert.equal(result.tag, 'v1.4.83');
	});

	test('takes the version from the last merge that changed the app, so a re-run gives the same number', () => {
		const { calls } = runPrepareRelease();

		assert.ok(calls.some((call) => call.join(' ') === `git rev-list -1 --first-parent ${DEPLOYED_SHA} -- src`));
		assert.ok(calls.some((call) => call.join(' ') === `git rev-list --count --first-parent ${DEPLOYED_SHA} -- src`));
	});

	test('passes the repository owner and name to GitHub as variables', () => {
		const { calls } = runPrepareRelease();
		const [graphQlCall] = graphQlCalls(calls);

		assert.ok(graphQlCall.includes('owner=Midnight-Sun-Studio'));
		assert.ok(graphQlCall.includes('name=Hobby-Bingo'));
	});

	test('reports a new release when the version has no tag yet', () => {
		const { result } = runPrepareRelease();

		assert.equal(result.isNewRelease, true);
	});

	test('covers the merges since the previous release tag', () => {
		const { calls } = runPrepareRelease();

		assert.ok(calls.some((call) => call.join(' ') === `git rev-list --first-parent --reverse v1.3.80..${DEPLOYED_SHA}`));
	});

	test('writes release notes for every pull request in those merges', () => {
		const { files } = runPrepareRelease();

		assert.equal(files.get(NOTES_PATH), '- #81 [Chore] Serve from the root\n- #83 Show the version\n');
	});

	test('covers the whole history when there is no earlier release tag', () => {
		const { calls } = runPrepareRelease({ previousTag: null });

		assert.ok(calls.some((call) => call.join(' ') === `git rev-list --first-parent --reverse ${DEPLOYED_SHA}`));
	});

	test('skips commits that were not merged from a pull request', () => {
		const pullRequests = { ...defaultPullRequests(), [OLDER_SHA]: null };

		const { files } = runPrepareRelease({ pullRequests });

		assert.equal(files.get(NOTES_PATH), '- #83 Show the version\n');
	});

	test('asks GitHub about at most 50 commits at a time', () => {
		const commits = Array.from({ length: 120 }, (_, index) => index.toString(16).padStart(40, '0'));

		const { calls } = runPrepareRelease({ commitsSincePrevious: [...commits, DEPLOYED_SHA] });
		const notesQueries = graphQlCalls(calls).slice(1);

		assert.equal(notesQueries.length, 3);
	});

	test('makes no new release when the tag already exists, as on a re-run', () => {
		const { files, result } = runPrepareRelease(alreadyReleased());

		assert.equal(result.isNewRelease, false);
		assert.equal(files.has(NOTES_PATH), false);
	});

	test('does not ask GitHub for release notes when the tag already exists', () => {
		const { calls } = runPrepareRelease(alreadyReleased());

		assert.equal(graphQlCalls(calls).length, 1);
	});

	test('still stamps the version when the tag already exists', () => {
		const { files } = runPrepareRelease(alreadyReleased());

		assert.equal(files.get(VERSION_FILE), 'export const APP_VERSION = \'1.4.83\';\n');
	});

	test('writes the release history with the new version, its notes and today\'s date above the GitHub releases', () => {
		const { files } = runPrepareRelease();

		assert.deepEqual(writtenHistory(files), [
			{ date: '2026-12-14', notes: '- #81 [Chore] Serve from the root\n- #83 Show the version\n', version: '1.4.83' },
			{ date: '2026-12-13', notes: '- #80 Use the custom domain\n', version: '1.3.80' },
		]);
	});

	test('reads every page of the repository\'s releases', () => {
		const { calls } = runPrepareRelease();
		const releasesCall = calls.find((call) => call.some((arg) => arg.includes('/releases')));

		assert.ok(releasesCall.includes(`repos/${REPOSITORY}/releases?per_page=100`));
		assert.ok(releasesCall.includes('--paginate'));
	});

	test('writes the release history from GitHub alone when the version is already released, as on a re-run', () => {
		const { files } = runPrepareRelease(alreadyReleased());

		assert.deepEqual(writtenHistory(files), [
			{ date: '2026-12-14', notes: '- #83 Edited on GitHub\n', version: '1.4.83' },
			{ date: '2026-12-13', notes: '- #80 Use the custom domain\n', version: '1.3.80' },
		]);
	});

	test('writes the release history when there is no earlier release', () => {
		const { files } = runPrepareRelease({ previousTag: null, releases: [] });

		assert.deepEqual(writtenHistory(files).map(({ version }) => version), ['1.4.83']);
	});

	test('throws when the GitHub releases cannot be read, so an incomplete history is never published', () => {
		assert.throws(() => runPrepareRelease({ releases: null }), /HTTP 502/);
	});

	test('throws when the version has a tag but no GitHub release, so the history never leaves it out', () => {
		assert.throws(() => runPrepareRelease({ existingTags: ['v1.4.83'] }), /v1\.4\.83 has no published GitHub release/);
	});

	test('throws when the last merge that changed the app did not come from a pull request', () => {
		const pullRequests = { ...defaultPullRequests(), [DEPLOYED_SHA]: null };

		assert.throws(() => runPrepareRelease({ pullRequests }), /No merged pull request/);
	});

	test('throws when the repository is not given as owner/name', () => {
		const env = { GITHUB_REPOSITORY: 'Hobby-Bingo', GITHUB_SHA: DEPLOYED_SHA };

		assert.throws(() => runPrepareRelease({}, env), /GITHUB_REPOSITORY/);
	});

	test('throws when the deployed commit is not a full commit hash, before running git', () => {
		const env = { GITHUB_REPOSITORY: REPOSITORY, GITHUB_SHA: undefined };

		assert.throws(() => runPrepareRelease({}, env), /GITHUB_SHA/);
	});
});

/**
 * Describes a repository whose deployed version has been released, as when a deploy is re-run.
 * @returns {object} Options for fakeRepository.
 */
function alreadyReleased() {
	return { existingTags: ['v1.4.83'], releases: [RELEASED, PREVIOUS_RELEASE] };
}

/**
 * Answers a batched commit query with the fake pull requests.
 * @param {string[]} args - The gh api graphql arguments.
 * @param {Object<string, object|null>} pullRequests - The merged pull request for each commit.
 * @returns {string} The JSON response.
 */
function answerGraphQl(args, pullRequests) {
	const query = args.find((arg) => arg.startsWith('query=')) || '';
	const repository = {};

	for (const [, alias, oid] of query.matchAll(/(c\d+): object\(oid: "([0-9a-f]{40})"\)/g)) {
		const pr = pullRequests[oid];
		repository[alias] = {
			associatedPullRequests: { nodes: pr ? [{ ...pr, mergeCommit: { oid } }] : [], pageInfo: { hasNextPage: false } },
			oid,
		};
	}

	return JSON.stringify({ data: { repository } });
}

/**
 * Answers the request for the repository's releases, one JSON object per line as gh prints them.
 * @param {object[]|null} releases - The releases, or null when GitHub cannot be reached.
 * @returns {string} What gh prints.
 * @throws {Error} If releases is null, as when gh fails.
 */
function answerReleases(releases) {
	if (!releases) {
		throw new Error('gh: HTTP 502');
	}

	return releases.map((release) => `${JSON.stringify(release)}\n`).join('');
}

/**
 * The pull requests behind the two default commits: a chore with no issue, then a feature.
 * @returns {Object<string, object>} The merged pull request for each commit.
 */
function defaultPullRequests() {
	return {
		[DEPLOYED_SHA]: {
			closingIssuesReferences: {
				nodes: [{ issueType: { name: 'Feature' }, number: 83, title: 'Show the version' }],
				pageInfo: { hasNextPage: false },
			},
			number: 84,
			title: '[Feature #83] Show the version',
		},
		[OLDER_SHA]: {
			closingIssuesReferences: { nodes: [], pageInfo: { hasNextPage: false } },
			number: 81,
			title: '[Chore] Serve from the root',
		},
	};
}

/**
 * Builds a fake git and GitHub that answer the commands prepareRelease runs.
 * @param {object} [options] - How the fake repository looks.
 * @param {number} [options.build] - The number of merges that changed src/.
 * @param {string[]} [options.commitsSincePrevious] - First-parent commits after the previous release tag, oldest first.
 * @param {string[]} [options.existingTags] - Tags that already exist.
 * @param {string|null} [options.previousTag] - The nearest earlier release tag, or null when there is none.
 * @param {Object<string, object|null>} [options.pullRequests] - The merged pull request for each commit.
 * @param {object[]|null} [options.releases] - The GitHub releases, or null when they cannot be read.
 * @returns {{calls: string[][], run: function(string, string[]): string}} The calls made and the fake command runner.
 */
function fakeRepository({
	build = 4,
	commitsSincePrevious = [OLDER_SHA, DEPLOYED_SHA],
	existingTags = [],
	previousTag = 'v1.3.80',
	pullRequests = defaultPullRequests(),
	releases = [PREVIOUS_RELEASE],
} = {}) {
	const calls = [];
	const answers = {
		'git describe': () => {
			if (!previousTag) {
				throw new Error('fatal: No names found, cannot describe anything.');
			}
			return `${previousTag}\n`;
		},
		'git rev-list': (args) => {
			if (args.includes('--count')) {
				return `${build}\n`;
			}
			if (args.includes('-1')) {
				return `${DEPLOYED_SHA}\n`;
			}
			return `${commitsSincePrevious.join('\n')}\n`;
		},
		'git tag': (args) => (existingTags.includes(args.at(-1)) ? `${args.at(-1)}\n` : ''),
		'gh api': (args) => (args[1] === 'graphql' ? answerGraphQl(args, pullRequests) : answerReleases(releases)),
	};

	return {
		calls,
		run: (command, args) => {
			calls.push([command, ...args]);
			return answers[`${command} ${args[0]}`](args);
		},
	};
}

/**
 * Picks out the pull request questions among the commands that were run.
 * @param {string[][]} calls - Every command, with its arguments.
 * @returns {string[][]} The GraphQL requests to GitHub.
 */
function graphQlCalls(calls) {
	return calls.filter(([command, , target]) => command === 'gh' && target === 'graphql');
}

/**
 * Runs prepareRelease against a fake repository and an in-memory file system.
 * @param {object} [repositoryOptions] - Options for fakeRepository.
 * @param {object} [env] - The environment to pass, when a test needs other values than the defaults.
 * @returns {{calls: string[][], files: Map<string, string>, result: object}} The calls, the files written and the result.
 */
function runPrepareRelease(repositoryOptions, env = { GITHUB_REPOSITORY: REPOSITORY, GITHUB_SHA: DEPLOYED_SHA }) {
	const { calls, run } = fakeRepository(repositoryOptions);
	const files = new Map([[HISTORY_FILE, HISTORY_SOURCE], [SERVICE_WORKER_FILE, SERVICE_WORKER_SOURCE], [VERSION_FILE, VERSION_SOURCE]]);
	const result = prepareRelease({
		env,
		notesPath: NOTES_PATH,
		now: NOW,
		readText: (path) => files.get(path),
		run,
		writeText: (path, text) => files.set(path, text),
	});

	return { calls, files, result };
}

/**
 * Reads the release history that was written into its file.
 * @param {Map<string, string>} files - The files after the run.
 * @returns {object[]} The releases, in the order they were written.
 */
function writtenHistory(files) {
	return JSON.parse(/Object\.freeze\((\[[\s\S]*\])\);/.exec(files.get(HISTORY_FILE))[1]);
}
