/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-logic.js
 * Description: Rules for the app version number (VERSION.BUILD.ISSUE), the release notes and the release history, kept free of git and GitHub calls.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Matches a full 40-character commit hash, the only form of commit the release scripts accept.
 * @type {RegExp}
 */
export const COMMIT_HASH_PATTERN = /^[0-9a-f]{40}$/;

// Asked for on each list, so an answer cut short by the page size is noticed instead of silently dropping entries.
const HAS_MORE_FIELD = 'pageInfo { hasNextPage }';
const HISTORY_ASSIGNMENT = /(const RELEASE_HISTORY = Object\.freeze\()\[[\s\S]*\](\);)/;
// Only these issue types count towards the version's ISSUE number and the release notes. Task issues never do.
const LISTED_ISSUE_TYPES = ['Bug', 'Feature'];
// Enough for any one pull request: a commit has at most a handful of pull requests and a pull request a handful of issues.
const MAX_CLOSING_ISSUES = 50;
const MAX_PULL_REQUESTS_PER_COMMIT = 10;
const NO_CHANGES_NOTE = 'No changes to list.\n';
const VERSION_ASSIGNMENT = /(const APP_VERSION = ')(\d+)\.(\d+)\.(\d+)(';)/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/**
 * A Feature, Bug, Task or untyped issue that a pull request closes, as the GitHub GraphQL API returns it.
 * @typedef {object} ClosingIssue
 * @property {{name: string}|null} issueType - The issue's type, or null when it has none.
 * @property {number} number - The issue number.
 * @property {string} title - The issue title.
 */

/**
 * A merged pull request, as the GitHub GraphQL API returns it.
 * @typedef {object} PullRequest
 * @property {{nodes: ClosingIssue[], pageInfo: {hasNextPage: boolean}}} closingIssuesReferences - The issues the pull
 * request closes, and whether GitHub had more than were asked for.
 * @property {{oid: string}|null} mergeCommit - The commit it was merged as, or null while it is open.
 * @property {number} number - The pull request number.
 * @property {string} title - The pull request title.
 */

/**
 * A GitHub release, or the one a deploy is about to create.
 * @typedef {object} GitHubRelease
 * @property {boolean} isDraft - Whether it is still a draft, which only maintainers can see.
 * @property {string|null} notes - Its notes in Markdown, or null when it has none.
 * @property {string|null} publishedAt - When it was published, as an ISO 8601 time in UTC, or null for a draft.
 * @property {string} tag - Its tag, such as "v1.4.83".
 */

/**
 * Builds a GraphQL query that asks, in one request, for the pull requests behind each commit and the issues they close.
 * Each commit is answered under the alias c0, c1 and so on, in the order given.
 * @param {string[]} oids - Full 40-character commit hashes.
 * @returns {string} The query, which takes the repository as the $owner and $name variables.
 * @throws {RangeError} If no commits are given.
 * @throws {TypeError} If a value is not a full commit hash, so nothing else can be written into the query.
 */
export function buildCommitQuery(oids) {
	if (oids.length === 0) {
		throw new RangeError('At least one commit is needed.');
	}

	const commitFields = [
		'... on Commit { oid',
		`associatedPullRequests(first: ${MAX_PULL_REQUESTS_PER_COMMIT}) { nodes { number title mergeCommit { oid }`,
		`closingIssuesReferences(first: ${MAX_CLOSING_ISSUES}) { nodes { number title issueType { name } }`,
		`${HAS_MORE_FIELD} } } ${HAS_MORE_FIELD} } }`,
	].join(' ');
	const commits = oids.map((oid, index) => {
		if (!COMMIT_HASH_PATTERN.test(oid)) {
			throw new TypeError(`Not a full commit hash: ${oid}`);
		}
		return `c${index}: object(oid: "${oid}") { ${commitFields} }`;
	});

	return `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${commits.join(' ')} } }`;
}

/**
 * Builds the history the app's change log shows: every published release, and the one being deployed.
 * @param {GitHubRelease[]} releases - The repository's releases, in any order.
 * @param {GitHubRelease|null} [newRelease] - The release being deployed, when GitHub does not have it yet. It takes the
 * place of any release with the same tag, so no version is listed twice.
 * @returns {{date: string, notes: string, version: string}[]} The releases, newest first.
 */
export function buildReleaseHistory(releases, newRelease = null) {
	const published = releases.filter(({ isDraft, tag }) => !isDraft && tag !== newRelease?.tag);

	return [...(newRelease ? [newRelease] : []), ...published]
		.sort((first, second) => second.publishedAt.localeCompare(first.publishedAt))
		.map(({ notes, publishedAt, tag }) => ({
			date: publishedAt.slice(0, 'YYYY-MM-DD'.length),
			notes: notes ?? '',
			version: tag.replace(/^v/, ''),
		}));
}

/**
 * Writes the release notes: one line per Feature or Bug issue closed by the pull requests, or the pull request itself
 * when it closes none. Task issues are never listed, and each number is listed once.
 * @param {PullRequest[]} pullRequests - The pull requests merged since the previous release, oldest first.
 * @returns {string} Markdown list lines such as "- #83 Show the version", ending with a newline.
 */
export function buildReleaseNotes(pullRequests) {
	const entries = new Map();

	for (const pullRequest of pullRequests) {
		const issues = listedIssues(pullRequest);

		for (const { number, title } of issues.length > 0 ? issues : [pullRequest]) {
			if (!entries.has(number)) {
				entries.set(number, `- #${number} ${title}\n`);
			}
		}
	}

	return entries.size > 0 ? [...entries.values()].join('') : NO_CHANGES_NOTE;
}

/**
 * Picks the ISSUE part of the version: the lowest-numbered Feature or Bug issue the pull request closes, or the pull
 * request's own number when it closes none.
 * @param {PullRequest} pullRequest - The merged pull request.
 * @returns {number} The issue or pull request number.
 */
export function chooseIssueNumber(pullRequest) {
	const numbers = listedIssues(pullRequest).map((issue) => issue.number);

	return numbers.length > 0 ? Math.min(...numbers) : pullRequest.number;
}

/**
 * Finds the pull request that was merged as a commit, ignoring open pull requests that merely contain it.
 * @param {{oid: string, associatedPullRequests: {nodes: PullRequest[], pageInfo: {hasNextPage: boolean}}}|null} commit -
 * The commit from the GraphQL response, or null when GitHub does not know it.
 * @returns {PullRequest|null} The merged pull request, or null when the commit was not merged from one.
 * @throws {Error} If GitHub had more pull requests for the commit, or more closing issues for the merged pull request,
 * than were asked for, since the version or the notes could then be wrong.
 */
export function findMergedPullRequest(commit) {
	if (!commit) {
		return null;
	}

	const { nodes, pageInfo } = commit.associatedPullRequests;
	const merged = nodes.find((pullRequest) => pullRequest.mergeCommit?.oid === commit.oid);

	if (!merged) {
		if (pageInfo?.hasNextPage) {
			throw new Error(`Commit ${commit.oid} has more pull requests than the ${MAX_PULL_REQUESTS_PER_COMMIT} asked for.`);
		}
		return null;
	}
	if (merged.closingIssuesReferences.pageInfo?.hasNextPage) {
		throw new Error(`Pull request #${merged.number} has more closing issues than the ${MAX_CLOSING_ISSUES} asked for.`);
	}
	return merged;
}

/**
 * Joins the parts of the app version.
 * @param {{major: number, build: number, issue: number}} parts - The requirements release, the build number and the
 * issue or pull request number.
 * @returns {string} The version, such as "1.4.83".
 * @throws {RangeError} If a part is not a whole number of zero or more.
 */
export function formatVersion({ major, build, issue }) {
	const parts = [major, build, issue];

	if (!parts.every((part) => Number.isInteger(part) && part >= 0)) {
		throw new RangeError(`Version parts must be whole numbers of zero or more: ${parts.join(', ')}`);
	}

	return parts.join('.');
}

/**
 * Lists the Feature and Bug issues a pull request closes.
 * @param {PullRequest} pullRequest - The merged pull request.
 * @returns {ClosingIssue[]} The issues, in the order GitHub gave them.
 */
function listedIssues(pullRequest) {
	return pullRequest.closingIssuesReferences.nodes.filter((issue) => LISTED_ISSUE_TYPES.includes(issue.issueType?.name));
}

/**
 * Reads the requirements release (the VERSION part) from the source of src/version.js.
 * @param {string} source - The file's text.
 * @returns {number} The first number of the version.
 * @throws {Error} If the file does not set APP_VERSION in the expected form.
 */
export function readMajorVersion(source) {
	const match = VERSION_ASSIGNMENT.exec(source);

	if (!match) {
		throw new Error('The file does not set APP_VERSION to a version such as \'1.0.0\'.');
	}

	return Number(match[2]);
}

/**
 * Splits a list into batches, so a long history can be asked about a few commits at a time.
 * @template T
 * @param {T[]} items - The items to split.
 * @param {number} size - The largest batch size.
 * @returns {T[][]} The batches, in order.
 * @throws {RangeError} If size is not a whole number above zero.
 */
export function splitIntoBatches(items, size) {
	if (!Number.isInteger(size) || size < 1) {
		throw new RangeError(`Batch size must be a whole number above zero: ${size}`);
	}

	const batches = [];
	for (let start = 0; start < items.length; start += size) {
		batches.push(items.slice(start, start + size));
	}
	return batches;
}

/**
 * Replaces the placeholder in the source of src/change-log/release-history.js with the real release history.
 * @param {string} source - The file's text.
 * @param {object[]} history - The releases, as buildReleaseHistory gives them.
 * @returns {string} The file's text with the new history.
 * @throws {Error} If the file does not set RELEASE_HISTORY in the expected form.
 */
export function stampReleaseHistory(source, history) {
	if (!HISTORY_ASSIGNMENT.test(source)) {
		throw new Error('The file does not set RELEASE_HISTORY to a frozen list.');
	}

	const list = JSON.stringify(history, null, '\t');

	// A function, because notes such as "$1" would mean something in a replacement string.
	return source.replace(HISTORY_ASSIGNMENT, (_, start, end) => `${start}${list}${end}`);
}

/**
 * Replaces the version in the source of src/version.js or src/service-worker.js.
 * @param {string} source - The file's text.
 * @param {string} version - The new version, such as "1.4.83".
 * @returns {string} The file's text with the new version.
 * @throws {RangeError} If version is not three dot-separated numbers.
 * @throws {Error} If the file does not set APP_VERSION in the expected form.
 */
export function stampVersion(source, version) {
	if (!VERSION_PATTERN.test(version)) {
		throw new RangeError(`Not a version such as 1.4.83: ${version}`);
	}

	readMajorVersion(source);
	return source.replace(VERSION_ASSIGNMENT, `$1${version}$5`);
}
