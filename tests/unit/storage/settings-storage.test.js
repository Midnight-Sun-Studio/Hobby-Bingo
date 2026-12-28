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
import { createBlockedStorage, createFakeStorage } from './fake-storage.js';

const DEFAULTS = { dateFormat: 'locale', formatVersion: 3, shouldUseCustomLists: false, theme: 'system', yearEnd: 'lock' };
const DARK = { ...DEFAULTS, theme: 'dark' };

describe('loadSettings', () => {
	test('loadSettings gives the defaults when nothing has been saved', () => {
		assert.deepEqual(loadSettings(createFakeStorage()), DEFAULTS);
	});

	test('loadSettings reads the settings saved under the Hobby Bingo key', () => {
		const storage = createFakeStorage({ [SETTINGS_STORAGE_KEY]: '{"formatVersion":1,"theme":"light"}' });

		assert.equal(loadSettings(storage).theme, 'light');
	});

	test('loadSettings gives the defaults when the browser blocks storage', () => {
		assert.deepEqual(loadSettings(createBlockedStorage()), DEFAULTS);
	});
});

describe('saveSettings', () => {
	test('saveSettings stores settings that loadSettings reads back', () => {
		const storage = createFakeStorage();

		saveSettings(DARK, storage);

		assert.deepEqual(loadSettings(storage), DARK);
	});

	test('saveSettings reports success', () => {
		assert.equal(saveSettings(DARK, createFakeStorage()), true);
	});

	test('saveSettings reports failure instead of throwing when the browser blocks storage', () => {
		assert.equal(saveSettings(DARK, createBlockedStorage()), false);
	});
});

describe('settings storage key', () => {
	test('the settings key names the app, so it cannot clash with other data on the site', () => {
		assert.match(SETTINGS_STORAGE_KEY, /^hobby-bingo/);
	});
});
