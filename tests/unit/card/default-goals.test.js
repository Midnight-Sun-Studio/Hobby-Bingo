/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        default-goals.test.js
 * Description: Unit tests for the default goal list and its square ranges.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CHALLENGING_GOALS, DEFAULT_GOALS, FREE_GOAL } from '../../../src/card/default-goals.js';

// The default goal list in docs/requirements.md (FR-7, FR-25), as [goal, fewest squares, most squares].
const REQUIRED_GOALS = [
	['Un-named Hero or Character', 1, 4],
	['Named Hero or Character', 0, 1],
	['Terrain Piece', 1, 5],
	['Unit of 3+ Models', 1, 5],
	['Unit of 5+ Models', 1, 4],
	['Unit of 10+ Models', 1, 3],
	['Vehicle or Monster', 1, 4],
	['Lord of War or Behemoth', 0, 1],
	['Kitbashed Model', 1, 2],
	['Any Model', 1, 3],
];
// FR-6 asks for a short phrase; the longest default goal is 26 characters, which still fits a phone square.
const SHORT_PHRASE_LENGTH = 30;

describe('default goal list', () => {
	test('the default goals and their ranges match the requirements', () => {
		assert.deepEqual(DEFAULT_GOALS.map(({ max, min, text }) => [text, min, max]), REQUIRED_GOALS);
	});

	test('every default goal is a short text phrase', () => {
		for (const { text } of DEFAULT_GOALS) {
			assert.ok(text.trim() !== '' && text.length <= SHORT_PHRASE_LENGTH, text);
		}
	});

	test('no default goal is listed twice', () => {
		assert.equal(new Set(DEFAULT_GOALS.map(({ text }) => text)).size, DEFAULT_GOALS.length);
	});

	test('the default ranges can fill all 25 squares of a 5x5 card', () => {
		const fewest = DEFAULT_GOALS.reduce((total, { min }) => total + min, 0);
		const most = DEFAULT_GOALS.reduce((total, { max }) => total + max, 0);

		assert.equal(fewest, 8);
		assert.equal(most, 32);
	});

	test('the free centre goal is Any Model, which the list always puts on a card', () => {
		const freeGoal = DEFAULT_GOALS.find(({ text }) => text === FREE_GOAL);

		assert.equal(FREE_GOAL, 'Any Model');
		assert.ok(freeGoal.min >= 1);
	});

	test('the challenging centre goals match the requirements', () => {
		assert.deepEqual(CHALLENGING_GOALS, ['Named Hero or Character', 'Lord of War or Behemoth', 'Army Centrepiece Model']);
	});

	test('every challenging centre goal is a short text phrase', () => {
		assert.ok(CHALLENGING_GOALS.every((text) => text.length <= SHORT_PHRASE_LENGTH));
	});

	test('the challenging centre goals cannot be changed by the code that uses them', () => {
		assert.ok(Object.isFrozen(CHALLENGING_GOALS));
	});

	test('the default goal list cannot be changed by the code that uses it', () => {
		assert.ok(Object.isFrozen(DEFAULT_GOALS));
		assert.ok(DEFAULT_GOALS.every((goal) => Object.isFrozen(goal)));
	});
});
