/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-generator.js
 * Description: Generates a new card: picks how often each goal appears, puts the free goal in the centre and spreads repeats.
 *
 * This file is part of Hobby Bingo.
 */

import { pickIndex, shuffle } from '../shared/shuffle.js';
import { createCard } from './card-format.js';
import { DEFAULT_GOALS, FREE_GOAL } from './default-goals.js';

/**
 * The number of squares along each side of a version 1 card (FR-16).
 * @type {number}
 */
export const CARD_SIZE = 5;

// How many swaps to try while spreading repeats. Measured over 20,000 default cards, 600 swaps left a repeat on
// about 1 card in 450 and 1,000 on none; 3,000 leaves a wide margin, and a card still takes under a millisecond.
const SPREAD_ATTEMPTS = 3000;

/**
 * How many times a goal appears on a card.
 * @typedef {object} GoalCount
 * @property {string} text - The goal.
 * @property {number} count - How many squares it fills, counting the centre for the free goal.
 */

/**
 * Places goals on a card: the free goal in the centre and the rest spread out, so that a goal repeats along a row,
 * column or diagonal as rarely as the counts allow (FR-47). When a repeat cannot be avoided it is kept.
 * @param {object} options - What to place.
 * @param {GoalCount[]} options.counts - How many times each goal appears, counting the centre for the free goal.
 * @param {string} options.freeGoal - The goal for the free centre square.
 * @param {function(): number} options.random - Gives numbers from 0 up to, but not including, 1, like Math.random.
 * @param {number} options.size - The number of squares along each side.
 * @returns {string[]} The goal of each square, in reading order: left to right, then top to bottom.
 * @throws {RangeError} If the free goal has no squares, or the counts do not add up to the number of squares.
 */
export function arrangeGoals({ counts, freeGoal, random, size }) {
	const centre = centreIndex(size);
	const freeCount = counts.find(({ text }) => text === freeGoal)?.count ?? 0;
	const total = counts.reduce((sum, { count }) => sum + count, 0);

	if (freeCount < 1) {
		throw new RangeError(`The free goal "${freeGoal}" must fill at least one square.`);
	}

	if (total !== size * size) {
		throw new RangeError(`The goal counts fill ${total} squares, but the card has ${size * size}.`);
	}

	const otherGoals = shuffle(counts.flatMap(({ count, text }) => Array(text === freeGoal ? count - 1 : count).fill(text)), random);
	const grid = [...otherGoals.slice(0, centre), freeGoal, ...otherGoals.slice(centre)];

	return spreadRepeats(grid, { centre, random, size });
}

/**
 * Finds the centre square of a card.
 * @param {number} size - The number of squares along each side, which is odd.
 * @returns {number} The centre square's position in reading order.
 */
export function centreIndex(size) {
	return Math.floor((size * size) / 2);
}

/**
 * Counts how often goals repeat along the rows, columns and both diagonals of a card. Each pair of squares that share
 * a line and a goal counts once, so a goal three times in one row counts three.
 * @param {string[]} grid - The goal of each square, in reading order.
 * @param {number} size - The number of squares along each side.
 * @returns {number} The number of repeated pairs. 0 means every line holds different goals.
 */
export function countRepeatedPairs(grid, size) {
	return countRepeatsInLines(grid, listLines(size));
}

/**
 * Counts the repeated pairs of goals in the given lines.
 * @param {string[]} grid - The goal of each square, in reading order.
 * @param {number[][]} lines - The square positions in each line.
 * @returns {number} The number of pairs of squares that share a line and a goal.
 */
function countRepeatsInLines(grid, lines) {
	let repeats = 0;

	for (const line of lines) {
		const seen = new Map();

		for (const position of line) {
			const goal = grid[position];
			const earlier = seen.get(goal) ?? 0;

			repeats += earlier;
			seen.set(goal, earlier + 1);
		}
	}

	return repeats;
}

/**
 * Generates a new card at random from a goal list (FR-1): a 5x5 grid with the free goal in the centre (FR-16, FR-18),
 * each goal within its range counting the centre (FR-25), and repeats spread out (FR-47).
 * @param {object} details - The card's details, kept on the card.
 * @param {string} details.title - The card's title.
 * @param {number} details.year - The calendar year the card is for.
 * @param {string} [details.name] - The card's name or nickname.
 * @param {object} [options] - Where the goals and random numbers come from. Tests inject these to repeat a card.
 * @param {function(): string} [options.createId] - Makes each unique ID. Defaults to crypto.randomUUID.
 * @param {string} [options.freeGoal] - The goal for the free centre square. Defaults to FREE_GOAL.
 * @param {import('./default-goals.js').GoalRange[]} [options.goals] - The goal list. Defaults to DEFAULT_GOALS.
 * @param {function(): number} [options.random] - Gives numbers from 0 up to, but not including, 1. Defaults to
 *     Math.random, which is random enough for a game and needs no secure source.
 * @returns {import('./card-format.js').Card} The new card, not yet saved.
 * @throws {RangeError} If the goal list cannot fill the card or has no room for the free goal.
 */
export function generateCard(details, { createId, freeGoal = FREE_GOAL, goals = DEFAULT_GOALS, random = Math.random } = {}) {
	const counts = pickGoalCounts(goals, CARD_SIZE * CARD_SIZE, random);
	const grid = arrangeGoals({ counts, freeGoal, random, size: CARD_SIZE });

	return createCard({ ...details, goals: grid }, createId);
}

/**
 * Lists the square positions in each row, each column and both diagonals of a card.
 * @param {number} size - The number of squares along each side.
 * @returns {number[][]} The lines, each as square positions in reading order.
 */
function listLines(size) {
	const steps = Array.from({ length: size }, (_, index) => index);
	const rows = steps.map((row) => steps.map((column) => (row * size) + column));
	const columns = steps.map((column) => steps.map((row) => (row * size) + column));
	const diagonal = steps.map((step) => step * (size + 1));
	const antiDiagonal = steps.map((step) => (step + 1) * (size - 1));

	return [...rows, ...columns, diagonal, antiDiagonal];
}

/**
 * Picks how many squares each goal fills, at random within each goal's range (FR-25). Every goal starts at its
 * minimum, then the squares left over go to goals with room to spare. Each spare place is equally likely, so a goal
 * with a wider range tends to get more of the left-over squares.
 * @param {import('./default-goals.js').GoalRange[]} goals - The goal list.
 * @param {number} squareCount - The number of squares to fill, counting the centre.
 * @param {function(): number} random - Gives numbers from 0 up to, but not including, 1, like Math.random.
 * @returns {GoalCount[]} One count per goal, in the order of the goal list.
 * @throws {RangeError} If a goal's minimum is above its maximum, or the ranges cannot fill squareCount squares.
 */
export function pickGoalCounts(goals, squareCount, random) {
	const fewest = goals.reduce((sum, { min }) => sum + min, 0);
	const most = goals.reduce((sum, { max }) => sum + max, 0);

	if (goals.some(({ max, min }) => min > max)) {
		throw new RangeError('A goal\'s minimum number of squares is above its maximum.');
	}

	if (fewest > squareCount || most < squareCount) {
		throw new RangeError(`The goal ranges fill ${fewest} to ${most} squares, so they cannot fill ${squareCount}.`);
	}

	const sparePlaces = goals.flatMap(({ max, min }, index) => Array(max - min).fill(index));
	const extraPlaces = shuffle(sparePlaces, random).slice(0, squareCount - fewest);

	return goals.map(({ min, text }, index) => ({
		count: min + extraPlaces.filter((goalIndex) => goalIndex === index).length,
		text,
	}));
}

/**
 * Swaps pairs of squares, keeping each swap that does not add repeats, until no goal repeats along a line or the
 * attempts run out. Swaps that leave the count the same are kept too, which stops the search getting stuck.
 * @param {string[]} grid - The goal of each square, in reading order, with the free goal in the centre.
 * @param {object} options - How to search.
 * @param {number} options.centre - The centre square's position, which never moves.
 * @param {function(): number} options.random - Gives numbers from 0 up to, but not including, 1.
 * @param {number} options.size - The number of squares along each side.
 * @returns {string[]} A new grid with the same goals and as few repeats as the search found.
 */
function spreadRepeats(grid, { centre, random, size }) {
	const lines = listLines(size);
	const movable = grid.map((_, position) => position).filter((position) => position !== centre);
	let current = [...grid];
	let repeats = countRepeatsInLines(current, lines);

	for (let attempt = 0; attempt < SPREAD_ATTEMPTS && repeats > 0; attempt += 1) {
		const first = movable[pickIndex(movable.length, random)];
		const second = movable[pickIndex(movable.length, random)];

		if (current[first] === current[second]) {
			continue;
		}

		const candidate = [...current];
		[candidate[first], candidate[second]] = [current[second], current[first]];
		const candidateRepeats = countRepeatsInLines(candidate, lines);

		if (candidateRepeats <= repeats) {
			current = candidate;
			repeats = candidateRepeats;
		}
	}

	return current;
}
