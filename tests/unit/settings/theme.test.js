/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme.test.js
 * Description: Unit tests for the theme choices and how each choice is applied to the page.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { barColourMedia, DEFAULT_THEME, normaliseTheme, THEME_CHOICES, themeAttributeFor } from '../../../src/settings/theme.js';

describe('theme choices', () => {
	test('the choices are following the device, light and dark', () => {
		assert.deepEqual([...THEME_CHOICES], ['system', 'light', 'dark']);
	});

	test('the default theme follows the device', () => {
		assert.equal(DEFAULT_THEME, 'system');
	});

	test('the list of choices cannot be changed', () => {
		assert.ok(Object.isFrozen(THEME_CHOICES));
	});
});

describe('normaliseTheme', () => {
	for (const theme of ['system', 'light', 'dark']) {
		test(`normaliseTheme keeps the valid choice ${theme}`, () => {
			assert.equal(normaliseTheme(theme), theme);
		});
	}

	test('normaliseTheme falls back to the device setting for an unknown name', () => {
		assert.equal(normaliseTheme('sepia'), 'system');
	});

	test('normaliseTheme falls back to the device setting for a missing value', () => {
		assert.equal(normaliseTheme(undefined), 'system');
	});

	test('normaliseTheme falls back to the device setting for a value that is not text', () => {
		assert.equal(normaliseTheme(1), 'system');
	});

	test('normaliseTheme is case-sensitive, so stored values match the page exactly', () => {
		assert.equal(normaliseTheme('Dark'), 'system');
	});
});

describe('themeAttributeFor', () => {
	test('themeAttributeFor gives light for the light theme', () => {
		assert.equal(themeAttributeFor('light'), 'light');
	});

	test('themeAttributeFor gives dark for the dark theme', () => {
		assert.equal(themeAttributeFor('dark'), 'dark');
	});

	test('themeAttributeFor gives null for the device setting, so the page follows the device', () => {
		assert.equal(themeAttributeFor('system'), null);
	});

	test('themeAttributeFor gives null for an unknown theme', () => {
		assert.equal(themeAttributeFor('sepia'), null);
	});
});

describe('barColourMedia', () => {
	for (const scheme of ['light', 'dark']) {
		test(`barColourMedia uses the ${scheme} colour on a ${scheme} device when the theme follows the device`, () => {
			assert.equal(barColourMedia('system', scheme), `(prefers-color-scheme: ${scheme})`);
		});

		test(`barColourMedia always uses the ${scheme} colour once the ${scheme} theme is chosen`, () => {
			assert.equal(barColourMedia(scheme, scheme), 'all');
		});
	}

	test('barColourMedia never uses the light colour once the dark theme is chosen', () => {
		assert.equal(barColourMedia('dark', 'light'), 'not all');
	});

	test('barColourMedia follows the device for an unknown theme', () => {
		assert.equal(barColourMedia('sepia', 'dark'), '(prefers-color-scheme: dark)');
	});
});
