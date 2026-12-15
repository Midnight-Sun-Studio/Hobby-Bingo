/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        exif-photo.js
 * Description: Shared test helper that builds the Exif details a camera writes in a photo, and adds them to a JPEG.
 *
 * This file is part of Hobby Bingo.
 */

const DATE_TIME_DIGITIZED = 0x9004;
const DATE_TIME_ORIGINAL = 0x9003;
const EXIF_POINTER = 0x8769;
const ORIENTATION = 0x0112;

/**
 * Puts Exif details at the front of a JPEG, where cameras write them.
 * @param {Buffer} jpeg - A JPEG with no Exif details.
 * @param {Buffer} exif - The details, from buildExif.
 * @returns {Buffer} The JPEG with the details added.
 */
export function addExif(jpeg, exif) {
	const marker = Buffer.from([0xff, 0xe1, (exif.length + 2) >> 8, (exif.length + 2) & 0xff]);

	return Buffer.concat([jpeg.subarray(0, 2), marker, exif, jpeg.subarray(2)]);
}

/**
 * Builds the Exif details of a photo.
 * @param {object} details - What the camera recorded. Anything left out is not written.
 * @param {string} [details.digitized] - The DateTimeDigitized text, such as '2027:03:04 05:06:07'.
 * @param {boolean} [details.isLittleEndian] - The byte order. Phones use both.
 * @param {number} [details.orientation] - The Exif orientation, from 1 to 8.
 * @param {string} [details.original] - The DateTimeOriginal text.
 * @returns {Buffer} The details, starting with the Exif marker.
 */
export function buildExif({ digitized, isLittleEndian = false, orientation = 1, original }) {
	const dates = [[DATE_TIME_ORIGINAL, original], [DATE_TIME_DIGITIZED, digitized]].filter(([, text]) => text !== undefined);
	const exifOffset = 8 + 2 + (2 * 12) + 4;
	const textOffset = exifOffset + 2 + (dates.length * 12) + 4;
	const tiff = Buffer.alloc(textOffset + (dates.length * 20));
	const write16 = (value, offset) => (isLittleEndian ? tiff.writeUInt16LE(value, offset) : tiff.writeUInt16BE(value, offset));
	const write32 = (value, offset) => (isLittleEndian ? tiff.writeUInt32LE(value, offset) : tiff.writeUInt32BE(value, offset));

	tiff.write(isLittleEndian ? 'II' : 'MM', 0, 'latin1');
	write16(42, 2);
	write32(8, 4);
	write16(2, 8);
	write16(ORIENTATION, 10);
	write16(3, 12);
	write32(1, 14);
	write16(orientation, 18);
	write16(EXIF_POINTER, 22);
	write16(4, 24);
	write32(1, 26);
	write32(exifOffset, 30);
	write16(dates.length, exifOffset);
	dates.forEach(([tag, text], index) => {
		const entry = exifOffset + 2 + (index * 12);

		write16(tag, entry);
		write16(2, entry + 2);
		write32(20, entry + 4);
		write32(textOffset + (index * 20), entry + 8);
		tiff.write(text, textOffset + (index * 20), 19, 'latin1');
	});

	return Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
}
