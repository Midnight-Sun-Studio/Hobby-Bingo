/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        date-format.test.js
 * Description: Unit tests for the date format choices and writing a completion date in the chosen format.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	DATE_FORMAT_CHOICES,
	DEFAULT_DATE_FORMAT,
	formatDate,
	normaliseDateFormat,
	splitAtYear,
} from '../../../src/settings/date-format.js';

describe('date format choices', () => {
	test('the choices are the browser setting, day first, month first and ISO', () => {
		assert.deepEqual([...DATE_FORMAT_CHOICES], ['locale', 'day-first', 'month-first', 'iso']);
	});

	test('the default follows the browser setting, as dates looked before the setting existed', () => {
		assert.equal(DEFAULT_DATE_FORMAT, 'locale');
	});
});

describe('normaliseDateFormat', () => {
	test('normaliseDateFormat keeps every choice', () => {
		DATE_FORMAT_CHOICES.forEach((choice) => assert.equal(normaliseDateFormat(choice), choice));
	});

	test('normaliseDateFormat replaces an unknown value with the default', () => {
		assert.equal(normaliseDateFormat('julian'), 'locale');
	});

	test('normaliseDateFormat replaces a missing value with the default', () => {
		assert.equal(normaliseDateFormat(undefined), 'locale');
	});
});

describe('formatDate', () => {
	test('formatDate writes day first as day, month and year in numbers', () => {
		assert.equal(formatDate('2027-03-04', 'day-first'), '04/03/2027');
	});

	test('formatDate writes month first as month, day and year in numbers', () => {
		assert.equal(formatDate('2027-03-04', 'month-first'), '03/04/2027');
	});

	test('formatDate writes ISO as year, month and day', () => {
		assert.equal(formatDate('2027-03-04', 'iso'), '2027-03-04');
	});

	test('formatDate writes the browser setting in the given locale\'s own style', () => {
		assert.equal(formatDate('2027-03-04', 'locale', 'en-GB'), '4 Mar 2027');
	});

	test('formatDate follows a different locale for the browser setting', () => {
		assert.equal(formatDate('2027-03-04', 'locale', 'en-US'), 'Mar 4, 2027');
	});

	test('formatDate uses the browser setting for an unknown format', () => {
		assert.equal(formatDate('2027-03-04', 'julian', 'en-GB'), '4 Mar 2027');
	});

	test('formatDate keeps the last day of the year on that day for every format', () => {
		assert.deepEqual(
			DATE_FORMAT_CHOICES.map((choice) => formatDate('2027-12-31', choice, 'en-GB')),
			['31 Dec 2027', '31/12/2027', '12/31/2027', '2027-12-31'],
		);
	});
});

describe('splitAtYear', () => {
	test('splitAtYear splits a day-first date before the year', () => {
		assert.deepEqual(splitAtYear('04/03/2027'), ['04/03/', '2027']);
	});

	test('splitAtYear splits a month-first date before the year', () => {
		assert.deepEqual(splitAtYear('03/04/2027'), ['03/04/', '2027']);
	});

	test('splitAtYear splits an ISO date after the year', () => {
		assert.deepEqual(splitAtYear('2027-03-04'), ['2027-', '03-04']);
	});

	test('splitAtYear splits a numeric date in another locale\'s style before the year', () => {
		assert.deepEqual(splitAtYear('04.03.2027'), ['04.03.', '2027']);
	});

	test('splitAtYear leaves a date written with words whole, because it can already wrap between them', () => {
		assert.deepEqual(splitAtYear('4 Mar 2027'), ['4 Mar 2027']);
	});

	test('splitAtYear leaves numbers with no four-digit year whole', () => {
		assert.deepEqual(splitAtYear('04/03/27'), ['04/03/27']);
	});
});
