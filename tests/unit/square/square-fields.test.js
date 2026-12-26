/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-fields.test.js
 * Description: Unit tests for checking an edited goal and completion date, and listing the squares a photo can move to.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_GOALS } from '../../../src/card/default-goals.js';
import { EARLIEST_DATE, GOAL_MAX_LENGTH, listMoveTargets, readCompletionDate, readGoal } from '../../../src/square/square-fields.js';

const TODAY = '2027-03-10';

describe('listMoveTargets', () => {
	const squares = Array.from({ length: 25 }, (_, index) => ({ goal: `Goal ${index}`, id: `s${index}` }));

	test('listMoveTargets lists every square but the one the photo is on', () => {
		const targets = listMoveTargets(squares, 's7');

		assert.equal(targets.length, 24);
		assert.ok(targets.every(({ square }) => square.id !== 's7'));
	});

	test('listMoveTargets gives each square\'s row and column, counting from 1', () => {
		const targets = listMoveTargets(squares, 's7');

		assert.deepEqual(targets[0], { column: 1, row: 1, square: squares[0] });
		assert.deepEqual(targets.find(({ square }) => square.id === 's8'), { column: 4, row: 2, square: squares[8] });
		assert.deepEqual(targets.at(-1), { column: 5, row: 5, square: squares[24] });
	});

	test('listMoveTargets gives the rows and columns of a larger card', () => {
		const largeSquares = Array.from({ length: 81 }, (_, index) => ({ goal: `Goal ${index}`, id: `s${index}` }));
		const targets = listMoveTargets(largeSquares, 's0');

		assert.deepEqual(targets.find(({ square }) => square.id === 's8'), { column: 9, row: 1, square: largeSquares[8] });
		assert.deepEqual(targets.at(-1), { column: 9, row: 9, square: largeSquares[80] });
	});
});

describe('readCompletionDate', () => {
	test('readCompletionDate accepts today and earlier days', () => {
		assert.deepEqual(readCompletionDate(TODAY, TODAY), { completedOn: TODAY, error: null });
		assert.deepEqual(readCompletionDate('2026-12-31', TODAY), { completedOn: '2026-12-31', error: null });
	});

	test('readCompletionDate refuses a date that is empty or does not exist', () => {
		assert.deepEqual(readCompletionDate('', TODAY), { completedOn: null, error: 'missing' });
		assert.deepEqual(readCompletionDate('2027-02-30', TODAY), { completedOn: null, error: 'missing' });
	});

	test('readCompletionDate refuses a day that has not come yet', () => {
		assert.deepEqual(readCompletionDate('2027-03-11', TODAY), { completedOn: null, error: 'future' });
	});

	test('readCompletionDate refuses a year typed with too few digits', () => {
		assert.deepEqual(readCompletionDate('0027-03-10', TODAY), { completedOn: null, error: 'tooEarly' });
		assert.deepEqual(readCompletionDate(EARLIEST_DATE, TODAY), { completedOn: EARLIEST_DATE, error: null });
	});
});

describe('readGoal', () => {
	test('readGoal takes surrounding and repeated spaces off the goal', () => {
		assert.deepEqual(readGoal('  Paint   a dragon '), { error: null, goal: 'Paint a dragon' });
	});

	test('readGoal refuses an empty goal', () => {
		assert.deepEqual(readGoal('   '), { error: 'missing', goal: null });
	});

	test('readGoal accepts a goal of the greatest length and refuses a longer one', () => {
		const longest = 'x'.repeat(GOAL_MAX_LENGTH);

		assert.deepEqual(readGoal(longest), { error: null, goal: longest });
		assert.deepEqual(readGoal(`${longest}x`), { error: 'tooLong', goal: null });
	});

	test('readGoal accepts every goal in the default list', () => {
		assert.ok(DEFAULT_GOALS.every(({ text }) => readGoal(text).goal === text));
	});
});
