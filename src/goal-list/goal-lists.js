/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-lists.js
 * Description: The goal lists a card can be drawn from: the built-in ones, mixing several, and telling when they cannot fill a card.
 *
 * This file is part of Hobby Bingo.
 */

import { goalRangesFor, rangeMultiplierFor } from '../card/card-generator.js';
import { CHALLENGING_GOALS, DEFAULT_GOALS, FREE_GOAL } from '../card/default-goals.js';
import { pickIndex } from '../shared/shuffle.js';
import { CATEGORY_LISTS } from './category-lists.js';

/**
 * A list of goals a card can be drawn from.
 * @typedef {object} GoalList
 * @property {ReadonlyArray<string>} centreGoals - The goals it offers for the centre square. The first is one of its goals.
 * @property {ReadonlyArray<import('../card/default-goals.js').GoalRange>} goals - The goals, with their ranges for a 5x5
 *     card.
 * @property {string} id - Tells the list apart from the others.
 * @property {string} name - The name the user chooses it by.
 */

/**
 * Why some goals cannot fill a card.
 * @typedef {object} GoalShortage
 * @property {number} canFill - The most squares they can fill, counting the centre.
 * @property {number} moreGoals - The fewest goals to add to a custom list so that they can.
 * @property {number} squareCount - The number of squares the card has.
 */

// How many squares of a 5x5 card each goal of a custom list fills. With no minimum, a list can be as long as the user likes.
const CUSTOM_RANGE = Object.freeze({ max: 5, min: 0 });

/**
 * The ID of the default goal list, which is chosen until the user chooses another.
 * @type {string}
 */
export const DEFAULT_LIST_ID = 'default';

/**
 * The lists that come with the app: the default one, then the category lists (FR-7, FR-27).
 * @type {ReadonlyArray<Readonly<GoalList>>}
 */
export const BUILT_IN_LISTS = Object.freeze([
	Object.freeze({
		centreGoals: Object.freeze([FREE_GOAL, ...CHALLENGING_GOALS]),
		goals: DEFAULT_GOALS,
		id: DEFAULT_LIST_ID,
		name: 'Default goals',
	}),
	...CATEGORY_LISTS,
]);

// The most mixed lists that are sure of a square. A larger card scales a goal's minimum as it does its maximum, and this
// many fit beside the centre square on every size of card.
const MAX_GUARANTEED_LISTS = 24;

/**
 * Lists the goals the user can choose for the centre square: those of every list chosen for the card (FR-59).
 * @param {GoalList[]} lists - The lists chosen, in the order shown.
 * @returns {string[]} The goals, each once. While no list is chosen they are the default list's, so there is always one.
 */
export function centreGoalsOf(lists) {
	const goals = (lists.length > 0 ? lists : BUILT_IN_LISTS.slice(0, 1)).flatMap(({ centreGoals }) => centreGoals);
	const keys = goals.map((goal) => goal.toLowerCase());

	return goals.filter((_, index) => keys.indexOf(keys[index]) === index);
}

/**
 * Mixes goal lists into one (FR-26). A list used by itself keeps its ranges. Mixed lists lose their minimums, because
 * together those could need more squares than a card has. A goal in more than one list is used once.
 * @param {GoalList[]} lists - The lists.
 * @returns {import('../card/default-goals.js').GoalRange[]} The goals to draw from.
 */
export function combineGoals(lists) {
	if (lists.length === 1) {
		return [...lists[0].goals];
	}

	const goals = new Map();

	for (const { max, text } of lists.flatMap((list) => list.goals)) {
		const key = text.toLowerCase();
		const earlier = goals.get(key);

		goals.set(key, { max: Math.max(max, earlier?.max ?? 0), min: 0, text: earlier?.text ?? text });
	}

	return [...goals.values()];
}

/**
 * Tells whether some goals are too few to fill a card.
 * @param {import('../card/default-goals.js').GoalRange[]} goals - The goals.
 * @param {number} size - The number of squares along each side of the card.
 * @param {string} centreGoal - The goal for the centre square.
 * @returns {GoalShortage|null} What is missing, or null when they can fill the card.
 * @throws {RangeError} If a card cannot be that size.
 */
export function findShortage(goals, size, centreGoal) {
	const squareCount = size * size;
	const canFill = goalRangesFor(goals, size, centreGoal).reduce((sum, { max }) => sum + max, 0);

	if (canFill >= squareCount) {
		return null;
	}

	return { canFill, moreGoals: Math.ceil((squareCount - canFill) / (CUSTOM_RANGE.max * rangeMultiplierFor(size))), squareCount };
}

/**
 * Makes sure one goal of each mixed list is on the card, so a long list cannot crowd out a short one (FR-26).
 * @param {import('../card/default-goals.js').GoalRange[]} goals - The mixed goals.
 * @param {GoalList[]} lists - The lists they came from.
 * @param {string} centreGoal - The goal for the centre square, which does not count.
 * @param {function(): number} random - Gives numbers from 0 up to, but not including, 1.
 * @returns {import('../card/default-goals.js').GoalRange[]} The goals, with a minimum for one goal from each list.
 */
function guaranteeEachList(goals, lists, centreGoal, random) {
	const keys = lists.slice(0, MAX_GUARANTEED_LISTS).map((list) => {
		const choices = list.goals.map(({ text }) => text.toLowerCase()).filter((key) => key !== centreGoal.toLowerCase());

		// A list that holds only the centre goal has nothing to pick.
		return choices[pickIndex(choices.length, random)];
	});

	return goals.map((goal) => (keys.includes(goal.text.toLowerCase()) ? { ...goal, min: 1 } : goal));
}

/**
 * Names the goals in a list, for its tooltip (FR-60).
 * @param {GoalList} list - The list.
 * @returns {string} The goals, separated by commas.
 */
export function listGoalNames({ goals }) {
	return goals.map(({ text }) => text).join(', ');
}

/**
 * Lists the goal lists the user can choose from.
 * @param {import('./goal-list-format.js').CustomGoalList[]} customLists - The user's own lists.
 * @param {boolean} shouldUseCustomLists - Whether custom lists are turned on in the settings (FR-58).
 * @returns {GoalList[]} The built-in lists, then the user's own when they are turned on.
 */
export function offeredLists(customLists, shouldUseCustomLists) {
	return shouldUseCustomLists ? [...BUILT_IN_LISTS, ...customLists.map(toGoalList)] : [...BUILT_IN_LISTS];
}

/**
 * Checks the goal lists chosen for a card, and mixes them. A goal that matches the centre goal apart from its capitals is
 * the same goal, so it takes the centre goal's spelling.
 * @param {GoalList[]} lists - The lists chosen.
 * @param {object} options - The card, and where the random numbers come from.
 * @param {string} options.centreGoal - The goal for the centre square.
 * @param {function(): number} [options.random] - Gives numbers from 0 up to, but not including, 1. Defaults to Math.random.
 * @param {number} options.size - The number of squares along each side of the card.
 * @returns {{error: {code: 'none'}|({code: 'tooFew'} & GoalShortage)|null, goals: import('../card/default-goals.js').GoalRange[]}}
 *     The goals to draw from, or no goals and why the lists cannot be used.
 */
export function readChosenGoals(lists, { centreGoal, random = Math.random, size }) {
	if (lists.length === 0) {
		return { error: { code: 'none' }, goals: [] };
	}

	const mixed = combineGoals(lists).map((goal) => (goal.text.toLowerCase() === centreGoal.toLowerCase() ? { ...goal, text: centreGoal } : goal));
	const goals = lists.length > 1 ? guaranteeEachList(mixed, lists, centreGoal, random) : mixed;
	const shortage = findShortage(goals, size, centreGoal);

	return shortage ? { error: { code: 'tooFew', ...shortage }, goals: [] } : { error: null, goals };
}

/**
 * Turns one of the user's own lists into a list a card can be drawn from (FR-8). Each of its goals is equally likely, and
 * the first is offered for the centre square.
 * @param {import('./goal-list-format.js').CustomGoalList} customList - The user's list.
 * @returns {GoalList} The list, with a range for each goal.
 */
export function toGoalList({ goals, id, name }) {
	return { centreGoals: [goals[0]], goals: goals.map((text) => ({ ...CUSTOM_RANGE, text })), id, name };
}
