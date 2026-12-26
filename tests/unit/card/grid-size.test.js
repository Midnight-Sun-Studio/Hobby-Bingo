/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        grid-size.test.js
 * Description: Unit tests for the grid sizes a card can have, and working a card's size out from its squares.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_GRID_SIZE, GRID_SIZES, gridSizeOf, isGridSquareCount } from '../../../src/card/grid-size.js';

describe('grid sizes', () => {
	test('a card can be 5x5, 7x7 or 9x9, and starts as 5x5', () => {
		assert.deepEqual(GRID_SIZES, [5, 7, 9]);
		assert.equal(DEFAULT_GRID_SIZE, 5);
	});

	test('the grid sizes cannot be changed by the code that uses them', () => {
		assert.ok(Object.isFrozen(GRID_SIZES));
	});

	test('gridSizeOf gives the number of squares along each side of a card', () => {
		assert.deepEqual([25, 49, 81].map((count) => gridSizeOf(Array(count).fill({}))), [5, 7, 9]);
	});

	test('isGridSquareCount accepts the number of squares on each size of card', () => {
		assert.ok([25, 49, 81].every(isGridSquareCount));
	});

	test('isGridSquareCount refuses any other number of squares', () => {
		for (const count of [0, 9, 24, 26, 36, 48, 64, 80, 82, 121]) {
			assert.equal(isGridSquareCount(count), false, String(count));
		}
	});
});
