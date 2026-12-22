/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        prompt-storage.js
 * Description: Remembers which of the app's suggestions the user has hidden on this device, in the browser's local storage.
 *
 * This file is part of Hobby Bingo.
 */

// The version of the hidden prompts record, saved with it so a later version of the app can read older records.
const PROMPT_FORMAT_VERSION = 1;

/**
 * The local storage key the hidden prompts record is saved under.
 * @type {string}
 */
export const PROMPT_STORAGE_KEY = 'hobby-bingo-hidden-prompts';

/**
 * Tells whether the user has hidden a suggestion on this device.
 * @param {string} promptName - The suggestion's name, such as 'home-screen'.
 * @param {Storage} [storage] - Where to read from. Defaults to the browser's localStorage.
 * @returns {boolean} True when it was hidden. False when it was not, or the record cannot be read.
 */
export function hasHiddenPrompt(promptName, storage) {
	return loadHiddenPrompts(storage).includes(promptName);
}

/**
 * Remembers that the user has hidden a suggestion, keeping the others they have hidden.
 * @param {string} promptName - The suggestion's name, such as 'home-screen'.
 * @param {Storage} [storage] - Where to write. Defaults to the browser's localStorage.
 * @returns {boolean} True when saved, false when the browser blocked storage or it was full.
 */
export function hidePrompt(promptName, storage) {
	const hidden = [...new Set([...loadHiddenPrompts(storage), promptName])];

	try {
		(storage ?? globalThis.localStorage).setItem(PROMPT_STORAGE_KEY, JSON.stringify({ formatVersion: PROMPT_FORMAT_VERSION, hidden }));

		return true;
	}
	catch {
		return false;
	}
}

/**
 * Reads the names of the hidden suggestions.
 * @param {Storage} [storage] - Where to read from. Defaults to the browser's localStorage.
 * @returns {string[]} The names, or none when nothing is saved, the record is damaged or the browser blocks storage.
 */
function loadHiddenPrompts(storage) {
	try {
		const hidden = JSON.parse((storage ?? globalThis.localStorage).getItem(PROMPT_STORAGE_KEY))?.hidden;

		return Array.isArray(hidden) ? hidden : [];
	}
	catch {
		// A damaged record or blocked storage only means the suggestion may show again, which does no harm.
		return [];
	}
}
