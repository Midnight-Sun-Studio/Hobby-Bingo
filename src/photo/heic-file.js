/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        heic-file.js
 * Description: Tells a HEIC photo, as iPhones take, from other files by how the file starts.
 *
 * This file is part of Hobby Bingo.
 */

// The marks of still and burst HEIC photos, and the general ones some phones write instead.
const HEIC_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'];
// A HEIC file starts with the size of its first part, then 'ftyp', then its mark, at four bytes each.
const START_LENGTH = 12;

/**
 * Tells whether a file is a HEIC photo. It reads the file itself, because some browsers do not know the type of a HEIC
 * file, and its name can be wrong.
 * @param {ArrayBuffer} file - The file.
 * @returns {boolean} True when the file starts as a HEIC photo does. It may still be damaged.
 */
export function isHeicFile(file) {
	const start = String.fromCharCode(...new Uint8Array(file, 0, Math.min(START_LENGTH, file.byteLength)));

	return start.slice(4, 8) === 'ftyp' && HEIC_BRANDS.includes(start.slice(8));
}
