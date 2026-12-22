/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        persistent-storage.js
 * Description: Asks the browser to keep the app's data on this device rather than delete it to free up space (FR-50).
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Asks the browser to keep this site's cards, photos and settings until the user deletes them. Chrome and Edge decide
 * for themselves, Firefox asks the user, and Safari is more likely to agree once the app is on the Home Screen. Ask
 * only when the user has just saved something, since Firefox shows its question at once.
 * @param {StorageManager} [storageManager] - The browser's storage manager. Defaults to navigator.storage.
 * @returns {Promise<boolean>} True when the browser agreed. It never rejects, because the app works the same either way.
 */
export async function askToKeepData(storageManager = globalThis.navigator?.storage) {
	if (typeof storageManager?.persist !== 'function') {
		return false;
	}

	try {
		return await storageManager.persist();
	}
	catch {
		return false;
	}
}
