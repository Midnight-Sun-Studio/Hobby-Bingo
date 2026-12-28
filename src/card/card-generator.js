/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-generator.js
 * Description: Generates a new card: picks how often each goal appears, puts the free or challenging goal in the centre and spreads repeats.
 *
 * This file is part of Hobby Bingo.
 */

import { pickIndex, shuffle } from '../shared/shuffle.js';
import { createCard } from './card-format.js';
import { DEFAULT_GOALS, FREE_GOAL } from './default-goals.js';
import { DEFAULT_GRID_SIZE } from './grid-size.js';

// What each goal's range is multiplied by on each size of card (FR-17). The ranges in the goal list are for a 5x5 card.
const RANGE_MULTIPLIERS = Object.freeze({ 5: 1, 7: 2, 9: 3 });

// How many swaps to try while spreading repeats. Measured over 20,000 default cards, 600 swaps left a repeat on
// about 1 card in 450 and 1,000 on none; 3,000 leaves a wide margin, and a card still takes under a millisecond.
// Larger cards cannot avoid every repeat, so they use every attempt: about 20 milliseconds for a 9x9 card on a laptop.
const SPREAD_ATTEMPTS = 3000;

/**
 * How many times a goal appears on a card.
 * @typedef {object} GoalCount
 * @property {string} text - The goal.
 * @property {number} count - How many squares it fills, counting the centre for its goal.
 */

/**
 * Places goals on a card: the centre goal in the centre and the rest spread out, so that a goal repeats along a row,
 * column or diagonal as rarely as the counts allow (FR-47). When a repeat cannot be avoided it is kept.
 * @param {object} options - What to place.
 * @param {string} options.centreGoal - The goal for the centre square.
 * @param {GoalCount[]} options.counts - How many times each goal appears, counting the centre for its goal.
 * @param {function(): number} options.random - Gives numbers from 0 up to, but not including, 1, like Math.random.
 * @param {number} options.size - The number of squares along each side.
 * @returns {string[]} The goal of each square, in reading order: left to right, then top to bottom.
 * @throws {RangeError} If the centre goal has no squares, or the counts do not add up to the number of squares.
 */
export function arrangeGoals({ centreGoal, counts, random, size }) {
	const centre = centreIndex(size);
	const centreCount = counts.find(({ text }) => text === centreGoal)?.count ?? 0;
	const total = counts.reduce((sum, { count }) => sum + count, 0);

	if (centreCount < 1) {
		throw new RangeError(`The centre goal "${centreGoal}" must fill at least one square.`);
	}

	if (total !== size * size) {
		throw new RangeError(`The goal counts fill ${total} squares, but the card has ${size * size}.`);
	}

	const otherGoals = shuffle(counts.flatMap(({ count, text }) => Array(text === centreGoal ? count - 1 : count).fill(text)), random);
	const grid = [...otherGoals.slice(0, centre), centreGoal, ...otherGoals.slice(centre)];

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
 * Generates a new card at random from a goal list (FR-1): a 5x5, 7x7 or 9x9 grid (FR-16, FR-17) with
 * the free goal or a challenging one in the centre (FR-18, FR-19), each goal within its range counting the centre
 * (FR-25), and repeats spread out (FR-47).
 * @param {object} details - The card's details, kept on the card.
 * @param {string} details.title - The card's title.
 * @param {number} details.year - The calendar year the card is for.
 * @param {string} [details.name] - The card's name or nickname.
 * @param {object} [options] - The card's size and centre goal, and where the goals and random numbers come from.
 * @param {string} [options.centreGoal] - The goal for the centre square. Defaults to FREE_GOAL.
 * @param {function(): string} [options.createId] - Makes each unique ID. Defaults to crypto.randomUUID.
 * @param {import('./default-goals.js').GoalRange[]} [options.goals] - The goal list. Defaults to DEFAULT_GOALS.
 * @param {function(): number} [options.random] - Gives numbers from 0 up to, but not including, 1. Defaults to
 *     Math.random, which is random enough for a game and needs no secure source.
 * @param {number} [options.size] - The number of squares along each side, from GRID_SIZES. Defaults to
 *     DEFAULT_GRID_SIZE.
 * @returns {import('./card-format.js').Card} The new card, not yet saved.
 * @throws {RangeError} If the goal list cannot fill the card, or a card cannot be that size.
 */
export function generateCard(details, {
	centreGoal = FREE_GOAL, createId, goals = DEFAULT_GOALS, random = Math.random, size = DEFAULT_GRID_SIZE,
} = {}) {
	const counts = pickGoalCounts(goalRangesFor(goals, size, centreGoal), size * size, random);
	const grid = arrangeGoals({ centreGoal, counts, random, size });

	return createCard({ ...details, goals: grid }, createId);
}

/**
 * Scales a goal list's ranges to a card's size (FR-17), and makes sure the centre goal has at least the centre square. A
 * centre goal that is not in the list is added with that one square.
 * @param {import('./default-goals.js').GoalRange[]} goals - The goal list, with its ranges for a 5x5 card.
 * @param {number} size - The number of squares along each side.
 * @param {string} centreGoal - The goal for the centre square.
 * @returns {import('./default-goals.js').GoalRange[]} The goals with their ranges for this card.
 * @throws {RangeError} If a card cannot be that size.
 */
export function goalRangesFor(goals, size, centreGoal) {
	const multiplier = rangeMultiplierFor(size);
	const ranges = goals.map(({ max, min, text }) => ({ max: max * multiplier, min: Math.max(min * multiplier, text === centreGoal ? 1 : 0), text }));

	return ranges.some(({ text }) => text === centreGoal) ? ranges : [...ranges, { max: 1, min: 1, text: centreGoal }];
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
 * Gives what each goal's range is multiplied by on a card (FR-17).
 * @param {number} size - The number of squares along each side.
 * @returns {number} The multiplier: 1 for a 5x5 card, and more for a larger one.
 * @throws {RangeError} If a card cannot be that size.
 */
export function rangeMultiplierFor(size) {
	const multiplier = RANGE_MULTIPLIERS[size];

	if (!multiplier) {
		throw new RangeError(`A card cannot have ${size} squares along each side.`);
	}

	return multiplier;
}

/**
 * Swaps pairs of squares, keeping each swap that does not add repeats, until no goal repeats along a line or the
 * attempts run out. Swaps that leave the count the same are kept too, which stops the search getting stuck.
 * @param {string[]} grid - The goal of each square, in reading order, with the centre goal already in place.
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
