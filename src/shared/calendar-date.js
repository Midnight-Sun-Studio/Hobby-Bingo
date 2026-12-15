/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        calendar-date.js
 * Description: Calendar dates, such as a square's completion date: days with no time or time zone, kept as YYYY-MM-DD text.
 *
 * This file is part of Hobby Bingo.
 */

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Gives the calendar date a moment falls on.
 * @param {Date} moment - The moment. Its day is read in the device's own time zone, which is the day the user sees.
 * @returns {string} The date as YYYY-MM-DD.
 */
export function calendarDateOf(moment) {
	const year = String(moment.getFullYear()).padStart(4, '0');
	const month = String(moment.getMonth() + 1).padStart(2, '0');
	const day = String(moment.getDate()).padStart(2, '0');

	return `${year}-${month}-${day}`;
}

/**
 * Writes a calendar date for people to read, such as 4 Mar 2027.
 * @param {string} date - The date as YYYY-MM-DD. It must pass isCalendarDate.
 * @param {string} [locale] - The language and region that set the order and month names. Defaults to the browser's.
 * @returns {string} The date in words and numbers.
 */
export function formatCalendarDate(date, locale) {
	// The date is read and written in UTC, so no time zone can move it to the day before or after.
	const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC', year: 'numeric' });

	return format.format(new Date(`${date}T00:00:00Z`));
}

/**
 * Tells whether a value is a real calendar date in the form the app stores.
 * @param {*} value - The value to check.
 * @returns {boolean} True for YYYY-MM-DD text naming a day that exists, so not for 2027-02-30.
 */
export function isCalendarDate(value) {
	const [, year, month, day] = (typeof value === 'string' && CALENDAR_DATE_PATTERN.exec(value)) || [];

	if (!year) {
		return false;
	}

	// A day past the end of its month rolls over into the next month, which shows that it does not exist.
	const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

	return date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
}
