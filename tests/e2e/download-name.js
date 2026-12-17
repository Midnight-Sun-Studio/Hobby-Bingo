/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        download-name.js
 * Description: Reads the name of a file the app downloads, the same way in every browser engine.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Reads the name a file downloads with.
 * @param {import('@playwright/test').Download} file - The download.
 * @returns {string} The name, with spaces for any underscores.
 */
export function downloadName(file) {
	// WebKit on Linux swaps the spaces in download names for underscores. Safari and the other engines keep them.
	return file.suggestedFilename().replaceAll('_', ' ');
}
