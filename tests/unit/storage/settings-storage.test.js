/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-storage.test.js
 * Description: Unit tests for loading and saving the app settings in the browser's storage.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { loadSettings, saveSettings, SETTINGS_STORAGE_KEY } from '../../../src/storage/settings-storage.js';

describe('loadSettings', () => {
	test('loadSettings gives the defaults when nothing has been saved', () => {
		assert.deepEqual(loadSettings(createFakeStorage()), { formatVersion: 1, theme: 'system' });
	});

	test('loadSettings reads the settings saved under the Hobby Bingo key', () => {
		const storage = createFakeStorage({ [SETTINGS_STORAGE_KEY]: '{"formatVersion":1,"theme":"light"}' });

		assert.equal(loadSettings(storage).theme, 'light');
	});

	test('loadSettings gives the defaults when the browser blocks storage', () => {
		assert.deepEqual(loadSettings(createBlockedStorage()), { formatVersion: 1, theme: 'system' });
	});
});

describe('saveSettings', () => {
	test('saveSettings stores settings that loadSettings reads back', () => {
		const storage = createFakeStorage();

		saveSettings({ formatVersion: 1, theme: 'dark' }, storage);

		assert.deepEqual(loadSettings(storage), { formatVersion: 1, theme: 'dark' });
	});

	test('saveSettings reports success', () => {
		assert.equal(saveSettings({ formatVersion: 1, theme: 'dark' }, createFakeStorage()), true);
	});

	test('saveSettings reports failure instead of throwing when the browser blocks storage', () => {
		assert.equal(saveSettings({ formatVersion: 1, theme: 'dark' }, createBlockedStorage()), false);
	});
});

describe('settings storage key', () => {
	test('the settings key names the app, so it cannot clash with other data on the site', () => {
		assert.match(SETTINGS_STORAGE_KEY, /^hobby-bingo/);
	});
});

/**
 * Builds a storage object whose every call throws, like localStorage when the browser blocks site data.
 * @returns {{getItem: Function, setItem: Function}} The blocked storage.
 */
function createBlockedStorage() {
	const block = () => {
		throw new Error('SecurityError: storage is blocked');
	};

	return { getItem: block, setItem: block };
}

/**
 * Builds an in-memory stand-in for localStorage.
 * @param {Object<string, string>} [initial] - Items already stored.
 * @returns {{getItem: Function, setItem: Function}} The fake storage.
 */
function createFakeStorage(initial = {}) {
	const items = new Map(Object.entries(initial));

	return {
		getItem: (key) => (items.has(key) ? items.get(key) : null),
		setItem: (key, value) => items.set(key, String(value)),
	};
}
