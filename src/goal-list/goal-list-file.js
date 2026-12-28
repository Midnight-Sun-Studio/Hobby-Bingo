/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-file.js
 * Description: The goal lists file, which copies the user's own goal lists to another device or person: writing it and checking it on import.
 *
 * This file is part of Hobby Bingo.
 */

import { isPlainObject, isReadableVersion } from '../shared/record-checks.js';
import { GOAL_LIST_FORMAT_VERSION, readGoalListFields, readRecord } from './goal-list-format.js';

/**
 * The app name every goal lists file carries. It differs from the card and settings files', so none can be imported as
 * another.
 * @type {string}
 */
export const GOAL_LIST_FILE_APP = 'hobby-bingo-goal-lists';

/**
 * The name an exported goal lists file is saved under.
 * @type {string}
 */
export const GOAL_LIST_FILE_NAME = 'hobby-bingo-goal-lists.json';

// The form crypto.randomUUID gives. Anything else was not made by the app, and could be the ID of a built-in list.
const LIST_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/**
 * The error readGoalListFile throws when it cannot use a file. The reason tells the app which message to show.
 */
export class GoalListFileError extends Error {
	/**
	 * Creates the error.
	 * @param {'damaged'|'newer-version'|'no-lists'|'not-goal-lists'} reason - Why the file cannot be used: it is
	 *     damaged, it was made by a newer version of the app, it holds no lists, or it is not a goal lists file.
	 */
	constructor(reason) {
		super(`The goal lists file cannot be used: ${reason}`);
		this.name = 'GoalListFileError';
		this.reason = reason;
	}
}

/**
 * Writes goal lists as the text of a goal lists file (FR-61).
 * @param {import('./goal-list-format.js').CustomGoalList[]} lists - The lists to export.
 * @param {Date} exportedAt - When the file is being made.
 * @returns {string} The file's JSON text.
 */
export function createGoalListFile(lists, exportedAt) {
	// Indented, so the file is readable if someone opens it.
	return JSON.stringify({ app: GOAL_LIST_FILE_APP, exportedAt: exportedAt.toISOString(), formatVersion: GOAL_LIST_FORMAT_VERSION, lists }, null, '\t');
}

/**
 * Tells whether a value from a file has every field of a goal list, each of the right kind.
 * @param {*} list - The value.
 * @returns {boolean} True when it does. Its name and goals may still break the app's limits.
 */
function hasListFields(list) {
	return isPlainObject(list) && typeof list.id === 'string' && LIST_ID.test(list.id) && typeof list.name === 'string' &&
		Array.isArray(list.goals) && list.goals.every((goal) => typeof goal === 'string') &&
		typeof list.updatedAt === 'string' && !Number.isNaN(Date.parse(list.updatedAt));
}

/**
 * Reads the goal lists from a file's text, checking all of them before any are used.
 * @param {string} text - The file's text.
 * @returns {import('./goal-list-format.js').CustomGoalList[]} The lists, in the file's order.
 * @throws {GoalListFileError} If the text is not a goal lists file, was made by a newer version of the app, holds no
 *     lists, or holds one that is damaged or breaks the limits for lists made in the app.
 */
export function readGoalListFile(text) {
	const { app, formatVersion, lists } = readRecord(text);

	if (app !== GOAL_LIST_FILE_APP) {
		throw new GoalListFileError('not-goal-lists');
	}

	if (Number.isInteger(formatVersion) && formatVersion > GOAL_LIST_FORMAT_VERSION) {
		throw new GoalListFileError('newer-version');
	}

	if (!isReadableVersion(formatVersion, GOAL_LIST_FORMAT_VERSION) || !Array.isArray(lists)) {
		throw new GoalListFileError('damaged');
	}

	if (lists.length === 0) {
		throw new GoalListFileError('no-lists');
	}

	const checkedLists = lists.map(readList);

	if (new Set(checkedLists.map(({ id }) => id)).size < lists.length) {
		throw new GoalListFileError('damaged');
	}

	return checkedLists;
}

/**
 * Checks one goal list from a file against the same limits as a list typed into the app.
 * @param {*} list - The list from the file.
 * @returns {import('./goal-list-format.js').CustomGoalList} The list, without any fields the app does not know.
 * @throws {GoalListFileError} With reason damaged if it is not a list the app could have made.
 */
function readList(list) {
	// Names are not compared here, because one that is taken is given a number instead of being refused.
	const { details } = hasListFields(list) ? readGoalListFields({ goals: list.goals.join('\n'), name: list.name }, []) : { details: null };

	if (!details) {
		throw new GoalListFileError('damaged');
	}

	return { ...details, id: list.id, updatedAt: new Date(list.updatedAt).toISOString() };
}
