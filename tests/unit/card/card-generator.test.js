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
	centreIndex,
	countRepeatedPairs,
	generateCard,
	goalRangesFor,
	pickGoalCounts,
	rangeMultiplierFor,
} from '../../../src/card/card-generator.js';
import { CHALLENGING_GOALS, DEFAULT_GOALS, FREE_GOAL } from '../../../src/card/default-goals.js';
import { DEFAULT_GRID_SIZE, GRID_SIZES } from '../../../src/card/grid-size.js';

const DETAILS = { name: 'Pile of shame', title: 'My Models', year: 2027 };
// Larger cards take longer to make, so the tests that make many of them use fewer.
const LARGE_GRID_SEED_COUNT = 60;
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

describe('goalRangesFor', () => {
	const goals = [{ max: 4, min: 1, text: 'A' }, { max: 1, min: 0, text: 'B' }];

	test('goalRangesFor keeps every range as it is on a 5x5 card', () => {
		assert.deepEqual(goalRangesFor(goals, 5, 'A'), goals);
	});

	test('goalRangesFor doubles every range on a 7x7 card', () => {
		assert.deepEqual(goalRangesFor(goals, 7, 'A'), [{ max: 8, min: 2, text: 'A' }, { max: 2, min: 0, text: 'B' }]);
	});

	test('goalRangesFor triples every range on a 9x9 card', () => {
		assert.deepEqual(goalRangesFor(goals, 9, 'A'), [{ max: 12, min: 3, text: 'A' }, { max: 3, min: 0, text: 'B' }]);
	});

	test('goalRangesFor makes sure a goal that can be left off a card has a square when it is the centre goal', () => {
		assert.deepEqual(goalRangesFor(goals, 5, 'B'), [{ max: 4, min: 1, text: 'A' }, { max: 1, min: 1, text: 'B' }]);
	});

	test('goalRangesFor gives a centre goal that is not in the goal list the centre square and no other, on any size of card', () => {
		for (const size of GRID_SIZES) {
			assert.deepEqual(goalRangesFor(goals, size, 'C').at(-1), { max: 1, min: 1, text: 'C' });
			assert.equal(goalRangesFor(goals, size, 'C').length, 3);
		}
	});

	test('goalRangesFor throws when a card cannot be that size', () => {
		assert.throws(() => goalRangesFor(goals, 6, 'A'), RangeError);
	});
});

describe('rangeMultiplierFor', () => {
	test('rangeMultiplierFor doubles ranges on a 7x7 card and triples them on a 9x9 card', () => {
		assert.deepEqual(GRID_SIZES.map(rangeMultiplierFor), [1, 2, 3]);
	});

	test('rangeMultiplierFor throws when a card cannot be that size', () => {
		assert.throws(() => rangeMultiplierFor(6), RangeError);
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
	test('arrangeGoals puts the centre goal in the centre square', () => {
		for (const seed of seeds()) {
			const grid = arrangeDefaultCard(seed);

			assert.equal(grid[centreIndex(DEFAULT_GRID_SIZE)], FREE_GOAL);
		}
	});

	test('arrangeGoals places each goal as many times as its count, counting the centre', () => {
		const counts = [{ count: 3, text: FREE_GOAL }, { count: 22, text: 'Terrain Piece' }];
		const grid = arrangeGoals({ counts, centreGoal: FREE_GOAL, random: createSeededRandom(4), size: DEFAULT_GRID_SIZE });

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

			assert.equal(countRepeatedPairs(grid, DEFAULT_GRID_SIZE), 0, `seed ${seed}`);
		}
	});

	test('arrangeGoals still makes a card when a goal must appear twice in one row', () => {
		// Six copies cannot fit in five rows without two sharing a row.
		const counts = [{ count: 1, text: FREE_GOAL }, { count: 6, text: 'Terrain Piece' }, ...lettersWithCountOne(18)];
		const grid = arrangeGoals({ counts, centreGoal: FREE_GOAL, random: createSeededRandom(9), size: DEFAULT_GRID_SIZE });

		assert.equal(grid.filter((goal) => goal === 'Terrain Piece').length, 6);
		assert.ok(countLineRepeats(grid, rowsAndColumns().slice(0, DEFAULT_GRID_SIZE)) >= 1);
	});

	test('arrangeGoals makes the same card from the same random numbers', () => {
		assert.deepEqual(arrangeDefaultCard(7), arrangeDefaultCard(7));
	});

	test('arrangeGoals makes different cards from different random numbers', () => {
		assert.notDeepEqual(arrangeDefaultCard(7), arrangeDefaultCard(8));
	});

	test('arrangeGoals throws when the centre goal is not among the counts', () => {
		const counts = [{ count: 25, text: 'Terrain Piece' }];

		assert.throws(() => arrangeGoals({ counts, centreGoal: FREE_GOAL, random: createSeededRandom(1), size: DEFAULT_GRID_SIZE }), RangeError);
	});

	test('arrangeGoals throws when the counts do not fill the card', () => {
		const counts = [{ count: 1, text: FREE_GOAL }, { count: 20, text: 'Terrain Piece' }];

		assert.throws(() => arrangeGoals({ counts, centreGoal: FREE_GOAL, random: createSeededRandom(1), size: DEFAULT_GRID_SIZE }), RangeError);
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

	test('generateCard makes a 7x7 or 9x9 card when asked', () => {
		assert.equal(generateDefaultCard(1, { size: 7 }).squares.length, 49);
		assert.equal(generateDefaultCard(1, { size: 9 }).squares.length, 81);
	});

	test('generateCard puts the free goal in the centre of a card of any size', () => {
		assert.equal(generateDefaultCard(1, { size: 7 }).squares[24].goal, FREE_GOAL);
		assert.equal(generateDefaultCard(1, { size: 9 }).squares[40].goal, FREE_GOAL);
	});

	test('generateCard keeps every goal within twice its range on a 7x7 card and three times on a 9x9 card', () => {
		for (const [size, multiplier] of [[7, 2], [9, 3]]) {
			for (const seed of seeds(LARGE_GRID_SEED_COUNT)) {
				const card = generateDefaultCard(seed, { size });

				for (const { max, min, text } of DEFAULT_GOALS) {
					const count = countGoal(card, text);

					assert.ok(count >= min * multiplier && count <= max * multiplier, `${size}x${size}, seed ${seed}: ${text} appears ${count} times`);
				}
			}
		}
	});

	test('generateCard gives each goal about the same share of a larger card as of a 5x5 card', () => {
		const [small, ...large] = GRID_SIZES.map((size) => averageShares(size));

		for (const shares of large) {
			shares.forEach((share, index) => {
				assert.ok(Math.abs(share - small[index]) < 0.02, `${DEFAULT_GOALS[index].text}: ${share} against ${small[index]}`);
			});
		}
	});

	test('generateCard keeps a larger card close to the fewest repeats its goals allow', () => {
		// The most pairs over the fewest possible, with room to spare: 600 cards of each size had at most 3 and 7.
		for (const [size, most] of [[7, 5], [9, 10]]) {
			for (const seed of seeds(LARGE_GRID_SEED_COUNT)) {
				const goals = generateDefaultCard(seed, { size }).squares.map((square) => square.goal);

				assert.ok(countRepeatedPairs(goals, size) - fewestRepeatedPairs(goals, size) <= most, `${size}x${size}, seed ${seed}`);
			}
		}
	});

	test('generateCard puts a challenging goal in the centre when one is chosen', () => {
		for (const size of GRID_SIZES) {
			for (const centreGoal of CHALLENGING_GOALS) {
				const { squares } = generateDefaultCard(1, { centreGoal, size });

				assert.equal(squares[centreIndex(size)].goal, centreGoal);
			}
		}
	});

	test('generateCard keeps every goal within its range with a challenging centre goal, which counts towards its own', () => {
		for (const centreGoal of CHALLENGING_GOALS) {
			const ranges = goalRangesFor(DEFAULT_GOALS, DEFAULT_GRID_SIZE, centreGoal);

			for (const seed of seeds(LARGE_GRID_SEED_COUNT)) {
				const card = generateDefaultCard(seed, { centreGoal });

				for (const { max, min, text } of ranges) {
					const count = countGoal(card, text);

					assert.ok(count >= min && count <= max, `${centreGoal} in the centre, seed ${seed}: ${text} appears ${count} times`);
				}
			}
		}
	});

	test('generateCard puts Army Centrepiece Model only in the centre', () => {
		for (const size of GRID_SIZES) {
			assert.equal(countGoal(generateDefaultCard(1, { centreGoal: 'Army Centrepiece Model', size }), 'Army Centrepiece Model'), 1);
			assert.equal(countGoal(generateDefaultCard(1, { size }), 'Army Centrepiece Model'), 0);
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
	const counts = pickGoalCounts(DEFAULT_GOALS, DEFAULT_GRID_SIZE * DEFAULT_GRID_SIZE, random);

	return arrangeGoals({ counts, centreGoal: FREE_GOAL, random, size: DEFAULT_GRID_SIZE });
}

/**
 * Finds the average share of a card's squares that each default goal fills, over many cards.
 * @param {number} size - The number of squares along each side.
 * @returns {number[]} The shares, from 0 to 1, in the order of the goal list.
 */
function averageShares(size) {
	const cards = seeds(LARGE_GRID_SEED_COUNT).map((seed) => generateDefaultCard(seed, { size }));

	return DEFAULT_GOALS.map(({ text }) => cards.reduce((total, card) => total + countGoal(card, text), 0) / (cards.length * size * size));
}

/**
 * Counts the squares of a card that hold a goal.
 * @param {import('../../../src/card/card-format.js').Card} card - The card.
 * @param {string} text - The goal.
 * @returns {number} The number of squares.
 */
function countGoal(card, text) {
	return card.squares.filter(({ goal }) => goal === text).length;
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
 * Works out the fewest repeated pairs that the goals on a card allow along its rows and columns, which is when each
 * goal is shared out evenly between them. The diagonals are left out, so the true fewest can be a little higher.
 * @param {string[]} goals - The goal of each square.
 * @param {number} size - The number of squares along each side.
 * @returns {number} The number of pairs.
 */
function fewestRepeatedPairs(goals, size) {
	return [...new Set(goals)].reduce((total, text) => {
		const count = goals.filter((goal) => goal === text).length;
		const each = Math.floor(count / size);
		const linesWithOneMore = count % size;
		const pairs = (linesWithOneMore * each * (each + 1) / 2) + ((size - linesWithOneMore) * each * (each - 1) / 2);

		return total + (2 * pairs);
	}, 0);
}

/**
 * Generates a card from the default list with a fixed seed.
 * @param {number} seed - The random seed.
 * @param {{centreGoal?: string, size?: number}} [options] - The card's centre goal and size, when not the usual ones.
 * @returns {import('../../../src/card/card-format.js').Card} The card.
 */
function generateDefaultCard(seed, options = {}) {
	return generateCard(DETAILS, { ...options, random: createSeededRandom(seed) });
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
	const rows = positions.map((row) => positions.map((column) => row * DEFAULT_GRID_SIZE + column));
	const columns = positions.map((column) => positions.map((row) => row * DEFAULT_GRID_SIZE + column));

	return [...rows, ...columns];
}

/**
 * Lists the seeds the many-card tests use.
 * @param {number} [howMany] - How many seeds.
 * @returns {number[]} The seeds, counting up from 1.
 */
function seeds(howMany = SEED_COUNT) {
	return Array.from({ length: howMany }, (_, index) => index + 1);
}
