/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        image-file-name.js
 * Description: Makes the file name a downloaded card image gets, safe to save on every kind of device.
 *
 * This file is part of Hobby Bingo.
 */

// Windows does not allow the first group in file names, and macOS and Android do not allow some of them. The second group
// is characters that cannot be seen, such as line breaks and marks that reverse the order text is shown in.
const UNSAFE_CHARACTERS = /[\\/:*?"<>|]|[\p{Cc}\p{Cf}]/gu;

/**
 * Makes the file name for a card image.
 * @param {string} title - The card's title with its year, which is never empty once made safe, because the year stays.
 * @returns {string} The title without the characters a device may refuse, ending in .png.
 */
export function imageFileName(title) {
	const safeTitle = title
		.replace(UNSAFE_CHARACTERS, '')
		.replace(/\s+/g, ' ')
		// A dot at the start hides a file on macOS and Linux, and Windows does not allow one at the end.
		.replace(/^[. ]+|[. ]+$/g, '');

	return `${safeTitle}.png`;
}
