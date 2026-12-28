/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-file.js
 * Description: The settings file, which copies the app settings to another device: writing it and checking it on import.
 *
 * This file is part of Hobby Bingo.
 */

import { isPlainObject, isReadableVersion } from '../shared/record-checks.js';
import { isValidSetting, SETTING_NAMES, SETTINGS_FORMAT_VERSION } from './settings-format.js';

/**
 * The app name every settings file carries. It differs from the card backup's, so neither can be imported as the other.
 * @type {string}
 */
export const SETTINGS_FILE_APP = 'hobby-bingo-settings';

/**
 * The name an exported settings file is saved under.
 * @type {string}
 */
export const SETTINGS_FILE_NAME = 'hobby-bingo-settings.json';

/**
 * The error readSettingsFile throws when it cannot use a file. The reason tells the app which message to show.
 */
export class SettingsFileError extends Error {
	/**
	 * Creates the error.
	 * @param {'damaged'|'newer-version'|'not-settings'} reason - Why the file cannot be used: it is damaged, it was made
	 *     by a newer version of the app, or it is not a Hobby Bingo settings file.
	 */
	constructor(reason) {
		super(`The settings file cannot be used: ${reason}`);
		this.name = 'SettingsFileError';
		this.reason = reason;
	}
}

/**
 * Checks the settings inside a settings file, telling a newer version apart from a damaged file.
 * @param {*} settings - The settings from the file.
 * @throws {SettingsFileError} With reason newer-version if they were written by a newer version of the app, or damaged
 *     if any known setting is missing or is not one of its choices.
 */
function checkSettings(settings) {
	if (!isPlainObject(settings)) {
		throw new SettingsFileError('damaged');
	}

	const { formatVersion } = settings;

	if (Number.isInteger(formatVersion) && formatVersion > SETTINGS_FORMAT_VERSION) {
		throw new SettingsFileError('newer-version');
	}

	// A missing setting is refused rather than reset to its default, so a damaged file cannot quietly undo a choice.
	const isComplete = SETTING_NAMES.every((name) => isValidSetting(name, settings[name]));

	if (!isReadableVersion(formatVersion, SETTINGS_FORMAT_VERSION) || !isComplete) {
		throw new SettingsFileError('damaged');
	}
}

/**
 * Writes the app settings as the text of a settings file.
 * @param {import('./settings-format.js').Settings} settings - The settings to export.
 * @param {Date} exportedAt - When the file is being made.
 * @returns {string} The file's JSON text.
 */
export function createSettingsFile(settings, exportedAt) {
	// Indented, so the file is readable if someone opens it.
	return JSON.stringify({ app: SETTINGS_FILE_APP, exportedAt: exportedAt.toISOString(), settings }, null, '\t');
}

/**
 * Parses a settings file's JSON text.
 * @param {string} text - The text.
 * @returns {*} The parsed value.
 * @throws {SettingsFileError} With reason not-settings if the text is not JSON.
 */
function parseJson(text) {
	try {
		return JSON.parse(text);
	}
	catch {
		throw new SettingsFileError('not-settings');
	}
}

/**
 * Reads the settings from a settings file's text, checking all of them before any are used.
 * @param {string} text - The file's text.
 * @returns {import('./settings-format.js').Settings} The settings, ready to save.
 * @throws {SettingsFileError} If the text is not a Hobby Bingo settings file, was made by a newer version of the app,
 *     or holds a setting that is missing or not valid.
 */
export function readSettingsFile(text) {
	const file = parseJson(text);

	if (!isPlainObject(file) || file.app !== SETTINGS_FILE_APP) {
		throw new SettingsFileError('not-settings');
	}

	const settings = withLaterSettings(file.settings);

	checkSettings(settings);

	return { ...settings, formatVersion: SETTINGS_FORMAT_VERSION };
}

/**
 * Fills in the settings that did not exist yet when a settings file was made, so an older file can still be used.
 * @param {*} settings - The settings from the file, not yet checked.
 * @returns {*} The settings, with custom lists off in those from before version 3. Anything else is returned as it is.
 */
function withLaterSettings(settings) {
	const isBeforeCustomLists = isPlainObject(settings) && isReadableVersion(settings.formatVersion, 2);

	return isBeforeCustomLists ? { shouldUseCustomLists: false, ...settings } : settings;
}
