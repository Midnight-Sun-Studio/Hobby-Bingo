/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-format.test.js
 * Description: Unit tests for reading and writing the versioned app settings record.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { parseSettings, serialiseSettings, SETTINGS_FORMAT_VERSION, withTheme } from '../../../src/settings/settings-format.js';

describe('settings format version', () => {
	test('the settings format starts at version 1', () => {
		assert.equal(SETTINGS_FORMAT_VERSION, 1);
	});
});

describe('parseSettings', () => {
	test('parseSettings gives the defaults when nothing has been saved', () => {
		assert.deepEqual(parseSettings(null), { formatVersion: 1, theme: 'system' });
	});

	test('parseSettings gives the defaults for text that is not JSON', () => {
		assert.deepEqual(parseSettings('{not json'), { formatVersion: 1, theme: 'system' });
	});

	test('parseSettings gives the defaults for JSON that is not an object', () => {
		assert.deepEqual(parseSettings('[1, 2]'), { formatVersion: 1, theme: 'system' });
	});

	test('parseSettings gives the defaults for JSON null', () => {
		assert.deepEqual(parseSettings('null'), { formatVersion: 1, theme: 'system' });
	});

	test('parseSettings reads a saved theme', () => {
		assert.deepEqual(parseSettings('{"formatVersion":1,"theme":"dark"}'), { formatVersion: 1, theme: 'dark' });
	});

	test('parseSettings replaces an unknown theme with the device setting', () => {
		assert.equal(parseSettings('{"formatVersion":1,"theme":"sepia"}').theme, 'system');
	});

	test('parseSettings adds the format version when it is missing', () => {
		assert.equal(parseSettings('{"theme":"light"}').formatVersion, 1);
	});

	test('parseSettings keeps settings it does not know, so they are not lost when saved again', () => {
		assert.equal(parseSettings('{"formatVersion":1,"theme":"light","dateFormat":"iso"}').dateFormat, 'iso');
	});
});

describe('serialiseSettings', () => {
	test('serialiseSettings writes text that parseSettings reads back unchanged', () => {
		const settings = { formatVersion: 1, theme: 'dark' };

		assert.deepEqual(parseSettings(serialiseSettings(settings)), settings);
	});
});

describe('withTheme', () => {
	test('withTheme gives settings with the new theme', () => {
		assert.equal(withTheme({ formatVersion: 1, theme: 'system' }, 'dark').theme, 'dark');
	});

	test('withTheme keeps the other settings', () => {
		assert.equal(withTheme({ dateFormat: 'iso', formatVersion: 1, theme: 'system' }, 'dark').dateFormat, 'iso');
	});

	test('withTheme leaves the original settings unchanged', () => {
		const settings = { formatVersion: 1, theme: 'system' };

		withTheme(settings, 'dark');

		assert.equal(settings.theme, 'system');
	});

	test('withTheme replaces an unknown theme with the device setting', () => {
		assert.equal(withTheme({ formatVersion: 1, theme: 'dark' }, 'sepia').theme, 'system');
	});
});
