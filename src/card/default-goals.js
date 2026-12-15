/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        default-goals.js
 * Description: The default hobby goal list that every version 1 card is drawn from, with how often each goal appears.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * A hobby goal and how many squares of a 5x5 card it fills, which sets how rare it is.
 * @typedef {object} GoalRange
 * @property {string} text - The short phrase shown in the square.
 * @property {number} min - The fewest squares the goal fills.
 * @property {number} max - The most squares the goal fills.
 */

/**
 * The default goal list from the requirements (FR-7, FR-25). The phrases live here rather than in the strings module
 * because they are data copied into each card when it is made, not interface text: changing the language later must
 * not change the goals on cards already made.
 * @type {ReadonlyArray<Readonly<GoalRange>>}
 */
export const DEFAULT_GOALS = Object.freeze([
	{ max: 4, min: 1, text: 'Un-named Hero or Character' },
	{ max: 1, min: 0, text: 'Named Hero or Character' },
	{ max: 5, min: 1, text: 'Terrain Piece' },
	{ max: 5, min: 1, text: 'Unit of 3+ Models' },
	{ max: 4, min: 1, text: 'Unit of 5+ Models' },
	{ max: 3, min: 1, text: 'Unit of 10+ Models' },
	{ max: 4, min: 1, text: 'Vehicle or Monster' },
	{ max: 1, min: 0, text: 'Lord of War or Behemoth' },
	{ max: 2, min: 1, text: 'Kitbashed Model' },
	{ max: 3, min: 1, text: 'Any Model' },
].map((goal) => Object.freeze(goal)));

/**
 * The easy goal that fills the free centre square (FR-18). It is one of DEFAULT_GOALS, and the centre counts towards
 * its range.
 * @type {string}
 */
export const FREE_GOAL = 'Any Model';
