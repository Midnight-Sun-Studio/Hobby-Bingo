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

import {
	isValidSetting,
	parseSettings,
	serialiseSettings,
	SETTING_NAMES,
	SETTINGS_FORMAT_VERSION,
	withSetting,
} from '../../../src/settings/settings-format.js';

const DEFAULTS = { dateFormat: 'locale', formatVersion: 3, shouldUseCustomLists: false, theme: 'system', yearEnd: 'lock' };

describe('settings format version', () => {
	test('the settings format is version 3, which added the custom lists setting', () => {
		assert.equal(SETTINGS_FORMAT_VERSION, 3);
	});
});

describe('SETTING_NAMES', () => {
	test('the settings are the date format, whether to use custom lists, the theme and the year-end choice', () => {
		assert.deepEqual([...SETTING_NAMES], ['dateFormat', 'shouldUseCustomLists', 'theme', 'yearEnd']);
	});
});

describe('isValidSetting', () => {
	test('isValidSetting accepts a choice the setting allows', () => {
		assert.equal(isValidSetting('dateFormat', 'iso'), true);
	});

	test('isValidSetting refuses a choice the setting does not allow', () => {
		assert.equal(isValidSetting('theme', 'sepia'), false);
	});

	test('isValidSetting refuses a missing value, even though it would read as the default', () => {
		assert.equal(isValidSetting('yearEnd', undefined), false);
	});

	test('isValidSetting refuses a setting that does not exist', () => {
		assert.equal(isValidSetting('fontSize', 'large'), false);
	});

	test('isValidSetting refuses the name of a built-in object property', () => {
		assert.equal(isValidSetting('toString', 'x'), false);
	});
});

describe('parseSettings', () => {
	test('parseSettings gives defaults that follow the device theme and browser dates, and lock cards when their year ends', () => {
		assert.deepEqual(parseSettings(null), DEFAULTS);
	});

	test('parseSettings gives the defaults for text that is not JSON', () => {
		assert.deepEqual(parseSettings('{not json'), DEFAULTS);
	});

	test('parseSettings gives the defaults for JSON that is not an object', () => {
		assert.deepEqual(parseSettings('[1, 2]'), DEFAULTS);
	});

	test('parseSettings gives the defaults for JSON null', () => {
		assert.deepEqual(parseSettings('null'), DEFAULTS);
	});

	test('parseSettings reads a saved theme', () => {
		assert.equal(parseSettings('{"formatVersion":2,"theme":"dark"}').theme, 'dark');
	});

	test('parseSettings replaces an unknown theme with the device setting', () => {
		assert.equal(parseSettings('{"formatVersion":2,"theme":"sepia"}').theme, 'system');
	});

	test('parseSettings reads a saved date format', () => {
		assert.equal(parseSettings('{"formatVersion":2,"dateFormat":"iso"}').dateFormat, 'iso');
	});

	test('parseSettings replaces an unknown date format with the browser setting', () => {
		assert.equal(parseSettings('{"formatVersion":2,"dateFormat":"julian"}').dateFormat, 'locale');
	});

	test('parseSettings reads a saved year-end choice', () => {
		assert.equal(parseSettings('{"formatVersion":2,"yearEnd":"editable"}').yearEnd, 'editable');
	});

	test('parseSettings replaces an unknown year-end choice with lock', () => {
		assert.equal(parseSettings('{"formatVersion":2,"yearEnd":"archive"}').yearEnd, 'lock');
	});

	test('parseSettings reads version 1 settings, which only had a theme, and fills in the newer settings', () => {
		assert.deepEqual(parseSettings('{"formatVersion":1,"theme":"dark"}'), { ...DEFAULTS, theme: 'dark' });
	});

	test('parseSettings reads whether to use custom lists', () => {
		assert.equal(parseSettings('{"formatVersion":3,"shouldUseCustomLists":true}').shouldUseCustomLists, true);
	});

	test('parseSettings leaves custom lists off for anything but true, and for version 2 settings, which did not have them', () => {
		assert.equal(parseSettings('{"formatVersion":3,"shouldUseCustomLists":"yes"}').shouldUseCustomLists, false);
		assert.deepEqual(parseSettings('{"formatVersion":2,"theme":"dark"}'), { ...DEFAULTS, theme: 'dark' });
	});

	test('parseSettings adds the format version when it is missing', () => {
		assert.equal(parseSettings('{"theme":"light"}').formatVersion, 3);
	});

	test('parseSettings keeps settings it does not know, so they are not lost when saved again', () => {
		assert.equal(parseSettings('{"formatVersion":2,"theme":"light","gridSize":7}').gridSize, 7);
	});
});

describe('serialiseSettings', () => {
	test('serialiseSettings writes text that parseSettings reads back unchanged', () => {
		const settings = { dateFormat: 'month-first', formatVersion: 3, shouldUseCustomLists: true, theme: 'dark', yearEnd: 'editable' };

		assert.deepEqual(parseSettings(serialiseSettings(settings)), settings);
	});
});

describe('withSetting', () => {
	test('withSetting gives settings with the new theme', () => {
		assert.equal(withSetting(DEFAULTS, 'theme', 'dark').theme, 'dark');
	});

	test('withSetting gives settings with the new date format', () => {
		assert.equal(withSetting(DEFAULTS, 'dateFormat', 'day-first').dateFormat, 'day-first');
	});

	test('withSetting gives settings with the new year-end choice', () => {
		assert.equal(withSetting(DEFAULTS, 'yearEnd', 'editable').yearEnd, 'editable');
	});

	test('withSetting turns custom lists on and off', () => {
		assert.equal(withSetting(DEFAULTS, 'shouldUseCustomLists', true).shouldUseCustomLists, true);
		assert.equal(withSetting({ ...DEFAULTS, shouldUseCustomLists: true }, 'shouldUseCustomLists', false).shouldUseCustomLists, false);
	});

	test('withSetting keeps the other settings', () => {
		assert.equal(withSetting({ ...DEFAULTS, dateFormat: 'iso' }, 'theme', 'dark').dateFormat, 'iso');
	});

	test('withSetting leaves the original settings unchanged', () => {
		const settings = { ...DEFAULTS };

		withSetting(settings, 'theme', 'dark');

		assert.equal(settings.theme, 'system');
	});

	test('withSetting replaces an unknown theme with the device setting', () => {
		assert.equal(withSetting({ ...DEFAULTS, theme: 'dark' }, 'theme', 'sepia').theme, 'system');
	});

	test('withSetting replaces an unknown date format with the browser setting', () => {
		assert.equal(withSetting({ ...DEFAULTS, dateFormat: 'iso' }, 'dateFormat', 'julian').dateFormat, 'locale');
	});

	test('withSetting replaces an unknown year-end choice with lock', () => {
		assert.equal(withSetting({ ...DEFAULTS, yearEnd: 'editable' }, 'yearEnd', 'archive').yearEnd, 'lock');
	});

	test('withSetting throws for a setting that does not exist', () => {
		assert.throws(() => withSetting(DEFAULTS, 'fontSize', 'large'), RangeError);
	});
});
