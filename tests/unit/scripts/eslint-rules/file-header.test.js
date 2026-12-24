/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-header.test.js
 * Description: Checks that ESLint reports a file header that is missing, wrongly worded or names another file.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { lintSample } from './lint-sample.js';

const CODE = '\nstart();\n';
const HEADER = `/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        sample.js
 * Description: Shows what a header looks like.
 *
 * This file is part of Hobby Bingo.
 */
`;
// Each sample is worded wrongly in one way.
const WRONG_WORDING = [
	{ change: ['2026', '26'], name: 'a year that is not four digits' },
	{ change: ['Midnight Sun Studio', 'Someone Else'], name: 'another owner' },
	{ change: [' * Description: Shows what a header looks like.\n', ''], name: 'no description line' },
	{ change: ['Shows what a header looks like.', ''], name: 'an empty description' },
	{ change: ['File:        ', 'File: '], name: 'a file name that is not lined up' },
	{ change: ['part of Hobby Bingo', 'part of a game'], name: 'another project' },
	{ change: ['/*\n', '/**\n'], name: 'a JSDoc comment in place of a plain one' },
];

describe('file header', () => {
	test('ESLint accepts a header worded as the standard asks', async () => {
		assert.deepEqual(await headerProblems(HEADER + CODE), []);
	});

	test('ESLint accepts a header with Windows line endings, which Git gives files on Windows', async () => {
		assert.deepEqual(await headerProblems((HEADER + CODE).replaceAll('\n', '\r\n')), []);
	});

	test('ESLint reports a file with no header', async () => {
		assert.match((await headerProblems(CODE)).join(), /no header/);
	});

	test('ESLint reports a file that starts with another kind of comment', async () => {
		assert.match((await headerProblems(`// Starts the app.\n${CODE}`)).join(), /no header/);
	});

	test('ESLint reports a header that is not at the top of the file', async () => {
		assert.match((await headerProblems(`start();\n\n${HEADER}`)).join(), /no header/);
	});

	test('ESLint reports an empty file, which has no header either', async () => {
		assert.match((await headerProblems('')).join(), /no header/);
	});

	for (const { change, name } of WRONG_WORDING) {
		test(`ESLint reports a header with ${name}`, async () => {
			assert.match((await headerProblems(HEADER.replace(...change) + CODE)).join(), /worded/);
		});
	}

	test('ESLint reports a File line that names another file, and says which name it should be', async () => {
		const problems = await headerProblems(HEADER + CODE, 'src/card/other.js');

		assert.equal(problems.length, 1);
		assert.match(problems[0], /sample\.js.*other\.js/);
	});
});

/**
 * Checks the header of a code sample.
 * @param {string} code - The sample.
 * @param {string} [filePath] - The file it stands for.
 * @returns {Promise<string[]>} The messages about its header.
 */
async function headerProblems(code, filePath) {
	return (await lintSample(code, { filePath, rules: 'hobby-bingo/file-header' })).map(({ message }) => message);
}
