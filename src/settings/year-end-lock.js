/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        year-end-lock.js
 * Description: The year-end setting, and the rule that locks a card once its year has ended.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * What happens to a card when its year ends until the user picks otherwise: it locks (FR-46).
 * @type {string}
 */
export const DEFAULT_YEAR_END = 'lock';

/**
 * What the user can choose to happen to a card when its year ends: it locks, or stays editable.
 * @type {readonly string[]}
 */
export const YEAR_END_CHOICES = Object.freeze(['lock', 'editable']);

/**
 * Tells whether a card is locked, so its squares and watermark cannot be changed. A card locks once its calendar year
 * has ended, unless the user has chosen to keep ended cards editable. Nothing is stored on the card, so changing the
 * setting unlocks or locks it again.
 * @param {{year?: number}} card - The card.
 * @param {string} yearEnd - The year-end setting. An unknown value is treated as DEFAULT_YEAR_END.
 * @param {Date} now - The current time. Its year is read in the device's own time zone, the year the user sees.
 * @returns {boolean} True when the card is locked.
 */
export function isCardLocked(card, yearEnd, now) {
	if (normaliseYearEnd(yearEnd) !== 'lock' || !Number.isInteger(card.year)) {
		return false;
	}

	return now.getFullYear() > card.year;
}

/**
 * Turns any stored or imported value into a valid year-end choice, so bad data never breaks the page.
 * @param {*} value - The value to check, such as a stored setting.
 * @returns {string} The value if it is one of YEAR_END_CHOICES, otherwise DEFAULT_YEAR_END.
 */
export function normaliseYearEnd(value) {
	return YEAR_END_CHOICES.includes(value) ? value : DEFAULT_YEAR_END;
}
