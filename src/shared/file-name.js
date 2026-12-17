/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-name.js
 * Description: Makes the names of the files the app saves, such as card images and card files, safe on every device.
 *
 * This file is part of Hobby Bingo.
 */

// Windows does not allow the first group in file names, and macOS and Android do not allow some of them. The second group
// is characters that cannot be seen, such as line breaks and marks that reverse the order text is shown in.
const UNSAFE_CHARACTERS = /[\\/:*?"<>|]|[\p{Cc}\p{Cf}]/gu;

/**
 * Makes a file name from a card's title.
 * @param {string} title - The card's title with its year, which is never empty once made safe, because the year stays.
 * @param {string} extension - The file's extension, without its dot, such as png.
 * @returns {string} The title without the characters a device may refuse, ending in the extension.
 */
export function safeFileName(title, extension) {
	const safeTitle = title
		.replace(UNSAFE_CHARACTERS, '')
		.replace(/\s+/g, ' ')
		// A dot at the start hides a file on macOS and Linux, and Windows does not allow one at the end.
		.replace(/^[. ]+|[. ]+$/g, '');

	return `${safeTitle}.${extension}`;
}
