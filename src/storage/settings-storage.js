/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-storage.js
 * Description: Loads and saves the app settings in the browser's local storage on this device.
 *
 * This file is part of Hobby Bingo.
 */

import { parseSettings, serialiseSettings } from '../settings/settings-format.js';

/**
 * The local storage key the settings record is saved under.
 * @type {string}
 */
export const SETTINGS_STORAGE_KEY = 'hobby-bingo-settings';

/**
 * Loads the app settings. Settings are small and needed before the first paint, so they use synchronous
 * local storage rather than IndexedDB.
 * @param {Storage} [storage] - Where to read from. Defaults to the browser's localStorage.
 * @returns {import('../settings/settings-format.js').Settings} The saved settings, or the defaults when nothing
 *     is saved or the browser blocks storage.
 */
export function loadSettings(storage) {
	try {
		return parseSettings((storage ?? globalThis.localStorage).getItem(SETTINGS_STORAGE_KEY));
	}
	catch {
		// Browsers throw when site data is blocked. The app still works with the defaults.
		return parseSettings(null);
	}
}

/**
 * Saves the whole app settings record, replacing the previous one in a single write.
 * @param {import('../settings/settings-format.js').Settings} settings - The settings to save.
 * @param {Storage} [storage] - Where to write. Defaults to the browser's localStorage.
 * @returns {boolean} True when saved, false when the browser blocked storage or it was full.
 */
export function saveSettings(settings, storage) {
	try {
		(storage ?? globalThis.localStorage).setItem(SETTINGS_STORAGE_KEY, serialiseSettings(settings));

		return true;
	}
	catch {
		return false;
	}
}
