/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        jsdoc.test.js
 * Description: Checks that ESLint reports exported code with missing or incomplete JSDoc.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { rulesBroken } from './lint-sample.js';

const DOCUMENTED_CODE = `/**
 * The most squares a card can have.
 * @type {number}
 */
export const MAX_SQUARES = 25;

/**
 * A card.
 */
export class Card {
	/**
	 * Makes a card.
	 * @param {string} title - Its title.
	 */
	constructor(title) {
		this.title = title;
	}
}

/**
 * Counts the squares.
 * @param {object} card - The card.
 * @param {string[]} card.squares - Its squares.
 * @returns {number} The number of squares.
 * @throws {RangeError} If there are too many.
 */
export function countSquares({ squares }) {
	if (squares.length > MAX_SQUARES) {
		throw new RangeError('Too many squares.');
	}

	return squares.length;
}
`;
// Each sample breaks one rule.
const INCOMPLETE_SAMPLES = [
	{ code: 'export function count() {}\n', name: 'an exported function with no JSDoc', rule: 'require-jsdoc' },
	{ code: 'export class Card {}\n', name: 'an exported class with no JSDoc', rule: 'require-jsdoc' },
	{ code: 'export const MAX = 25;\n', name: 'an exported constant with no JSDoc', rule: 'require-jsdoc' },
	{
		code: '/**\n * @returns {number} The count.\n */\nexport function count() {\n\treturn 1;\n}\n',
		name: 'a function with no description', rule: 'require-description',
	},
	{ code: '/**\n * @type {number}\n */\nexport const MAX = 25;\n', name: 'a constant with no description', rule: 'require-description' },
	{ code: '/**\n * @see count\n */\nexport class Card {}\n', name: 'a class with no description', rule: 'require-description' },
	{ code: '/**\n * Counts.\n */\nexport function count(card) {\n\tcard();\n}\n', name: 'a missing parameter', rule: 'require-param' },
	{
		code: '/**\n * A card.\n */\nexport class Card {\n\t/**\n\t * Makes a card.\n\t */\n\tconstructor(title) {\n\t\tthis.title = title;\n\t}\n}\n',
		name: 'a missing parameter of a constructor', rule: 'require-param',
	},
	{
		code: '/**\n * Counts.\n * @param {object} card\n */\nexport function count(card) {\n\tcard();\n}\n',
		name: 'a parameter with no description', rule: 'require-param-description',
	},
	{
		code: '/**\n * Counts.\n * @param {object} square - The card.\n */\nexport function count(card) {\n\tcard();\n}\n',
		name: 'a parameter documented under another name', rule: 'check-param-names',
	},
	{ code: '/**\n * Counts.\n */\nexport function count() {\n\treturn 1;\n}\n', name: 'a missing return value', rule: 'require-returns' },
	{
		code: '/**\n * Counts.\n * @returns {number}\n */\nexport function count() {\n\treturn 1;\n}\n',
		name: 'a return value with no description', rule: 'require-returns-description',
	},
	{
		code: '/**\n * Counts.\n */\nexport function count() {\n\tthrow new RangeError(\'No squares.\');\n}\n',
		name: 'an error that is thrown but not documented', rule: 'require-throws',
	},
];
const RULES = 'jsdoc/';

describe('JSDoc', () => {
	test('ESLint accepts exported code that is fully documented', async () => {
		assert.deepEqual(await rulesBroken(DOCUMENTED_CODE, RULES), []);
	});

	test('ESLint accepts a private function or constant with no JSDoc, which the standard does not ask for', async () => {
		assert.deepEqual(await rulesBroken('const MAX = 25;\n\nfunction count() {\n\treturn MAX;\n}\n', RULES), []);
	});

	for (const { code, name, rule } of INCOMPLETE_SAMPLES) {
		test(`ESLint reports ${name}`, async () => {
			assert.ok((await rulesBroken(code, RULES)).includes(`${RULES}${rule}`));
		});
	}
});
