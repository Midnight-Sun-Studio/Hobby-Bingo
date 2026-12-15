/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-generator.test.js
 * Description: Unit tests for generating a card: goal counts within their ranges, the free centre square and spreading repeats.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { isValidCard } from '../../../src/card/card-format.js';
import {
	arrangeGoals,
	CARD_SIZE,
	centreIndex,
	countRepeatedPairs,
	generateCard,
	pickGoalCounts,
} from '../../../src/card/card-generator.js';
import { DEFAULT_GOALS, FREE_GOAL } from '../../../src/card/default-goals.js';

const DETAILS = { name: 'Pile of shame', title: 'My Models', year: 2027 };
// Enough seeds to meet the unlucky draws, while keeping the suite fast.
const SEED_COUNT = 200;

describe('centreIndex', () => {
	test('centreIndex finds the middle square of a 5x5 card', () => {
		assert.equal(centreIndex(5), 12);
	});
});

describe('pickGoalCounts', () => {
	test('pickGoalCounts fills exactly the number of squares asked for', () => {
		for (const seed of seeds()) {
			const counts = pickGoalCounts(DEFAULT_GOALS, 25, createSeededRandom(seed));

			assert.equal(counts.reduce((total, { count }) => total + count, 0), 25);
		}
	});

	test('pickGoalCounts keeps every goal within its range', () => {
		for (const seed of seeds()) {
			const counts = pickGoalCounts(DEFAULT_GOALS, 25, createSeededRandom(seed));

			counts.forEach(({ count }, index) => {
				assert.ok(count >= DEFAULT_GOALS[index].min && count <= DEFAULT_GOALS[index].max, `seed ${seed}, goal ${index}`);
			});
		}
	});

	test('pickGoalCounts lists the goals in the order given', () => {
		const counts = pickGoalCounts(DEFAULT_GOALS, 25, createSeededRandom(1));

		assert.deepEqual(counts.map(({ text }) => text), DEFAULT_GOALS.map(({ text }) => text));
	});

	test('pickGoalCounts varies the counts from one card to the next', () => {
		const patterns = new Set(seeds().map((seed) => pickGoalCounts(DEFAULT_GOALS, 25, createSeededRandom(seed))
			.map(({ count }) => count).join(',')));

		assert.ok(patterns.size > 1);
	});

	test('pickGoalCounts gives every goal its minimum when the minimums fill the card', () => {
		const fewest = DEFAULT_GOALS.reduce((total, { min }) => total + min, 0);
		const counts = pickGoalCounts(DEFAULT_GOALS, fewest, createSeededRandom(1));

		assert.deepEqual(counts.map(({ count }) => count), DEFAULT_GOALS.map(({ min }) => min));
	});

	test('pickGoalCounts gives every goal its maximum when the maximums are needed to fill the card', () => {
		const most = DEFAULT_GOALS.reduce((total, { max }) => total + max, 0);
		const counts = pickGoalCounts(DEFAULT_GOALS, most, createSeededRandom(1));

		assert.deepEqual(counts.map(({ count }) => count), DEFAULT_GOALS.map(({ max }) => max));
	});

	test('pickGoalCounts throws when the minimums need more squares than the card has', () => {
		const goals = [{ max: 3, min: 3, text: 'A' }, { max: 3, min: 3, text: 'B' }];

		assert.throws(() => pickGoalCounts(goals, 5, createSeededRandom(1)), RangeError);
	});

	test('pickGoalCounts throws when the maximums cannot fill the card', () => {
		const goals = [{ max: 2, min: 0, text: 'A' }, { max: 2, min: 0, text: 'B' }];

		assert.throws(() => pickGoalCounts(goals, 5, createSeededRandom(1)), RangeError);
	});

	test('pickGoalCounts throws when a goal has a minimum above its maximum', () => {
		const goals = [{ max: 1, min: 4, text: 'A' }, { max: 9, min: 0, text: 'B' }];

		assert.throws(() => pickGoalCounts(goals, 5, createSeededRandom(1)), RangeError);
	});
});

describe('countRepeatedPairs', () => {
	test('countRepeatedPairs finds no repeats when every row, column and diagonal is different', () => {
		const grid = ['A', 'B', 'C', 'D', 'E', 'C', 'D', 'E', 'A', 'B', 'E', 'A', 'B', 'C', 'D', 'B', 'C', 'D', 'E', 'A', 'D', 'E', 'A', 'B', 'C'];

		assert.equal(countRepeatedPairs(grid, 5), 0);
	});

	test('countRepeatedPairs counts a goal twice in a row as one repeat', () => {
		const grid = ['A', 'A', 'C', 'D', 'E', 'C', 'D', 'E', 'X', 'B', 'E', 'X', 'B', 'C', 'D', 'B', 'C', 'D', 'E', 'X', 'D', 'E', 'X', 'B', 'C'];

		assert.equal(countRepeatedPairs(grid, 5), 1);
	});

	test('countRepeatedPairs counts repeats in columns and diagonals too', () => {
		// Squares 0 and 6 share the main diagonal; squares 4 and 9 share a column.
		const grid = ['A', 'B', 'C', 'D', 'E', 'F', 'A', 'G', 'H', 'E', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W'];

		assert.equal(countRepeatedPairs(grid, 5), 2);
	});

	test('countRepeatedPairs counts every pair when a goal is three times in a row', () => {
		const grid = ['A', 'A', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W'];

		assert.equal(countRepeatedPairs(grid, 5), 3);
	});
});

describe('arrangeGoals', () => {
	test('arrangeGoals puts the free goal in the centre square', () => {
		for (const seed of seeds()) {
			const grid = arrangeDefaultCard(seed);

			assert.equal(grid[centreIndex(CARD_SIZE)], FREE_GOAL);
		}
	});

	test('arrangeGoals places each goal as many times as its count, counting the centre', () => {
		const counts = [{ count: 3, text: FREE_GOAL }, { count: 22, text: 'Terrain Piece' }];
		const grid = arrangeGoals({ counts, freeGoal: FREE_GOAL, random: createSeededRandom(4), size: CARD_SIZE });

		assert.equal(grid.length, 25);
		assert.equal(grid.filter((goal) => goal === FREE_GOAL).length, 3);
		assert.equal(grid.filter((goal) => goal === 'Terrain Piece').length, 22);
	});

	test('arrangeGoals spreads repeated goals so no row or column repeats one on a default card', () => {
		for (const seed of seeds()) {
			const grid = arrangeDefaultCard(seed);

			assert.equal(countLineRepeats(grid, rowsAndColumns()), 0, `seed ${seed}`);
		}
	});

	test('arrangeGoals spreads repeated goals across the diagonals too on a default card', () => {
		for (const seed of seeds()) {
			const grid = arrangeDefaultCard(seed);

			assert.equal(countRepeatedPairs(grid, CARD_SIZE), 0, `seed ${seed}`);
		}
	});

	test('arrangeGoals still makes a card when a goal must appear twice in one row', () => {
		// Six copies cannot fit in five rows without two sharing a row.
		const counts = [{ count: 1, text: FREE_GOAL }, { count: 6, text: 'Terrain Piece' }, ...lettersWithCountOne(18)];
		const grid = arrangeGoals({ counts, freeGoal: FREE_GOAL, random: createSeededRandom(9), size: CARD_SIZE });

		assert.equal(grid.filter((goal) => goal === 'Terrain Piece').length, 6);
		assert.ok(countLineRepeats(grid, rowsAndColumns().slice(0, CARD_SIZE)) >= 1);
	});

	test('arrangeGoals makes the same card from the same random numbers', () => {
		assert.deepEqual(arrangeDefaultCard(7), arrangeDefaultCard(7));
	});

	test('arrangeGoals makes different cards from different random numbers', () => {
		assert.notDeepEqual(arrangeDefaultCard(7), arrangeDefaultCard(8));
	});

	test('arrangeGoals throws when the free goal is not among the counts', () => {
		const counts = [{ count: 25, text: 'Terrain Piece' }];

		assert.throws(() => arrangeGoals({ counts, freeGoal: FREE_GOAL, random: createSeededRandom(1), size: CARD_SIZE }), RangeError);
	});

	test('arrangeGoals throws when the counts do not fill the card', () => {
		const counts = [{ count: 1, text: FREE_GOAL }, { count: 20, text: 'Terrain Piece' }];

		assert.throws(() => arrangeGoals({ counts, freeGoal: FREE_GOAL, random: createSeededRandom(1), size: CARD_SIZE }), RangeError);
	});
});

describe('generateCard', () => {
	test('generateCard makes a valid card with the current format', () => {
		assert.ok(isValidCard(generateDefaultCard(1)));
	});

	test('generateCard makes a 5x5 card', () => {
		assert.equal(generateDefaultCard(1).squares.length, 25);
	});

	test('generateCard puts Any Model in the centre square', () => {
		assert.equal(generateDefaultCard(1).squares[12].goal, 'Any Model');
	});

	test('generateCard keeps every default goal within its range, counting the centre', () => {
		for (const seed of seeds()) {
			const goals = generateDefaultCard(seed).squares.map((square) => square.goal);

			for (const { max, min, text } of DEFAULT_GOALS) {
				const count = goals.filter((goal) => goal === text).length;

				assert.ok(count >= min && count <= max, `seed ${seed}: ${text} appears ${count} times`);
			}
		}
	});

	test('generateCard uses only goals from the list', () => {
		const texts = new Set(DEFAULT_GOALS.map(({ text }) => text));

		assert.ok(generateDefaultCard(3).squares.every((square) => texts.has(square.goal)));
	});

	test('generateCard keeps the title, year and name', () => {
		const card = generateDefaultCard(1);

		assert.equal(card.title, 'My Models');
		assert.equal(card.year, 2027);
		assert.equal(card.name, 'Pile of shame');
	});

	test('generateCard gives the card and every square a unique ID', () => {
		const card = generateCard(DETAILS, { createId: createCountingId(), random: createSeededRandom(1) });
		const ids = [card.id, ...card.squares.map((square) => square.id)];

		assert.equal(new Set(ids).size, 26);
	});

	test('generateCard uses the default goal list and random numbers when none are given', () => {
		const card = generateCard(DETAILS);
		const texts = new Set(DEFAULT_GOALS.map(({ text }) => text));

		assert.equal(card.squares.length, 25);
		assert.ok(card.squares.every((square) => texts.has(square.goal)));
	});

	test('generateCard uses another goal list when one is given', () => {
		const goals = [{ max: 25, min: 1, text: 'Any Model' }];
		const card = generateCard(DETAILS, { goals, random: createSeededRandom(1) });

		assert.ok(card.squares.every((square) => square.goal === 'Any Model'));
	});
});

/**
 * Arranges a card from the default list.
 * @param {number} seed - The random seed.
 * @returns {string[]} The goal of each square, in reading order.
 */
function arrangeDefaultCard(seed) {
	const random = createSeededRandom(seed);
	const counts = pickGoalCounts(DEFAULT_GOALS, CARD_SIZE * CARD_SIZE, random);

	return arrangeGoals({ counts, freeGoal: FREE_GOAL, random, size: CARD_SIZE });
}

/**
 * Counts the repeated pairs of goals in the given lines of a grid.
 * @param {string[]} grid - The goal of each square, in reading order.
 * @param {number[][]} lines - The square indexes of each line.
 * @returns {number} The number of pairs of squares that share a line and a goal.
 */
function countLineRepeats(grid, lines) {
	return lines.reduce((total, line) => {
		const goals = line.map((index) => grid[index]);

		return total + goals.filter((goal, position) => goals.indexOf(goal) !== position).length;
	}, 0);
}

/**
 * Makes IDs that count up, so tests can predict them.
 * @returns {function(): string} Gives 'id-1', then 'id-2', and so on.
 */
function createCountingId() {
	let count = 0;

	return () => {
		count += 1;
		return `id-${count}`;
	};
}

/**
 * Makes a repeatable random number source (mulberry32), so each test gives the same cards every run.
 * @param {number} seed - The seed.
 * @returns {function(): number} Gives numbers from 0 up to, but not including, 1.
 */
function createSeededRandom(seed) {
	let state = seed >>> 0;

	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Generates a card from the default list with a fixed seed.
 * @param {number} seed - The random seed.
 * @returns {import('../../../src/card/card-format.js').Card} The card.
 */
function generateDefaultCard(seed) {
	return generateCard(DETAILS, { random: createSeededRandom(seed) });
}

/**
 * Makes counts of one for distinct single-letter goals.
 * @param {number} howMany - How many goals.
 * @returns {{count: number, text: string}[]} The counts.
 */
function lettersWithCountOne(howMany) {
	return Array.from({ length: howMany }, (_, index) => ({ count: 1, text: String.fromCharCode(65 + index) }));
}

/**
 * Lists the square indexes of each row, then each column, of a 5x5 card.
 * @returns {number[][]} Five rows followed by five columns.
 */
function rowsAndColumns() {
	const positions = [0, 1, 2, 3, 4];
	const rows = positions.map((row) => positions.map((column) => row * CARD_SIZE + column));
	const columns = positions.map((column) => positions.map((row) => row * CARD_SIZE + column));

	return [...rows, ...columns];
}

/**
 * Lists the seeds the many-card tests use.
 * @returns {number[]} The seeds 1 to SEED_COUNT.
 */
function seeds() {
	return Array.from({ length: SEED_COUNT }, (_, index) => index + 1);
}
