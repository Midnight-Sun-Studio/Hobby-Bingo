/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-fields.js
 * Description: Checks an edited goal and completion date, and lists the squares a photo can move to.
 *
 * This file is part of Hobby Bingo.
 */

import { gridSizeOf } from '../card/grid-size.js';
import { isCalendarDate } from '../shared/calendar-date.js';

/**
 * The earliest completion date that can be entered, as YYYY-MM-DD. It catches a year typed with too few digits, which a
 * date box takes as a year such as 0027.
 * @type {string}
 */
export const EARLIEST_DATE = '2000-01-01';

/**
 * The longest goal, in characters, so that it can still be read in a square on a phone.
 * @type {number}
 */
export const GOAL_MAX_LENGTH = 40;

/**
 * Lists the squares a photo can be moved to: every square but its own.
 * @param {import('../card/card-format.js').Square[]} squares - The card's squares, in reading order.
 * @param {string} fromId - The ID of the square the photo is on.
 * @returns {{column: number, row: number, square: import('../card/card-format.js').Square}[]} Each square with its row
 *     and column, counting from 1.
 */
export function listMoveTargets(squares, fromId) {
	const size = gridSizeOf(squares);

	return squares
		.map((square, index) => ({ column: (index % size) + 1, row: Math.floor(index / size) + 1, square }))
		.filter(({ square }) => square.id !== fromId);
}

/**
 * Checks a completion date the user entered (FR-33).
 * @param {string} value - The date box's value: YYYY-MM-DD, or empty text when no whole date was entered.
 * @param {string} today - Today's date as YYYY-MM-DD.
 * @returns {{completedOn: string|null, error: 'missing'|'future'|'tooEarly'|null}} The date, or null and what is wrong.
 */
export function readCompletionDate(value, today) {
	if (!isCalendarDate(value)) {
		return { completedOn: null, error: 'missing' };
	}

	// YYYY-MM-DD dates sort as text in date order.
	if (value > today) {
		return { completedOn: null, error: 'future' };
	}

	return value < EARLIEST_DATE ? { completedOn: null, error: 'tooEarly' } : { completedOn: value, error: null };
}

/**
 * Checks a goal the user entered (FR-20).
 * @param {string} value - The goal as entered.
 * @returns {{error: 'missing'|'tooLong'|null, goal: string|null}} The goal without spare spaces, or null and what is
 *     wrong.
 */
export function readGoal(value) {
	const goal = value.trim().replace(/\s+/g, ' ');

	if (goal === '') {
		return { error: 'missing', goal: null };
	}

	return goal.length > GOAL_MAX_LENGTH ? { error: 'tooLong', goal: null } : { error: null, goal };
}
