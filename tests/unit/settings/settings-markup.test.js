/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-markup.test.js
 * Description: Checks that the settings dialog in index.html offers exactly the date format and year-end choices the code knows.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DATE_FORMAT_CHOICES } from '../../../src/settings/date-format.js';
import { YEAR_END_CHOICES } from '../../../src/settings/year-end-lock.js';

const HTML = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'index.html'), 'utf8');

describe('settings markup', () => {
	test('the date format list has one option for each date format, in the same order', () => {
		const list = /<select\b[^>]*\bname="dateFormat"[^>]*>([\s\S]*?)<\/select>/.exec(HTML)?.[1] ?? '';
		const values = [...list.matchAll(/<option\b[^>]*\bvalue="([^"]*)"/g)].map(([, value]) => value);

		assert.deepEqual(values, [...DATE_FORMAT_CHOICES]);
	});

	test('the year-end choice has one radio button for each choice, in the same order', () => {
		const values = [...HTML.matchAll(/<input\b[^>]*\bname="yearEnd"[^>]*>/g)].map(([tag]) => /\bvalue="([^"]*)"/.exec(tag)[1]);

		assert.deepEqual(values, [...YEAR_END_CHOICES]);
	});
});
