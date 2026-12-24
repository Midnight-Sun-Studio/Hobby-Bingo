/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-order.test.js
 * Description: Checks that ESLint reports code that is not in the standard's file order.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { lintSample } from './lint-sample.js';

const TIDY_CODE = `import { start } from './start.js';

const ALPHA = 1;
export const BETA = 2;

let isOpen = false;
const cache = new Map();

class Alpha {}
export class Beta {}

start();

function apply() {}
export function begin() {}
const close = () => {};
export default apply;
`;

describe('order of a file\'s sections', () => {
	test('ESLint accepts imports, constants, state, classes and functions in that order', async () => {
		assert.deepEqual(await orderProblems(TIDY_CODE), []);
	});

	const wrongOrders = [
		{ code: 'const ALPHA = 1;\nimport { start } from \'./start.js\';\n', name: 'an import after a constant' },
		{ code: 'let isOpen = false;\nconst ALPHA = 1;\n', name: 'a constant after module-level state' },
		{ code: 'class Alpha {}\nlet isOpen = false;\n', name: 'module-level state after a class' },
		{ code: 'class Alpha {}\nconst cache = new Map();\n', name: 'state held in a const after a class' },
		{ code: 'function apply() {}\nclass Alpha {}\n', name: 'a class after a function' },
		{ code: 'export function apply() {}\nexport const ALPHA = 1;\n', name: 'an exported constant after an exported function' },
		{ code: 'const apply = () => {};\nconst ALPHA = 1;\n', name: 'a constant after a function held in a const' },
	];

	for (const { code, name } of wrongOrders) {
		test(`ESLint reports ${name}`, async () => {
			const problems = await orderProblems(code);

			assert.equal(problems.length, 1);
			assert.equal(problems[0].line, 2);
		});
	}

	test('the message names the code to move and what it belongs before', async () => {
		const [{ message }] = await orderProblems('function apply() {}\nconst ALPHA = 1;\n');

		assert.match(message, /constant ALPHA.*before.*functions/);
	});

	test('ESLint accepts a constant after a class it uses, because the class has to be defined first', async () => {
		assert.deepEqual(await orderProblems('class Alpha {}\nconst ALPHA = new Alpha();\nfunction apply() {}\n'), []);
	});
});

describe('alphabetical order in a section', () => {
	const wrongOrders = [
		{ code: 'const BETA = 1;\nconst ALPHA = 2;\n', name: 'constants' },
		{ code: 'class Beta {}\nclass Alpha {}\n', name: 'classes' },
		{ code: 'function begin() {}\nfunction apply() {}\n', name: 'functions' },
		{ code: 'function begin() {}\nexport function apply() {}\n', name: 'functions when only one is exported' },
	];

	for (const { code, name } of wrongOrders) {
		test(`ESLint reports ${name} that are not in alphabetical order`, async () => {
			const problems = await orderProblems(code);

			assert.equal(problems.length, 1);
			assert.match(problems[0].message, /alpha|apply/i);
		});
	}

	test('ESLint ignores capitals, so the names read in the order a person expects', async () => {
		assert.deepEqual(await orderProblems('function cardAt() {}\nfunction cardAtTop() {}\nfunction cardboard() {}\n'), []);
	});

	test('ESLint puts a shorter word before a longer one that starts the same', async () => {
		assert.deepEqual(await orderProblems('const CARD_TEXT = 1;\nconst CARDS = 2;\n'), []);
	});

	test('ESLint leaves the order of module-level state alone', async () => {
		assert.deepEqual(await orderProblems('let second = 1;\nlet first = 2;\n'), []);
	});
});

describe('constants that use other constants', () => {
	test('ESLint accepts a constant after its place when it uses one that comes later', async () => {
		assert.deepEqual(await orderProblems('const BETA = 1;\nconst ZETA = 2;\nconst ALPHA = ZETA + 1;\n'), []);
	});

	test('ESLint reports a constant that comes later than the one it uses makes necessary', async () => {
		const problems = await orderProblems('const BETA = 1;\nconst ALPHA = BETA + 1;\nconst ZETA = 2;\nconst GAMMA = 3;\n');

		assert.equal(problems.length, 1);
		assert.match(problems[0].message, /GAMMA/);
	});

	test('ESLint reports another constant that is moved along with them', async () => {
		const problems = await orderProblems('const ZETA = 2;\nconst ALPHA = ZETA + 1;\nconst BETA = 1;\n');

		assert.equal(problems.length, 1);
		assert.match(problems[0].message, /BETA/);
	});

	test('ESLint accepts a constant after its place when it uses another through a function', async () => {
		const code = 'const ZETA = 2;\nconst ALPHA = apply();\nfunction apply() {\n\treturn begin();\n}\nfunction begin() {\n\treturn ZETA;\n}\n';

		assert.deepEqual(await orderProblems(code), []);
	});

	test('ESLint does not mistake a local name for the constant it hides', async () => {
		const problems = await orderProblems('const ZETA = 2;\nconst ALPHA = ((ZETA) => ZETA)(1);\n');

		assert.equal(problems.length, 1);
	});

	test('ESLint copes with two constants that use each other', async () => {
		assert.deepEqual(await orderProblems('const ALPHA = () => BETA;\nconst BETA = () => ALPHA;\n'), []);
	});
});

/**
 * Checks the order of a code sample.
 * @param {string} code - The sample.
 * @returns {Promise<{line: number, message: string}[]>} The problems with its order.
 */
function orderProblems(code) {
	return lintSample(code, { rules: 'hobby-bingo/file-order' });
}
