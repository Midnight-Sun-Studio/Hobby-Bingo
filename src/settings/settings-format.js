/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-format.js
 * Description: The versioned app settings record: reading it from text, writing it as text and changing it.
 *
 * This file is part of Hobby Bingo.
 */

import { DEFAULT_THEME, normaliseTheme } from './theme.js';

/**
 * The version of the settings record. Raise it, and convert older records when reading, whenever the shape changes.
 * @type {number}
 */
export const SETTINGS_FORMAT_VERSION = 1;

/**
 * The app settings as they are stored.
 * @typedef {object} Settings
 * @property {number} formatVersion - The SETTINGS_FORMAT_VERSION the record was written with.
 * @property {string} theme - One of THEME_CHOICES.
 */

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

	return { ...stored, formatVersion: SETTINGS_FORMAT_VERSION, theme: normaliseTheme(stored.theme ?? DEFAULT_THEME) };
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
 * Gives a copy of the settings with a new theme, leaving the original unchanged.
 * @param {Settings} settings - The current settings.
 * @param {string} theme - The chosen theme. An unknown theme becomes DEFAULT_THEME.
 * @returns {Settings} The new settings.
 */
export function withTheme(settings, theme) {
	return { ...settings, theme: normaliseTheme(theme) };
}
