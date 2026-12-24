/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-logic.test.js
 * Description: Unit tests for the rules that pick the version number and write the release notes.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	buildCommitQuery,
	buildReleaseHistory,
	buildReleaseNotes,
	chooseIssueNumber,
	findMergedPullRequest,
	formatVersion,
	readMajorVersion,
	splitIntoBatches,
	stampReleaseHistory,
	stampVersion,
} from '../../../../scripts/release/release-logic.js';

const HISTORY_SOURCE = '// header\nexport const RELEASE_HISTORY = Object.freeze([\n\t{ version: \'2.0.0\' },\n]);\n';
const OID_A = 'a'.repeat(40);
const OID_B = 'b'.repeat(40);
const VERSION_SOURCE = 'export const APP_VERSION = \'1.0.0\';\n';

describe('buildCommitQuery', () => {
	test('asks for each commit under its own alias, in order', () => {
		const query = buildCommitQuery([OID_A, OID_B]);

		assert.match(query, new RegExp(`c0: object\\(oid: "${OID_A}"\\)`));
		assert.match(query, new RegExp(`c1: object\\(oid: "${OID_B}"\\)`));
	});

	test('takes the repository owner and name as variables', () => {
		const query = buildCommitQuery([OID_A]);

		assert.match(query, /^query\(\$owner: String!, \$name: String!\)/);
		assert.match(query, /repository\(owner: \$owner, name: \$name\)/);
	});

	test('asks for each pull request merge commit, closing issues and their types', () => {
		const query = buildCommitQuery([OID_A]);

		assert.match(query, /associatedPullRequests/);
		assert.match(query, /mergeCommit \{ oid \}/);
		assert.match(query, /closingIssuesReferences\(first: \d+\) \{ nodes \{ number title issueType \{ name \} \}/);
	});

	test('asks whether there are more pull requests or closing issues than fit in one answer', () => {
		const query = buildCommitQuery([OID_A]);

		assert.equal(query.match(/pageInfo \{ hasNextPage \}/g)?.length, 2);
	});

	test('throws for anything that is not a full commit hash, so nothing else can reach the query', () => {
		assert.throws(() => buildCommitQuery(['abc123']), TypeError);
		assert.throws(() => buildCommitQuery([`${OID_A.slice(1)}"`]), TypeError);
	});

	test('throws when there are no commits to ask about', () => {
		assert.throws(() => buildCommitQuery([]), RangeError);
	});
});

describe('buildReleaseHistory', () => {
	test('gives each release its version, the day it was published and its notes', () => {
		const history = buildReleaseHistory([release('v1.4.83', '2026-12-14T01:01:11Z', '- #83 Show the version\n')]);

		assert.deepEqual(history, [{ date: '2026-12-14', notes: '- #83 Show the version\n', version: '1.4.83' }]);
	});

	test('lists the newest release first, whatever order GitHub gives them in', () => {
		const history = buildReleaseHistory([
			release('v1.9.32', '2026-12-17T07:40:17Z'),
			release('v1.10.36', '2026-12-17T14:38:15Z'),
			release('v1.4.83', '2026-12-14T01:01:11Z'),
		]);

		assert.deepEqual(history.map(({ version }) => version), ['1.10.36', '1.9.32', '1.4.83']);
	});

	test('adds the version being deployed, which has no GitHub release yet', () => {
		const history = buildReleaseHistory(
			[release('v1.4.83', '2026-12-14T01:01:11Z')],
			release('v1.5.13', '2026-12-15T06:10:14.123Z'),
		);

		assert.deepEqual(history.map(({ version }) => version), ['1.5.13', '1.4.83']);
	});

	test('lists the version being deployed once when GitHub has a release for it already', () => {
		const history = buildReleaseHistory(
			[release('v1.5.13', '2026-12-15T06:10:14Z', 'old notes')],
			release('v1.5.13', '2026-12-15T07:00:00.000Z', 'new notes'),
		);

		assert.deepEqual(history.map(({ notes }) => notes), ['new notes']);
	});

	test('leaves out draft releases, which are not published', () => {
		const draft = { ...release('v1.5.13', null), isDraft: true };

		assert.deepEqual(buildReleaseHistory([draft]), []);
	});

	test('gives a release that has no notes an empty text', () => {
		const [entry] = buildReleaseHistory([release('v1.4.83', '2026-12-14T01:01:11Z', null)]);

		assert.equal(entry.notes, '');
	});
});

describe('buildReleaseNotes', () => {
	test('lists the Feature and Bug issues a pull request closes', () => {
		const notes = buildReleaseNotes([pullRequest(84, [
			{ number: 83, title: 'Show the version', type: 'Feature' },
			{ number: 90, title: 'Fix the footer', type: 'Bug' },
		])]);

		assert.equal(notes, '- #83 Show the version\n- #90 Fix the footer\n');
	});

	test('never lists Task issues', () => {
		const notes = buildReleaseNotes([pullRequest(82, [
			{ number: 10, title: 'Local data storage', type: 'Feature' },
			{ number: 11, title: 'Versioned card data format', type: 'Task' },
		])]);

		assert.equal(notes, '- #10 Local data storage\n');
	});

	test('lists the pull request itself when it closes no issue', () => {
		const notes = buildReleaseNotes([pullRequest(81)]);

		assert.equal(notes, '- #81 Pull request 81\n');
	});

	test('lists the pull request itself when it closes only Task or untyped issues', () => {
		const notes = buildReleaseNotes([pullRequest(85, [
			{ number: 20, title: 'A task', type: 'Task' },
			{ number: 21, title: 'No type', type: null },
		])]);

		assert.equal(notes, '- #85 Pull request 85\n');
	});

	test('keeps the order the pull requests were merged in', () => {
		const notes = buildReleaseNotes([pullRequest(81), pullRequest(80)]);

		assert.equal(notes, '- #81 Pull request 81\n- #80 Pull request 80\n');
	});

	test('lists an issue closed by more than one pull request once', () => {
		const issue = { number: 83, title: 'Show the version', type: 'Feature' };

		const notes = buildReleaseNotes([pullRequest(84, [issue]), pullRequest(86, [issue])]);

		assert.equal(notes, '- #83 Show the version\n');
	});

	test('says so when there is nothing to list', () => {
		assert.equal(buildReleaseNotes([]), 'No changes to list.\n');
	});
});

describe('chooseIssueNumber', () => {
	test('uses the Feature issue the pull request closes', () => {
		assert.equal(chooseIssueNumber(pullRequest(84, [{ number: 83, title: 'Version', type: 'Feature' }])), 83);
	});

	test('uses the Bug issue the pull request closes', () => {
		assert.equal(chooseIssueNumber(pullRequest(91, [{ number: 90, title: 'Footer', type: 'Bug' }])), 90);
	});

	test('uses the lowest numbered Feature or Bug issue when there are several', () => {
		const pr = pullRequest(95, [
			{ number: 93, title: 'Second', type: 'Bug' },
			{ number: 92, title: 'First', type: 'Feature' },
		]);

		assert.equal(chooseIssueNumber(pr), 92);
	});

	test('ignores Task issues, even when their number is lower', () => {
		const pr = pullRequest(82, [
			{ number: 11, title: 'A task', type: 'Task' },
			{ number: 10, title: 'Local data storage', type: 'Feature' },
			{ number: 9, title: 'Another task', type: 'Task' },
		]);

		assert.equal(chooseIssueNumber(pr), 10);
	});

	test('uses the pull request number when it closes only Task or untyped issues', () => {
		const pr = pullRequest(85, [
			{ number: 20, title: 'A task', type: 'Task' },
			{ number: 21, title: 'No type', type: null },
		]);

		assert.equal(chooseIssueNumber(pr), 85);
	});

	test('uses the pull request number when it closes no issue', () => {
		assert.equal(chooseIssueNumber(pullRequest(81)), 81);
	});
});

describe('findMergedPullRequest', () => {
	test('finds the pull request that was merged as this commit', () => {
		const merged = pullRequest(82);
		const commit = { associatedPullRequests: { nodes: [{ mergeCommit: { oid: OID_B }, number: 70 }, merged] }, oid: OID_A };

		assert.equal(findMergedPullRequest(commit), merged);
	});

	test('ignores pull requests that only contain the commit or are still open', () => {
		const commit = { associatedPullRequests: { nodes: [{ mergeCommit: null, number: 90 }] }, oid: OID_A };

		assert.equal(findMergedPullRequest(commit), null);
	});

	test('returns null for a commit GitHub does not know', () => {
		assert.equal(findMergedPullRequest(null), null);
	});

	test('throws when GitHub has more pull requests for the commit than were asked for and none was merged as it', () => {
		const commit = {
			associatedPullRequests: { nodes: [{ mergeCommit: null, number: 90 }], pageInfo: { hasNextPage: true } },
			oid: OID_A,
		};

		assert.throws(() => findMergedPullRequest(commit), /more pull requests/);
	});

	test('throws when the merged pull request closes more issues than were asked for', () => {
		const merged = { ...pullRequest(82), closingIssuesReferences: { nodes: [], pageInfo: { hasNextPage: true } } };
		const commit = { associatedPullRequests: { nodes: [merged] }, oid: OID_A };

		assert.throws(() => findMergedPullRequest(commit), /more closing issues/);
	});
});

describe('formatVersion', () => {
	test('joins the version, build and issue numbers with dots', () => {
		assert.equal(formatVersion({ build: 4, issue: 83, major: 1 }), '1.4.83');
	});

	test('throws when a part is not a whole number of zero or more', () => {
		assert.throws(() => formatVersion({ build: -1, issue: 83, major: 1 }), RangeError);
		assert.throws(() => formatVersion({ build: 4, issue: 8.5, major: 1 }), RangeError);
		assert.throws(() => formatVersion({ build: 4, issue: 83, major: Number.NaN }), RangeError);
	});
});

describe('readMajorVersion', () => {
	test('reads the first number of the version in the version file', () => {
		assert.equal(readMajorVersion('export const APP_VERSION = \'2.0.0\';\n'), 2);
	});

	test('throws when the file has no version in the expected form', () => {
		assert.throws(() => readMajorVersion('export const VERSION = 1;'), Error);
	});
});

describe('splitIntoBatches', () => {
	test('splits a list into batches of the given size, keeping the order', () => {
		assert.deepEqual(splitIntoBatches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
	});

	test('gives no batches for an empty list', () => {
		assert.deepEqual(splitIntoBatches([], 2), []);
	});

	test('throws when the batch size is not a whole number above zero', () => {
		assert.throws(() => splitIntoBatches([1], 0), RangeError);
	});
});

describe('stampReleaseHistory', () => {
	test('replaces the placeholder with the history and keeps the rest of the file', () => {
		const stamped = stampReleaseHistory(HISTORY_SOURCE, [{ version: '1.4.83' }]);

		assert.equal(stamped, '// header\nexport const RELEASE_HISTORY = Object.freeze([\n\t{\n\t\t"version": "1.4.83"\n\t}\n]);\n');
	});

	test('writes notes that hold quotes, line breaks and replacement patterns exactly as they are', async () => {
		const notes = '- #1 Say "hi" and \'bye\' `${x}` \\ $1 $& $\'\r\n- #2 ]); */ </script>\u2028\n';

		const stamped = stampReleaseHistory(HISTORY_SOURCE, [{ notes }]);
		const { RELEASE_HISTORY } = await import(`data:text/javascript,${encodeURIComponent(stamped)}`);

		assert.deepEqual(RELEASE_HISTORY, [{ notes }]);
	});

	test('throws when the file has no history to replace', () => {
		assert.throws(() => stampReleaseHistory('export const HISTORY = [];', []), /RELEASE_HISTORY/);
	});
});

describe('stampVersion', () => {
	test('replaces the version in the version file and keeps the rest', () => {
		const source = `// header\n${VERSION_SOURCE}// footer\n`;

		assert.equal(stampVersion(source, '1.4.83'), '// header\nexport const APP_VERSION = \'1.4.83\';\n// footer\n');
	});

	test('throws when the new version is not three dot-separated numbers', () => {
		assert.throws(() => stampVersion(VERSION_SOURCE, '1.4'), RangeError);
		assert.throws(() => stampVersion(VERSION_SOURCE, '1.4.83\'; alert(1); \''), RangeError);
	});

	test('throws when the file has no version to replace', () => {
		assert.throws(() => stampVersion('export const VERSION = 1;', '1.4.83'), Error);
	});
});

/**
 * Builds a merged pull request record in the shape the GitHub GraphQL API returns.
 * @param {number} number - The pull request number.
 * @param {{number: number, title: string, type: string|null}[]} [issues] - The issues it closes.
 * @returns {object} The pull request record.
 */
function pullRequest(number, issues = []) {
	return {
		closingIssuesReferences: {
			nodes: issues.map(({ number: issueNumber, title, type }) => ({
				issueType: type ? { name: type } : null,
				number: issueNumber,
				title,
			})),
			pageInfo: { hasNextPage: false },
		},
		mergeCommit: { oid: OID_A },
		number,
		title: `Pull request ${number}`,
	};
}

/**
 * Builds a release in the shape the deploy reads from GitHub.
 * @param {string} tag - The release's tag.
 * @param {string|null} publishedAt - When it was published, or null for a draft.
 * @param {string|null} [notes] - Its notes, or null when it has none.
 * @returns {object} The release.
 */
function release(tag, publishedAt, notes = '- #1 A change\n') {
	return { isDraft: false, notes, publishedAt, tag };
}
