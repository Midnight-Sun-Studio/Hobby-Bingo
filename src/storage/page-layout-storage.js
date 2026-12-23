/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        page-layout-storage.js
 * Description: Remembers which sections are open and whether Edit Mode is on, in the browser's local storage on this device.
 *
 * This file is part of Hobby Bingo.
 */

import { parsePageLayout, serialisePageLayout } from '../page-layout/page-layout-format.js';

/**
 * The local storage key the page layout record is saved under. It is apart from the settings, so it is never exported.
 * @type {string}
 */
export const PAGE_LAYOUT_STORAGE_KEY = 'hobby-bingo-page-layout';

/**
 * Loads how the user left the page. It is small and needed before the first paint, so it uses synchronous local storage
 * rather than IndexedDB.
 * @param {Storage} [storage] - Where to read from. Defaults to the browser's localStorage.
 * @returns {import('../page-layout/page-layout-format.js').PageLayout} The page layout, or the first-time one when nothing
 *     is saved or the browser blocks storage.
 */
export function loadPageLayout(storage) {
	try {
		return parsePageLayout((storage ?? globalThis.localStorage).getItem(PAGE_LAYOUT_STORAGE_KEY));
	}
	catch {
		// Browsers throw when site data is blocked. The app still works with the first-time page layout.
		return parsePageLayout(null);
	}
}

/**
 * Saves the whole page layout record, replacing the previous one in a single write.
 * @param {import('../page-layout/page-layout-format.js').PageLayout} layout - The page layout to save.
 * @param {Storage} [storage] - Where to write. Defaults to the browser's localStorage.
 * @returns {boolean} True when saved, false when the browser blocked storage or it was full.
 */
export function savePageLayout(layout, storage) {
	try {
		(storage ?? globalThis.localStorage).setItem(PAGE_LAYOUT_STORAGE_KEY, serialisePageLayout(layout));

		return true;
	}
	catch {
		return false;
	}
}
