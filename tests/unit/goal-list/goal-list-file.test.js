/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-file.test.js
 * Description: Unit tests for the goal lists file: writing it, and checking all of it before anything is imported.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createGoalListFile, GOAL_LIST_FILE_APP, GoalListFileError, readGoalListFile } from '../../../src/goal-list/goal-list-file.js';
import { GOAL_LIST_FORMAT_VERSION, LIST_MAX_GOALS, LIST_NAME_MAX_LENGTH } from '../../../src/goal-list/goal-list-format.js';
import { GOAL_MAX_LENGTH } from '../../../src/square/square-fields.js';

const DRAGONS = { goals: ['Paint a dragon', 'Base a dragon'], id: '11111111-1111-4111-8111-111111111111', name: 'Dragons', updatedAt: '2026-12-27T12:00:00.000Z' };
const NOW = new Date('2026-12-28T09:30:00Z');
const SHIPS = { goals: ['Build a ship'], id: '22222222-2222-4222-8222-222222222222', name: 'Ships', updatedAt: '2026-12-26T12:00:00.000Z' };

describe('createGoalListFile', () => {
	test('createGoalListFile writes the lists with the app name, the time and the format version, and nothing else', () => {
		assert.deepEqual(JSON.parse(createGoalListFile([DRAGONS], NOW)), {
			app: GOAL_LIST_FILE_APP, exportedAt: NOW.toISOString(), formatVersion: GOAL_LIST_FORMAT_VERSION, lists: [DRAGONS],
		});
	});

	test('readGoalListFile reads back the lists, with their goals in the same order', () => {
		assert.deepEqual(readGoalListFile(createGoalListFile([SHIPS, DRAGONS], NOW)), [SHIPS, DRAGONS]);
	});
});

describe('readGoalListFile', () => {
	for (const [kind, text] of [
		['text that is not JSON', 'notes'],
		['JSON that is not an object', '[]'],
		['a card file', '{"app":"hobby-bingo","formatVersion":1,"cards":[],"photos":[]}'],
		['a settings file', '{"app":"hobby-bingo-settings","settings":{}}'],
	]) {
		test(`readGoalListFile refuses ${kind} as not a goal lists file`, () => {
			expectRefused(text, 'not-goal-lists');
		});
	}

	test('readGoalListFile refuses a file from a newer version of the app', () => {
		expectRefused(fileText({ formatVersion: GOAL_LIST_FORMAT_VERSION + 1, lists: 'a new shape' }), 'newer-version');
	});

	test('readGoalListFile refuses a file with no lists in it', () => {
		expectRefused(fileText({ lists: [] }), 'no-lists');
	});

	for (const [problem, fields] of [
		['no format version', { formatVersion: undefined }],
		['a format version that is not a whole number', { formatVersion: 1.5 }],
		['lists that are not an array', { lists: 'none' }],
		['the same list twice', { lists: [DRAGONS, DRAGONS] }],
	]) {
		test(`readGoalListFile refuses a file with ${problem} as damaged`, () => {
			expectRefused(fileText(fields), 'damaged');
		});
	}

	for (const [problem, list] of [
		['is not an object', null],
		['has no ID', { ...DRAGONS, id: undefined }],
		['has an ID that is not text', { ...DRAGONS, id: [DRAGONS.id] }],
		['has the ID of a built-in list', { ...DRAGONS, id: 'default' }],
		['has no name', { ...DRAGONS, name: undefined }],
		['has a blank name', { ...DRAGONS, name: ' ' }],
		['has a name that is too long', { ...DRAGONS, name: 'x'.repeat(LIST_NAME_MAX_LENGTH + 1) }],
		['has goals that are not an array', { ...DRAGONS, goals: 'Paint a dragon' }],
		['has no goals', { ...DRAGONS, goals: [] }],
		['has a goal that is not text', { ...DRAGONS, goals: [7] }],
		['has a goal that is too long', { ...DRAGONS, goals: ['x'.repeat(GOAL_MAX_LENGTH + 1)] }],
		['has too many goals', { ...DRAGONS, goals: Array.from({ length: LIST_MAX_GOALS + 1 }, (_, index) => `Goal ${index}`) }],
		['has no time', { ...DRAGONS, updatedAt: undefined }],
		['has a time that is not a date', { ...DRAGONS, updatedAt: 'yesterday' }],
	]) {
		test(`readGoalListFile refuses the whole file as damaged when one list ${problem}`, () => {
			expectRefused(fileText({ lists: [SHIPS, list] }), 'damaged');
		});
	}

	test('readGoalListFile accepts a list at every limit', () => {
		const goals = Array.from({ length: LIST_MAX_GOALS }, (_, index) => String(index).padStart(GOAL_MAX_LENGTH, 'x'));
		const list = { ...DRAGONS, goals, name: 'x'.repeat(LIST_NAME_MAX_LENGTH) };

		assert.deepEqual(readGoalListFile(fileText({ lists: [list] })), [list]);
	});

	test('readGoalListFile tidies goals and names as the app does when they are typed', () => {
		const untidy = { ...DRAGONS, goals: ['  Paint  a dragon', 'paint a dragon', '', 'Base a dragon'], name: ' Dragons ' };

		assert.deepEqual(readGoalListFile(fileText({ lists: [untidy] })), [DRAGONS]);
	});

	test('readGoalListFile leaves out details the app does not know', () => {
		assert.deepEqual(readGoalListFile(fileText({ lists: [{ ...DRAGONS, extra: 'text' }] })), [DRAGONS]);
	});
});

/**
 * Checks that a file is refused for the right reason.
 * @param {string} text - The file's text.
 * @param {string} reason - The reason expected.
 */
function expectRefused(text, reason) {
	assert.throws(() => readGoalListFile(text), (error) => error instanceof GoalListFileError && error.reason === reason);
}

/**
 * Writes a goal lists file with some of its fields changed.
 * @param {object} fields - The fields to change.
 * @returns {string} The file's text.
 */
function fileText(fields) {
	return JSON.stringify({ app: GOAL_LIST_FILE_APP, exportedAt: NOW.toISOString(), formatVersion: GOAL_LIST_FORMAT_VERSION, lists: [DRAGONS], ...fields });
}
