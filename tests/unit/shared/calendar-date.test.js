/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        calendar-date.test.js
 * Description: Unit tests for calendar dates: the day a moment falls on, checking a stored date and showing it.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { calendarDateOf, formatCalendarDate, isCalendarDate } from '../../../src/shared/calendar-date.js';

describe('calendarDateOf', () => {
	test('calendarDateOf gives the day in the device\'s own time zone', () => {
		assert.equal(calendarDateOf(new Date(2027, 2, 4, 23, 59)), '2027-03-04');
		assert.equal(calendarDateOf(new Date(2027, 2, 4, 0, 1)), '2027-03-04');
	});

	test('calendarDateOf writes the year with four digits', () => {
		const date = new Date(2027, 0, 1);
		date.setFullYear(987);

		assert.equal(calendarDateOf(date), '0987-01-01');
	});
});

describe('isCalendarDate', () => {
	for (const date of ['2027-03-04', '2028-02-29', '2027-12-31']) {
		test(`isCalendarDate accepts ${date}`, () => {
			assert.equal(isCalendarDate(date), true);
		});
	}

	for (const value of ['2027-02-29', '2027-13-01', '2027-00-10', '2027-01-32', '0000-00-00', '2027-3-4', '2027-03-04T00:00:00Z', '', null, undefined, 20270304]) {
		test(`isCalendarDate rejects ${JSON.stringify(value) ?? 'undefined'}`, () => {
			assert.equal(isCalendarDate(value), false);
		});
	}
});

describe('formatCalendarDate', () => {
	test('formatCalendarDate follows the order the locale uses', () => {
		assert.equal(formatCalendarDate('2027-03-04', 'en-GB'), '4 Mar 2027');
		assert.equal(formatCalendarDate('2027-03-04', 'en-US'), 'Mar 4, 2027');
	});

	test('formatCalendarDate uses the browser\'s locale when none is given', () => {
		assert.match(formatCalendarDate('2027-03-04'), /2027/);
	});
});
