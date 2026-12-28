/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-format.js
 * Description: The versioned record of the user's own goal lists: reading and writing it, and checking a list the user has entered.
 *
 * This file is part of Hobby Bingo.
 */

import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';
import { GOAL_MAX_LENGTH, readGoal } from '../square/square-fields.js';

/**
 * The version of the goal lists record. Raise it, and convert older records when reading, whenever the shape changes.
 * @type {number}
 */
export const GOAL_LIST_FORMAT_VERSION = 1;

/**
 * The most goals a list can hold. It is more than the 81 squares of the largest card, and keeps the lists small enough
 * for local storage.
 * @type {number}
 */
export const LIST_MAX_GOALS = 200;

/**
 * The longest list name, in characters.
 * @type {number}
 */
export const LIST_NAME_MAX_LENGTH = 40;

/**
 * A goal list the user made (FR-8).
 * @typedef {object} CustomGoalList
 * @property {string[]} goals - The goals, in the order entered.
 * @property {string} id - The list's unique ID, which stays the same when it is changed.
 * @property {string} name - The list's name.
 * @property {string} updatedAt - When the list last changed, as an ISO 8601 time. Cloud sync (v3) needs it.
 */

/**
 * What is saved, once read.
 * @typedef {object} GoalListRecord
 * @property {Array} damaged - Lists that cannot be read. They are not shown, but are kept when the record is saved again.
 * @property {boolean} isNewer - True when a newer version of the app saved the record, so it must not be replaced.
 * @property {CustomGoalList[]} lists - The user's lists.
 */

/**
 * What is wrong with a field: a code from GOAL_LIST_ERRORS in the strings module, and the goal when only one is wrong.
 * @typedef {{code: string, goal: (string|undefined)}} GoalListError
 */

/**
 * Puts together a list from its checked details, stamped with the time it was changed.
 * @param {{goals: string[], name: string}} details - What readGoalListFields gave.
 * @param {object} [options] - The list's ID and time.
 * @param {function(): string} [options.createId] - Makes a unique ID. Defaults to crypto.randomUUID.
 * @param {string} [options.id] - The ID of the list being changed. Left out for a new list.
 * @param {Date} [options.now] - The time of the change. Defaults to the current time.
 * @returns {CustomGoalList} The list, not yet saved.
 */
export function createGoalList({ goals, name }, { createId = () => crypto.randomUUID(), id = createId(), now = new Date() } = {}) {
	return { goals, id, name, updatedAt: now.toISOString() };
}

/**
 * Tells whether a value is a goal list this version of the app can use.
 * @param {*} value - The value to check.
 * @returns {boolean} True when it has an ID, a name and at least one goal, all of which fit in a square.
 */
function isValidGoalList(value) {
	return isPlainObject(value) && hasId(value) && typeof value.name === 'string' && Array.isArray(value.goals) && value.goals.length > 0 &&
		value.goals.every((goal) => typeof goal === 'string' && goal.length <= GOAL_MAX_LENGTH);
}

/**
 * Reads the stored goal lists.
 * @param {string|null} text - The stored JSON text, or null when nothing has been saved.
 * @returns {GoalListRecord} The lists. There are none when the text is missing, damaged or from a newer version of the app.
 */
export function parseGoalLists(text) {
	const record = readRecord(text);
	const { formatVersion } = record;

	if (!isReadableVersion(formatVersion, GOAL_LIST_FORMAT_VERSION) || !Array.isArray(record.lists)) {
		return { damaged: [], isNewer: Number.isInteger(formatVersion) && formatVersion > GOAL_LIST_FORMAT_VERSION, lists: [] };
	}

	return { damaged: record.lists.filter((list) => !isValidGoalList(list)), isNewer: false, lists: record.lists.filter(isValidGoalList) };
}

/**
 * Checks goals entered one on each line.
 * @param {string} text - The text.
 * @returns {{error: GoalListError|null, goals: string[]}} The goals, each once, and the first problem found.
 */
function readGoalLines(text) {
	const lines = text.split('\n').filter((line) => line.trim() !== '');
	const longLine = lines.find((line) => readGoal(line).error);

	if (longLine !== undefined) {
		return { error: { code: 'tooLong', goal: longLine.trim() }, goals: [] };
	}

	const goals = new Map();

	for (const { goal } of lines.map(readGoal)) {
		if (!goals.has(goal.toLowerCase())) {
			goals.set(goal.toLowerCase(), goal);
		}
	}

	if (goals.size === 0) {
		return { error: { code: 'missing' }, goals: [] };
	}

	return { error: goals.size > LIST_MAX_GOALS ? { code: 'tooMany' } : null, goals: [...goals.values()] };
}

/**
 * Checks a goal list the user has entered.
 * @param {object} entered - The form's values, as text.
 * @param {string} entered.goals - The goals, one on each line. Blank lines and repeated goals are left out.
 * @param {string} entered.name - The list's name.
 * @param {string[]} otherNames - The names of the other lists, which this one cannot have.
 * @returns {{details: {goals: string[], name: string}|null, errors: {goals: (GoalListError|undefined), name: (GoalListError|undefined)}}}
 *     The checked details and no errors, or null details and every problem found.
 */
export function readGoalListFields({ goals: goalsText, name }, otherNames) {
	const { error: goalsError, goals } = readGoalLines(goalsText);
	const nameError = readNameError(name.trim(), otherNames);
	const errors = { ...(goalsError && { goals: goalsError }), ...(nameError && { name: nameError }) };

	return { details: goalsError || nameError ? null : { goals, name: name.trim() }, errors };
}

/**
 * Finds what is wrong with a list's name.
 * @param {string} name - The name, without surrounding spaces.
 * @param {string[]} otherNames - The names of the other lists.
 * @returns {GoalListError|null} The problem, or null when the name can be used.
 */
function readNameError(name, otherNames) {
	if (name === '') {
		return { code: 'missing' };
	}

	if (name.length > LIST_NAME_MAX_LENGTH) {
		return { code: 'tooLong' };
	}

	return otherNames.some((otherName) => otherName.toLowerCase() === name.toLowerCase()) ? { code: 'taken' } : null;
}

/**
 * Parses JSON text that should hold the goal lists, from storage or a file.
 * @param {string|null} text - The text to parse.
 * @returns {object} The record, or an empty object when the text does not hold one.
 */
export function readRecord(text) {
	try {
		const record = JSON.parse(text);

		return isPlainObject(record) ? record : {};
	}
	catch {
		// Text that is not JSON holds nothing that could be shown or kept.
		return {};
	}
}

/**
 * Writes the goal lists as text for storage.
 * @param {GoalListRecord} record - The lists to write, with any damaged ones, which go last.
 * @returns {string} JSON text that parseGoalLists reads back.
 */
export function serialiseGoalLists({ damaged, lists }) {
	return JSON.stringify({ formatVersion: GOAL_LIST_FORMAT_VERSION, lists: [...lists, ...damaged] });
}

/**
 * Gives a copy of the record with a list added, or changed when one with the same ID is there. A list deleted in another
 * tab while it was being changed is added again, so the user's work is not lost.
 * @param {GoalListRecord} record - The record.
 * @param {CustomGoalList} list - The new or changed list.
 * @returns {GoalListRecord} The new record. The one passed in is left unchanged.
 */
export function withGoalList(record, list) {
	const isSaved = record.lists.some(({ id }) => id === list.id);

	return { ...record, lists: isSaved ? record.lists.map((saved) => (saved.id === list.id ? list : saved)) : [...record.lists, list] };
}

/**
 * Gives a copy of the record without one of its lists.
 * @param {GoalListRecord} record - The record.
 * @param {string} listId - The ID of the list to leave out.
 * @returns {GoalListRecord} The new record. The one passed in is left unchanged.
 */
export function withoutGoalList(record, listId) {
	return { ...record, lists: record.lists.filter(({ id }) => id !== listId) };
}
