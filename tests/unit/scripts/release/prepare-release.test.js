/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        prepare-release.test.js
 * Description: Unit tests for the deploy step that stamps the version and writes the release notes, with git and GitHub faked.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { prepareRelease } from '../../../../scripts/release/prepare-release.js';

const DEPLOYED_SHA = 'd'.repeat(40);
const NOTES_PATH = 'notes.md';
const OLDER_SHA = 'c'.repeat(40);
const REPOSITORY = 'Midnight-Sun-Studio/Hobby-Bingo';
const SERVICE_WORKER_FILE = 'src/service-worker.js';
const SERVICE_WORKER_SOURCE = "const APP_VERSION = '1.0.0';\n";
const VERSION_FILE = 'src/version.js';
const VERSION_SOURCE = "export const APP_VERSION = '1.0.0';\n";

describe('prepareRelease', () => {
	test('stamps VERSION.BUILD.ISSUE into the version file', () => {
		const { files } = runPrepareRelease();

		assert.equal(files.get(VERSION_FILE), "export const APP_VERSION = '1.4.83';\n");
	});

	test('stamps the same version into the service worker, so browsers notice the update', () => {
		const { files } = runPrepareRelease();

		assert.equal(files.get(SERVICE_WORKER_FILE), "const APP_VERSION = '1.4.83';\n");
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
		const graphQlCall = calls.find((call) => call[0] === 'gh');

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
		const notesQueries = calls.filter((call) => call[0] === 'gh').slice(1);

		assert.equal(notesQueries.length, 3);
	});

	test('makes no new release when the tag already exists, as on a re-run', () => {
		const { files, result } = runPrepareRelease({ existingTags: ['v1.4.83'] });

		assert.equal(result.isNewRelease, false);
		assert.equal(files.has(NOTES_PATH), false);
	});

	test('does not ask GitHub for release notes when the tag already exists', () => {
		const { calls } = runPrepareRelease({ existingTags: ['v1.4.83'] });

		assert.equal(calls.filter((call) => call[0] === 'gh').length, 1);
	});

	test('still stamps the version when the tag already exists', () => {
		const { files } = runPrepareRelease({ existingTags: ['v1.4.83'] });

		assert.equal(files.get(VERSION_FILE), "export const APP_VERSION = '1.4.83';\n");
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
 * @returns {{calls: string[][], run: function(string, string[]): string}} The calls made and the fake command runner.
 */
function fakeRepository({
	build = 4,
	commitsSincePrevious = [OLDER_SHA, DEPLOYED_SHA],
	existingTags = [],
	previousTag = 'v1.3.80',
	pullRequests = defaultPullRequests(),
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
		'gh api': (args) => answerGraphQl(args, pullRequests),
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
 * Runs prepareRelease against a fake repository and an in-memory file system.
 * @param {object} [repositoryOptions] - Options for fakeRepository.
 * @param {object} [env] - The environment to pass, when a test needs other values than the defaults.
 * @returns {{calls: string[][], files: Map<string, string>, result: object}} The calls, the files written and the result.
 */
function runPrepareRelease(repositoryOptions, env = { GITHUB_REPOSITORY: REPOSITORY, GITHUB_SHA: DEPLOYED_SHA }) {
	const { calls, run } = fakeRepository(repositoryOptions);
	const files = new Map([[SERVICE_WORKER_FILE, SERVICE_WORKER_SOURCE], [VERSION_FILE, VERSION_SOURCE]]);
	const result = prepareRelease({
		env,
		notesPath: NOTES_PATH,
		readText: (path) => files.get(path),
		run,
		writeText: (path, text) => files.set(path, text),
	});

	return { calls, files, result };
}
