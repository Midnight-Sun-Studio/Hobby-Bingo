/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme.js
 * Description: The theme choices (follow the device, light or dark) and how each one is applied to the page.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The theme the app uses until the user picks one: follow the device's light or dark setting.
 * @type {string}
 */
export const DEFAULT_THEME = 'system';

/**
 * The themes the user can choose, in the order the picker shows them.
 * @type {readonly string[]}
 */
export const THEME_CHOICES = Object.freeze(['system', 'light', 'dark']);

/**
 * Gives the media query for one of the page's two theme-color tags, which colour the browser's bars. The browser uses
 * the first tag whose query matches.
 * @param {string} theme - The theme choice.
 * @param {string} scheme - The theme the tag's colour belongs to, 'light' or 'dark'.
 * @returns {string} The query: the device's setting, or always or never when the choice forces a theme.
 */
export function barColourMedia(theme, scheme) {
	const forced = themeAttributeFor(theme);

	if (forced === null) {
		return `(prefers-color-scheme: ${scheme})`;
	}

	return forced === scheme ? 'all' : 'not all';
}

/**
 * Turns any stored or submitted value into a valid theme choice, so bad data never breaks the page.
 * @param {*} value - The value to check, such as a stored setting.
 * @returns {string} The value if it is one of THEME_CHOICES, otherwise DEFAULT_THEME.
 */
export function normaliseTheme(value) {
	return THEME_CHOICES.includes(value) ? value : DEFAULT_THEME;
}

/**
 * Gives the value of the page's data-theme attribute for a theme choice.
 * @param {string} theme - A theme choice.
 * @returns {string|null} 'light' or 'dark' to force that theme, or null to remove the attribute and follow the device.
 */
export function themeAttributeFor(theme) {
	const choice = normaliseTheme(theme);

	return choice === DEFAULT_THEME ? null : choice;
}
