/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-merge.test.js
 * Description: Unit tests for adding imported goal lists to the user's own: which ones to ask about, and how names stay different.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { LIST_NAME_MAX_LENGTH } from '../../../src/goal-list/goal-list-format.js';
import { findChangedLists, mergeGoalLists } from '../../../src/goal-list/goal-list-merge.js';

const DRAGONS = { goals: ['Paint a dragon'], id: 'a', name: 'Dragons', updatedAt: '2026-12-27T12:00:00.000Z' };
const NEW_DRAGONS = { ...DRAGONS, goals: ['Paint a dragon', 'Base a dragon'], updatedAt: '2026-12-28T12:00:00.000Z' };
const SHIPS = { goals: ['Build a ship'], id: 'b', name: 'Ships', updatedAt: '2026-12-27T12:00:00.000Z' };

describe('findChangedLists', () => {
	test('findChangedLists gives a list with the same ID and different goals, with the saved one', () => {
		assert.deepEqual(findChangedLists([DRAGONS, SHIPS], [NEW_DRAGONS]), [{ imported: NEW_DRAGONS, saved: DRAGONS }]);
	});

	test('findChangedLists gives a list whose goals are in a different order', () => {
		const reversed = { ...NEW_DRAGONS, goals: [...NEW_DRAGONS.goals].reverse() };

		assert.equal(findChangedLists([NEW_DRAGONS], [reversed]).length, 1);
	});

	test('findChangedLists gives a list whose name changed', () => {
		assert.equal(findChangedLists([DRAGONS], [{ ...DRAGONS, name: 'Big dragons' }]).length, 1);
	});

	test('findChangedLists leaves out new lists, and lists that differ only in when they changed', () => {
		assert.deepEqual(findChangedLists([DRAGONS], [{ ...DRAGONS, updatedAt: NEW_DRAGONS.updatedAt }, SHIPS]), []);
	});

	test('findChangedLists leaves out a list that was given a number when it was first imported', () => {
		const imported = { ...SHIPS, name: 'Dragons' };
		const { lists } = mergeGoalLists([DRAGONS], [imported], new Set());

		assert.deepEqual(findChangedLists(lists, [imported]), []);
	});
});

describe('mergeGoalLists', () => {
	test('mergeGoalLists adds new lists after the saved ones', () => {
		assert.deepEqual(mergeGoalLists([DRAGONS], [SHIPS], new Set()), { added: 1, left: 0, lists: [DRAGONS, SHIPS], replaced: 0 });
	});

	test('mergeGoalLists puts a replaced list where the saved one was', () => {
		assert.deepEqual(mergeGoalLists([DRAGONS, SHIPS], [NEW_DRAGONS], new Set(['a'])), {
			added: 0, left: 0, lists: [NEW_DRAGONS, SHIPS], replaced: 1,
		});
	});

	test('mergeGoalLists leaves a saved list alone unless it is to be replaced', () => {
		assert.deepEqual(mergeGoalLists([DRAGONS], [NEW_DRAGONS], new Set()), { added: 0, left: 1, lists: [DRAGONS], replaced: 0 });
	});

	test('mergeGoalLists adds a list that was to be replaced but has since been deleted', () => {
		assert.deepEqual(mergeGoalLists([], [NEW_DRAGONS], new Set(['a'])), { added: 1, left: 0, lists: [NEW_DRAGONS], replaced: 0 });
	});

	test('mergeGoalLists numbers a new list whose name is taken, whatever its capitals', () => {
		assert.deepEqual(namesAfterImport([DRAGONS], [{ ...SHIPS, name: 'dragons' }]), ['Dragons', 'dragons 2']);
	});

	test('mergeGoalLists goes on to the next number that is free', () => {
		const second = { ...DRAGONS, id: 'c', name: 'Dragons 2' };

		assert.deepEqual(namesAfterImport([DRAGONS, second], [{ ...SHIPS, name: 'Dragons' }]), ['Dragons', 'Dragons 2', 'Dragons 3']);
	});

	test('mergeGoalLists numbers a list with the name of a built-in one', () => {
		assert.deepEqual(namesAfterImport([], [{ ...SHIPS, name: 'Scale Models' }]), ['Scale Models 2']);
	});

	test('mergeGoalLists numbers the second of two lists in the file with one name', () => {
		assert.deepEqual(namesAfterImport([], [DRAGONS, { ...SHIPS, name: 'Dragons' }]), ['Dragons', 'Dragons 2']);
	});

	test('mergeGoalLists shortens a long name to make room for its number', () => {
		const name = 'x'.repeat(LIST_NAME_MAX_LENGTH);

		assert.equal(namesAfterImport([{ ...DRAGONS, name }], [{ ...SHIPS, name }])[1], `${'x'.repeat(LIST_NAME_MAX_LENGTH - 2)} 2`);
	});

	test('mergeGoalLists does not cut an emoji in half when it shortens a name', () => {
		const name = `${'x'.repeat(LIST_NAME_MAX_LENGTH - 3)}🐉x`;

		assert.equal(namesAfterImport([{ ...DRAGONS, name }], [{ ...SHIPS, name }])[1], `${'x'.repeat(LIST_NAME_MAX_LENGTH - 3)} 2`);
	});

	test('mergeGoalLists lets two replaced lists swap names', () => {
		const imported = [{ ...DRAGONS, name: 'Ships' }, { ...SHIPS, name: 'Dragons' }];

		assert.deepEqual(mergeGoalLists([DRAGONS, SHIPS], imported, new Set(['a', 'b'])).lists, imported);
	});

	test('mergeGoalLists numbers a replaced list whose new name belongs to a list that is kept', () => {
		const { lists } = mergeGoalLists([DRAGONS, SHIPS], [{ ...DRAGONS, name: 'Ships' }], new Set(['a']));

		assert.deepEqual(lists.map(({ name }) => name), ['Ships 2', 'Ships']);
	});
});

/**
 * Imports lists that are all new, and names what is there afterwards.
 * @param {object[]} savedLists - The user's lists.
 * @param {object[]} importedLists - The new lists.
 * @returns {string[]} The names, in order.
 */
function namesAfterImport(savedLists, importedLists) {
	return mergeGoalLists(savedLists, importedLists, new Set()).lists.map(({ name }) => name);
}
