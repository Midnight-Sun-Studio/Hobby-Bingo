/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        date-format.js
 * Description: The date format choices for completion dates, and writing a date in the chosen format.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCalendarDate } from '../shared/calendar-date.js';

/**
 * The date formats the user can choose (FR-36), in the order the settings show them: the browser's own style, day
 * first, month first and ISO.
 * @type {readonly string[]}
 */
export const DATE_FORMAT_CHOICES = Object.freeze(['locale', 'day-first', 'month-first', 'iso']);

/**
 * The date format until the user picks one: the browser's own style, which is how dates looked before the setting.
 * @type {string}
 */
export const DEFAULT_DATE_FORMAT = 'locale';

// A date written only in numbers, with its four-digit year first or last, such as 2027-03-04 or 04/03/2027.
const NUMERIC_DATE_PATTERN = /^(?:(\d{4}[-/.])(\d.*\d)|(\d.*[-/.])(\d{4}))$/;

/**
 * Writes a calendar date for people to read, in one of DATE_FORMAT_CHOICES.
 * @param {string} date - The date as YYYY-MM-DD. It must pass isCalendarDate.
 * @param {string} dateFormat - The chosen format. An unknown one is treated as DEFAULT_DATE_FORMAT.
 * @param {string} [locale] - The language and region for the browser's own style. Defaults to the browser's.
 * @returns {string} The date, such as 04/03/2027 day first or 2027-03-04 in ISO.
 */
export function formatDate(date, dateFormat, locale) {
	const [year, month, day] = date.split('-');

	switch (normaliseDateFormat(dateFormat)) {
		case 'day-first':
			return `${day}/${month}/${year}`;
		case 'month-first':
			return `${month}/${day}/${year}`;
		case 'iso':
			return date;
		default:
			return formatCalendarDate(date, locale);
	}
}

/**
 * Turns any stored or imported value into a valid date format, so bad data never breaks the page.
 * @param {*} value - The value to check, such as a stored setting.
 * @returns {string} The value if it is one of DATE_FORMAT_CHOICES, otherwise DEFAULT_DATE_FORMAT.
 */
export function normaliseDateFormat(value) {
	return DATE_FORMAT_CHOICES.includes(value) ? value : DEFAULT_DATE_FORMAT;
}

/**
 * Splits a date written only in numbers into the part with the year and the rest, so that a narrow date banner can
 * wrap it between the two and nowhere else, never as 2027-03- over 04.
 * @param {string} text - The date as it is shown, such as formatDate gives.
 * @returns {string[]} Two parts, such as ['04/03/', '2027'] or ['2027-', '03-04'], or the whole text alone when it
 *     holds words, which can already wrap between them, or has no four-digit year.
 */
export function splitAtYear(text) {
	const match = NUMERIC_DATE_PATTERN.exec(text);

	if (!match) {
		return [text];
	}

	return match[1] ? [match[1], match[2]] : [match[3], match[4]];
}
