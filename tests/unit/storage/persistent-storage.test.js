/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        persistent-storage.test.js
 * Description: Unit tests for asking the browser to keep the app's data rather than delete it to free up space.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { askToKeepData } from '../../../src/storage/persistent-storage.js';

describe('askToKeepData', () => {
	test('askToKeepData gives true when the browser agrees to keep the data', async () => {
		assert.equal(await askToKeepData(createStorageManager(true)), true);
	});

	test('askToKeepData gives false when the browser declines', async () => {
		assert.equal(await askToKeepData(createStorageManager(false)), false);
	});

	test('askToKeepData asks the browser once', async () => {
		const storageManager = createStorageManager(true);

		await askToKeepData(storageManager);

		assert.equal(storageManager.calls, 1);
	});

	test('askToKeepData gives false when the browser has no storage manager', async () => {
		assert.equal(await askToKeepData(undefined), false);
	});

	test('askToKeepData gives false when the browser cannot be asked to keep data', async () => {
		assert.equal(await askToKeepData({}), false);
	});

	test('askToKeepData gives false instead of rejecting when asking fails', async () => {
		const storageManager = { persist: () => Promise.reject(new Error('Blocked')) };

		assert.equal(await askToKeepData(storageManager), false);
	});
});

/**
 * Makes a stand-in for the browser's storage manager that counts how often it is asked to keep the data.
 * @param {boolean} isGranted - The browser's answer.
 * @returns {{calls: number, persist: function(): Promise<boolean>}} The stand-in.
 */
function createStorageManager(isGranted) {
	const storageManager = {
		calls: 0,
		persist: async () => {
			storageManager.calls += 1;

			return isGranted;
		},
	};

	return storageManager;
}
