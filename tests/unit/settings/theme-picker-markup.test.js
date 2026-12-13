/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme-picker-markup.test.js
 * Description: Checks that the theme picker in index.html offers exactly the theme choices the code knows.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEFAULT_THEME, THEME_CHOICES } from '../../../src/settings/theme.js';

const INDEX_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'index.html');

describe('theme picker markup', () => {
	const radios = readThemeRadios();

	test('the theme picker has one radio button for each theme choice, in the same order', () => {
		assert.deepEqual(radios.map((radio) => radio.value), [...THEME_CHOICES]);
	});

	test('the theme picker starts with the default theme ticked, before the script runs', () => {
		assert.deepEqual(radios.filter((radio) => radio.isChecked).map((radio) => radio.value), [DEFAULT_THEME]);
	});
});

/**
 * Reads the theme radio buttons from index.html.
 * @returns {{value: string, isChecked: boolean}[]} Each radio button's value and whether it is ticked, in page order.
 */
function readThemeRadios() {
	const html = readFileSync(INDEX_PATH, 'utf8');

	return [...html.matchAll(/<input\b[^>]*\bname="theme"[^>]*>/g)].map(([tag]) => ({
		isChecked: /\schecked\b/.test(tag),
		value: tag.match(/\bvalue="([^"]*)"/)?.[1],
	}));
}
