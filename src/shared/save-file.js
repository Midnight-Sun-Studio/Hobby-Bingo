/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        save-file.js
 * Description: Gives the user a file the app has made, through the browser's own download.
 *
 * This file is part of Hobby Bingo.
 */

// How long the file stays available. Safari asks the user before it starts to read the file, so it cannot be given up
// straight away.
const KEEP_FILE_MS = 60000;

/**
 * Downloads a file made on this device. Nothing is sent anywhere.
 * @param {Blob} blob - The file.
 * @param {string} fileName - The name to save it under.
 */
export function saveFile(blob, fileName) {
	const linkEl = document.createElement('a');
	const url = URL.createObjectURL(blob);

	linkEl.download = fileName;
	linkEl.href = url;
	linkEl.click();
	setTimeout(() => URL.revokeObjectURL(url), KEEP_FILE_MS);
}
