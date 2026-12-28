/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-storage.test.js
 * Description: Unit tests for saving and loading the user's goal lists, including when the browser blocks storage.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { GOAL_LIST_FORMAT_VERSION, withGoalList } from '../../../src/goal-list/goal-list-format.js';
import { changeGoalLists, GOAL_LIST_STORAGE_KEY, loadGoalLists } from '../../../src/storage/goal-list-storage.js';
import { PAGE_LAYOUT_STORAGE_KEY } from '../../../src/storage/page-layout-storage.js';
import { SETTINGS_STORAGE_KEY } from '../../../src/storage/settings-storage.js';
import { createBlockedStorage, createFakeStorage } from './fake-storage.js';

const DRAGONS = { goals: ['Paint a dragon'], id: 'a', name: 'Dragons', updatedAt: '2026-12-27T12:00:00.000Z' };
const SHIPS = { goals: ['Build a ship'], id: 'b', name: 'Ships', updatedAt: '2026-12-27T12:00:00.000Z' };

describe('changeGoalLists', () => {
	test('changeGoalLists saves a list that loadGoalLists reads back', () => {
		const storage = createFakeStorage();

		assert.deepEqual(changeGoalLists((record) => withGoalList(record, DRAGONS), storage), { errorCode: null, lists: [DRAGONS] });
		assert.deepEqual(loadGoalLists(storage), [DRAGONS]);
	});

	test('changeGoalLists starts from what is in storage, so a list saved in another tab is kept', () => {
		const storage = createFakeStorage();

		changeGoalLists((record) => withGoalList(record, DRAGONS), storage);

		assert.deepEqual(changeGoalLists((record) => withGoalList(record, SHIPS), storage).lists, [DRAGONS, SHIPS]);
	});

	test('changeGoalLists leaves lists saved by a newer version of the app as they are', () => {
		const text = JSON.stringify({ formatVersion: GOAL_LIST_FORMAT_VERSION + 1, lists: [DRAGONS] });
		const storage = createFakeStorage({ [GOAL_LIST_STORAGE_KEY]: text });

		assert.deepEqual(changeGoalLists((record) => withGoalList(record, SHIPS), storage), { errorCode: 'newerVersion', lists: [] });
		assert.equal(storage.getItem(GOAL_LIST_STORAGE_KEY), text);
	});

	test('changeGoalLists reports failure instead of throwing when the browser blocks storage', () => {
		assert.deepEqual(changeGoalLists((record) => withGoalList(record, SHIPS), createBlockedStorage()), { errorCode: 'failed', lists: [] });
	});

	test('changeGoalLists tells when the device is full', () => {
		const storage = {
			getItem: () => null,
			setItem: () => {
				throw new DOMException('Full', 'QuotaExceededError');
			},
		};

		assert.equal(changeGoalLists((record) => withGoalList(record, SHIPS), storage).errorCode, 'full');
	});
});

describe('goal list storage key', () => {
	test('the key names the app and is not one that another record uses', () => {
		assert.match(GOAL_LIST_STORAGE_KEY, /^hobby-bingo/);
		assert.ok(![PAGE_LAYOUT_STORAGE_KEY, SETTINGS_STORAGE_KEY].includes(GOAL_LIST_STORAGE_KEY));
	});
});

describe('loadGoalLists', () => {
	test('loadGoalLists gives no lists when nothing has been saved or the browser blocks storage', () => {
		assert.deepEqual(loadGoalLists(createFakeStorage()), []);
		assert.deepEqual(loadGoalLists(createBlockedStorage()), []);
	});
});
