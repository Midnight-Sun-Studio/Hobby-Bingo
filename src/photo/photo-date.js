/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-date.js
 * Description: Finds the day a photo was taken from the details the camera wrote in its file, and chooses the completion date.
 *
 * This file is part of Hobby Bingo.
 */

import { isCalendarDate } from '../shared/calendar-date.js';

const BIG_ENDIAN_MARK = 0x4d4d;
const DATE_TIME_DIGITIZED = 0x9004;
const DATE_TIME_ORIGINAL = 0x9003;
// 'Exif' and two zero bytes, which come straight before the camera's details in both JPEG and HEIC files.
const EXIF_MARK = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const EXIF_POINTER = 0x8769;
const LITTLE_ENDIAN_MARK = 0x4949;

/**
 * Chooses the completion date for a square completed with a photo (FR-32).
 * @param {string|null} photoDate - The day the photo was taken, from readPhotoDate.
 * @param {string} today - Today's date as YYYY-MM-DD.
 * @returns {string} The photo's own date, or today when it has none. A photo dated after today also gets today,
 *     because only a camera with its clock set wrong can have taken it.
 */
export function completionDateOf(photoDate, today) {
	// YYYY-MM-DD dates sort as text in date order.
	return photoDate !== null && photoDate <= today ? photoDate : today;
}

/**
 * Finds the next place in a file that holds the Exif mark.
 * @param {Uint8Array} bytes - The file.
 * @param {number} start - Where to start looking.
 * @returns {number} The position of the mark, or -1 when there is none.
 */
function findExifMark(bytes, start) {
	let position = bytes.indexOf(EXIF_MARK[0], start);

	while (position !== -1 && !EXIF_MARK.every((byte, index) => bytes[position + index] === byte)) {
		position = bytes.indexOf(EXIF_MARK[0], position + 1);
	}

	return position;
}

/**
 * Reads the day from one date entry.
 * @param {DataView} details - The camera's details.
 * @param {Map<number, number>} entries - The entries, from readEntries.
 * @param {number} tag - The entry's number.
 * @returns {string|null} The day as YYYY-MM-DD, or null when the entry is missing or blank.
 * @throws {RangeError} If the file is cut off before the date.
 */
function readDateEntry(details, entries, tag) {
	if (!entries.has(tag)) {
		return null;
	}

	// The text is written as YYYY:MM:DD HH:MM:SS, in the time zone of the place the photo was taken.
	const characters = Array.from({ length: 10 }, (unused, index) => String.fromCharCode(details.getUint8(entries.get(tag) + index)));
	const date = characters.join('').replaceAll(':', '-');

	return isCalendarDate(date) ? date : null;
}

/**
 * Reads one list of entries in the camera's details.
 * @param {DataView} details - The camera's details.
 * @param {number} offset - Where the list starts.
 * @param {boolean} isLittleEndian - The byte order.
 * @returns {Map<number, number>} Each entry's value, or the place its value is kept, by entry number.
 * @throws {RangeError} If the file is cut off before the end of the list.
 */
function readEntries(details, offset, isLittleEndian) {
	const count = details.getUint16(offset, isLittleEndian);

	return new Map(Array.from({ length: count }, (unused, index) => {
		const entry = offset + 2 + (index * 12);

		return [details.getUint16(entry, isLittleEndian), details.getUint32(entry + 8, isLittleEndian)];
	}));
}

/**
 * Reads the day a photo was taken from one set of camera details.
 * @param {DataView} details - The camera's details, which are laid out as a small TIFF file.
 * @returns {string|null} The day as YYYY-MM-DD, or null when there is none that can be read.
 */
function readExifDate(details) {
	try {
		const byteOrder = details.getUint16(0);

		if (byteOrder !== BIG_ENDIAN_MARK && byteOrder !== LITTLE_ENDIAN_MARK) {
			return null;
		}

		const isLittleEndian = byteOrder === LITTLE_ENDIAN_MARK;
		const cameraOffset = readEntries(details, details.getUint32(4, isLittleEndian), isLittleEndian).get(EXIF_POINTER);

		if (cameraOffset === undefined) {
			return null;
		}

		const entries = readEntries(details, cameraOffset, isLittleEndian);

		return readDateEntry(details, entries, DATE_TIME_ORIGINAL) ?? readDateEntry(details, entries, DATE_TIME_DIGITIZED);
	}
	catch {
		// DataView throws when a damaged file points past its own end. The photo may still open, just without a date.
		return null;
	}
}

/**
 * Finds the day a photo was taken. It looks through the whole file for the camera's details rather than following
 * each format's own layout, so the same code reads JPEG and HEIC photos.
 * @param {ArrayBuffer} file - The photo's file.
 * @returns {string|null} The day as YYYY-MM-DD, as the camera's clock showed it, or null when the file has none.
 */
export function readPhotoDate(file) {
	const bytes = new Uint8Array(file);
	let position = findExifMark(bytes, 0);

	while (position !== -1) {
		const date = readExifDate(new DataView(file, position + EXIF_MARK.length));

		if (date !== null) {
			return date;
		}

		position = findExifMark(bytes, position + 1);
	}

	return null;
}
