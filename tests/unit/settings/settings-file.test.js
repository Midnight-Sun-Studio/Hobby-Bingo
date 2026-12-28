/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-file.test.js
 * Description: Unit tests for the settings file that copies the app settings to another device.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	createSettingsFile,
	readSettingsFile,
	SETTINGS_FILE_APP,
	SETTINGS_FILE_NAME,
	SettingsFileError,
} from '../../../src/settings/settings-file.js';

const EXPORTED_AT = new Date('2027-05-01T10:30:00Z');
const SETTINGS = { dateFormat: 'iso', formatVersion: 3, shouldUseCustomLists: true, theme: 'dark', yearEnd: 'editable' };

describe('createSettingsFile', () => {
	test('createSettingsFile names the app, so a file from elsewhere is recognised', () => {
		assert.equal(JSON.parse(createSettingsFile(SETTINGS, EXPORTED_AT)).app, SETTINGS_FILE_APP);
	});

	test('createSettingsFile records when the file was made', () => {
		assert.equal(JSON.parse(createSettingsFile(SETTINGS, EXPORTED_AT)).exportedAt, '2027-05-01T10:30:00.000Z');
	});

	test('createSettingsFile holds the settings with their format version', () => {
		assert.deepEqual(JSON.parse(createSettingsFile(SETTINGS, EXPORTED_AT)).settings, SETTINGS);
	});

	test('the settings file name says what the file is', () => {
		assert.equal(SETTINGS_FILE_NAME, 'hobby-bingo-settings.json');
	});
});

describe('readSettingsFile', () => {
	test('readSettingsFile reads a version 2 file, made before custom lists, and leaves them off', () => {
		const { shouldUseCustomLists, ...olderSettings } = { ...SETTINGS, formatVersion: 2 };

		assert.equal(shouldUseCustomLists, true);
		assert.deepEqual(readSettingsFile(fileText({ settings: olderSettings })), { ...SETTINGS, shouldUseCustomLists: false });
	});

	test('readSettingsFile refuses a version 3 file that does not say whether to use custom lists', () => {
		assertRefused(fileText({ settings: { ...SETTINGS, shouldUseCustomLists: undefined } }), 'damaged');
	});

	test('readSettingsFile reads back the settings createSettingsFile wrote', () => {
		assert.deepEqual(readSettingsFile(createSettingsFile(SETTINGS, EXPORTED_AT)), SETTINGS);
	});

	test('readSettingsFile keeps settings it does not know, as saved settings do', () => {
		const text = fileText({ settings: { ...SETTINGS, gridSize: 7 } });

		assert.equal(readSettingsFile(text).gridSize, 7);
	});

	test('readSettingsFile refuses text that is not JSON as not a settings file', () => {
		assertRefused('a shopping list', 'not-settings');
	});

	test('readSettingsFile refuses JSON that is not an object as not a settings file', () => {
		assertRefused('[1, 2]', 'not-settings');
	});

	test('readSettingsFile refuses a file from another app as not a settings file', () => {
		assertRefused(fileText({ app: 'paint-tracker' }), 'not-settings');
	});

	test('readSettingsFile refuses a Hobby Bingo card backup as not a settings file', () => {
		assertRefused(JSON.stringify({ app: 'hobby-bingo', cards: [], formatVersion: 1, photos: [] }), 'not-settings');
	});

	test('readSettingsFile refuses a file with no settings as damaged', () => {
		assertRefused(fileText({ settings: null }), 'damaged');
	});

	test('readSettingsFile refuses settings from a newer version of the app', () => {
		assertRefused(fileText({ settings: { ...SETTINGS, formatVersion: 99 } }), 'newer-version');
	});

	test('readSettingsFile refuses settings with no format version as damaged', () => {
		const { formatVersion, ...unversioned } = SETTINGS;

		assertRefused(fileText({ settings: unversioned }), 'damaged');
	});

	test('readSettingsFile refuses an unknown theme as damaged', () => {
		assertRefused(fileText({ settings: { ...SETTINGS, theme: 'sepia' } }), 'damaged');
	});

	test('readSettingsFile refuses an unknown date format as damaged', () => {
		assertRefused(fileText({ settings: { ...SETTINGS, dateFormat: 'julian' } }), 'damaged');
	});

	test('readSettingsFile refuses an unknown year-end choice as damaged', () => {
		assertRefused(fileText({ settings: { ...SETTINGS, yearEnd: 'archive' } }), 'damaged');
	});

	test('readSettingsFile refuses a missing setting as damaged, rather than quietly resetting it', () => {
		const { dateFormat, ...withoutDateFormat } = SETTINGS;

		assertRefused(fileText({ settings: withoutDateFormat }), 'damaged');
	});

	test('readSettingsFile gives every refusal as a SettingsFileError', () => {
		assert.throws(() => readSettingsFile('nope'), SettingsFileError);
	});
});

/**
 * Checks that readSettingsFile refuses some text for the expected reason.
 * @param {string} text - The file's text.
 * @param {string} reason - The reason the error should give.
 */
function assertRefused(text, reason) {
	assert.throws(() => readSettingsFile(text), (error) => error instanceof SettingsFileError && error.reason === reason);
}

/**
 * Writes a settings file's text, with some of its fields changed.
 * @param {object} changes - The fields to change.
 * @returns {string} The file's text.
 */
function fileText(changes) {
	return JSON.stringify({ ...JSON.parse(createSettingsFile(SETTINGS, EXPORTED_AT)), ...changes });
}
