/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        bingo-lines.test.js
 * Description: Unit tests for finding the rows, columns and diagonals a change has completed.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { findNewBingos } from '../../../src/bingo/bingo-lines.js';
import { GRID_SIZES } from '../../../src/card/grid-size.js';

const YEAR = 2027;

describe('findNewBingos', () => {
	test('findNewBingos finds nothing while every line still has a square to do', () => {
		const bingo = findNewBingos(cardWith([0, 1, 2]), cardWith([0, 1, 2, 3]));

		assert.deepEqual(bingo, { gridSize: 5, isFullCard: false, lines: [] });
	});

	test('findNewBingos finds a completed row and numbers it from the top', () => {
		const bingo = findNewBingos(cardWith([10, 11, 12, 13]), cardWith([10, 11, 12, 13, 14]));

		assert.deepEqual(bingo, { gridSize: 5, isFullCard: false, lines: [{ kind: 'row', number: 3 }] });
	});

	test('findNewBingos finds a completed column and numbers it from the left', () => {
		const bingo = findNewBingos(cardWith([1, 6, 11, 16]), cardWith([1, 6, 11, 16, 21]));

		assert.deepEqual(bingo.lines, [{ kind: 'column', number: 2 }]);
	});

	test('findNewBingos finds the diagonal from the top left', () => {
		const bingo = findNewBingos(cardWith([0, 6, 12, 18]), cardWith([0, 6, 12, 18, 24]));

		assert.deepEqual(bingo.lines, [{ kind: 'diagonal', number: 1 }]);
	});

	test('findNewBingos finds the diagonal from the top right', () => {
		const bingo = findNewBingos(cardWith([4, 8, 12, 16]), cardWith([4, 8, 12, 16, 20]));

		assert.deepEqual(bingo.lines, [{ kind: 'diagonal', number: 2 }]);
	});

	test('findNewBingos finds every line one square completes', () => {
		const others = [10, 11, 13, 14, 2, 7, 17, 22, 0, 6, 18, 24, 4, 8, 16, 20];
		const bingo = findNewBingos(cardWith(others), cardWith([...others, 12]));

		assert.deepEqual(bingo.lines, [
			{ kind: 'row', number: 3 }, { kind: 'column', number: 3 }, { kind: 'diagonal', number: 1 }, { kind: 'diagonal', number: 2 },
		]);
	});

	test('findNewBingos leaves out a line that was complete before the change', () => {
		const bingo = findNewBingos(cardWith([0, 1, 2, 3, 4]), cardWith([0, 1, 2, 3, 4, 7]));

		assert.deepEqual(bingo.lines, []);
	});

	for (const size of GRID_SIZES) {
		test(`findNewBingos knows when the last square fills a ${size} by ${size} card`, () => {
			const all = Array.from({ length: size * size }, (_, index) => index);
			const bingo = findNewBingos(cardWith(all.slice(1), { size }), cardWith(all, { size }));

			assert.equal(bingo.gridSize, size);
			assert.equal(bingo.isFullCard, true);
			assert.deepEqual(bingo.lines, [{ kind: 'row', number: 1 }, { kind: 'column', number: 1 }, { kind: 'diagonal', number: 1 }]);
		});
	}
});

describe('findNewBingos after the card\'s year has ended (FR-49)', () => {
	test('findNewBingos counts a square completed on the last day of the year', () => {
		const card = withDate(cardWith([0, 1, 2, 3, 4]), 4, '2027-12-31');

		assert.equal(findNewBingos(cardWith([0, 1, 2, 3]), card).lines.length, 1);
	});

	test('findNewBingos does not count a square completed after the year has ended', () => {
		const card = withDate(cardWith([0, 1, 2, 3, 4]), 4, '2028-01-01');

		assert.deepEqual(findNewBingos(cardWith([0, 1, 2, 3]), card).lines, []);
	});

	test('findNewBingos does not count a line that already held a late square', () => {
		const before = withDate(cardWith([0, 1, 2, 3]), 0, '2028-01-01');
		const after = withDate(cardWith([0, 1, 2, 3, 4]), 0, '2028-01-01');

		assert.deepEqual(findNewBingos(before, after).lines, []);
	});

	test('findNewBingos does not call a card full when one of its squares was late', () => {
		const all = Array.from({ length: 25 }, (_, index) => index);
		const before = withDate(cardWith(all.slice(1)), 24, '2028-01-01');
		const after = withDate(cardWith(all), 24, '2028-01-01');

		assert.deepEqual(findNewBingos(before, after), { gridSize: 5, isFullCard: false, lines: [{ kind: 'row', number: 1 }, { kind: 'column', number: 1 }] });
	});

	test('findNewBingos finds nothing when only the card\'s year changes', () => {
		const before = cardWith([0, 1, 2, 3, 4], { year: YEAR - 1 });

		assert.deepEqual(findNewBingos(before, { ...before, year: YEAR }).lines, []);
	});

	test('findNewBingos counts every completed square on a card with no year', () => {
		const lines = findNewBingos(cardWith([0, 1, 2, 3], { year: undefined }), cardWith([0, 1, 2, 3, 4], { year: undefined })).lines;

		assert.equal(lines.length, 1);
	});
});

/**
 * Makes a card with some squares completed during its year.
 * @param {number[]} completed - The completed squares' places, counting from 0 in reading order.
 * @param {object} [options] - How the card differs from the usual one.
 * @param {number} [options.size] - The number of squares along each side.
 * @param {number|undefined} [options.year] - The card's year.
 * @returns {object} The card.
 */
function cardWith(completed, options = {}) {
	const { size = 5, year } = { year: YEAR, ...options };
	const squares = Array.from({ length: size * size }, (_, index) => ({ completedOn: completed.includes(index) ? '2027-06-15' : null, id: `s${index}` }));

	return { squares, year };
}

/**
 * Gives a copy of a card with one square completed on another day.
 * @param {object} card - The card.
 * @param {number} place - The square's place, counting from 0 in reading order.
 * @param {string} completedOn - The day, as YYYY-MM-DD.
 * @returns {object} The changed card.
 */
function withDate(card, place, completedOn) {
	return { ...card, squares: card.squares.map((square, index) => (index === place ? { ...square, completedOn } : square)) };
}
