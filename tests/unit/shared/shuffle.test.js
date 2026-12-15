/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        shuffle.test.js
 * Description: Unit tests for shuffling a list with an injected random number source.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { pickIndex, shuffle } from '../../../src/shared/shuffle.js';

describe('pickIndex', () => {
	test('pickIndex gives the first index for a random number of 0', () => {
		assert.equal(pickIndex(5, () => 0), 0);
	});

	test('pickIndex gives the last index for a random number just below 1', () => {
		assert.equal(pickIndex(5, () => 0.999999), 4);
	});
});

describe('shuffle', () => {
	test('shuffle keeps every item exactly once', () => {
		const items = ['A', 'B', 'C', 'D', 'E'];

		assert.deepEqual([...shuffle(items, Math.random)].sort(), items);
	});

	test('shuffle leaves the list it was given unchanged', () => {
		const items = ['A', 'B', 'C'];

		shuffle(items, () => 0);

		assert.deepEqual(items, ['A', 'B', 'C']);
	});

	test('shuffle orders the items by the random numbers it is given', () => {
		// With 0 every time, each step swaps the last unshuffled item with the first, rotating the list.
		assert.deepEqual(shuffle(['A', 'B', 'C', 'D'], () => 0), ['B', 'C', 'D', 'A']);
	});

	test('shuffle gives an empty list for an empty list', () => {
		assert.deepEqual(shuffle([], Math.random), []);
	});
});
