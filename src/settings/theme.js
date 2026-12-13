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
