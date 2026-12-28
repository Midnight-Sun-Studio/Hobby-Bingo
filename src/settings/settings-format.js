/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-format.js
 * Description: The versioned app settings record: reading it from text, writing it as text and changing it.
 *
 * This file is part of Hobby Bingo.
 */

import { normaliseDateFormat } from './date-format.js';
import { normaliseTheme } from './theme.js';
import { normaliseYearEnd } from './year-end-lock.js';

// Turns any value of each setting into a valid one, by setting name.
const NORMALISERS = Object.freeze({
	dateFormat: normaliseDateFormat,
	shouldUseCustomLists: (value) => value === true,
	theme: normaliseTheme,
	yearEnd: normaliseYearEnd,
});

/**
 * The names of the settings this version of the app knows, apart from formatVersion.
 * @type {readonly string[]}
 */
export const SETTING_NAMES = Object.freeze(Object.keys(NORMALISERS));

/**
 * The version of the settings record. Raise it, and convert older records when reading, whenever the shape changes.
 * Version 2 added dateFormat and yearEnd, and version 3 added shouldUseCustomLists. An older record is read by filling
 * in what it lacks with the defaults.
 * @type {number}
 */
export const SETTINGS_FORMAT_VERSION = 3;

/**
 * The app settings as they are stored.
 * @typedef {object} Settings
 * @property {string} dateFormat - One of DATE_FORMAT_CHOICES.
 * @property {number} formatVersion - The SETTINGS_FORMAT_VERSION the record was written with.
 * @property {boolean} shouldUseCustomLists - Whether the user's own goal lists are shown and can be used (FR-58).
 * @property {string} theme - One of THEME_CHOICES.
 * @property {string} yearEnd - One of YEAR_END_CHOICES.
 */

/**
 * Tells whether a value is one of the choices a setting allows, without replacing it with the default.
 * @param {string} name - The setting's name, such as 'theme'.
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value is a valid choice for the setting.
 */
export function isValidSetting(name, value) {
	return Object.hasOwn(NORMALISERS, name) && NORMALISERS[name](value) === value;
}

/**
 * Parses JSON text that should hold an object.
 * @param {string|null} text - The text to parse.
 * @returns {object} The object, or an empty object when the text is missing, not JSON or not an object.
 */
function parseObject(text) {
	if (typeof text !== 'string') {
		return {};
	}

	try {
		const value = JSON.parse(text);

		return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
	}
	catch {
		// Damaged settings are replaced by the defaults rather than stopping the app from opening.
		return {};
	}
}

/**
 * Reads a stored settings record, filling in defaults for anything missing or invalid.
 * Settings this version does not know are kept, so saving again does not lose them.
 * @param {string|null} text - The stored JSON text, or null when nothing has been saved.
 * @returns {Settings} The settings, always valid.
 */
export function parseSettings(text) {
	const stored = parseObject(text);
	const known = Object.fromEntries(Object.entries(NORMALISERS).map(([name, normalise]) => [name, normalise(stored[name])]));

	return { ...stored, ...known, formatVersion: SETTINGS_FORMAT_VERSION };
}

/**
 * Writes a settings record as text for storage.
 * @param {Settings} settings - The settings to write.
 * @returns {string} JSON text that parseSettings reads back.
 */
export function serialiseSettings(settings) {
	return JSON.stringify(settings);
}

/**
 * Gives a copy of the settings with one setting changed, leaving the original unchanged.
 * @param {Settings} settings - The current settings.
 * @param {string} name - The setting to change: 'dateFormat', 'shouldUseCustomLists', 'theme' or 'yearEnd'.
 * @param {*} value - The chosen value. An unknown value becomes that setting's default.
 * @returns {Settings} The new settings.
 * @throws {RangeError} If there is no setting with that name.
 */
export function withSetting(settings, name, value) {
	if (!Object.hasOwn(NORMALISERS, name)) {
		throw new RangeError(`There is no setting called ${name}.`);
	}

	return { ...settings, [name]: NORMALISERS[name](value) };
}
