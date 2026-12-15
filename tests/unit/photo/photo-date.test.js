/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-date.test.js
 * Description: Unit tests for finding the day a photo was taken and choosing a square's completion date.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { completionDateOf, readPhotoDate } from '../../../src/photo/photo-date.js';
import { buildExif } from '../../exif-photo.js';

const TAKEN = '2027:03:04 05:06:07';

describe('readPhotoDate', () => {
	for (const isLittleEndian of [false, true]) {
		test(`readPhotoDate reads the day a photo was taken, ${isLittleEndian ? 'little' : 'big'}-endian`, () => {
			assert.equal(readPhotoDate(toArrayBuffer(buildExif({ isLittleEndian, original: TAKEN }))), '2027-03-04');
		});
	}

	test('readPhotoDate finds the details wherever they are in the file, as in a HEIC photo', () => {
		const file = Buffer.concat([Buffer.alloc(5000, 0x45), buildExif({ original: TAKEN }), Buffer.alloc(100)]);

		assert.equal(readPhotoDate(toArrayBuffer(file)), '2027-03-04');
	});

	test('readPhotoDate uses the day the photo was digitised when there is no other', () => {
		assert.equal(readPhotoDate(toArrayBuffer(buildExif({ digitized: TAKEN }))), '2027-03-04');
	});

	test('readPhotoDate prefers the day the photo was taken to the day it was digitised', () => {
		assert.equal(readPhotoDate(toArrayBuffer(buildExif({ digitized: '2027:05:06 00:00:00', original: TAKEN }))), '2027-03-04');
	});

	test('readPhotoDate skips a blank taken date and uses the digitised one', () => {
		assert.equal(readPhotoDate(toArrayBuffer(buildExif({ digitized: TAKEN, original: '0000:00:00 00:00:00' }))), '2027-03-04');
	});

	test('readPhotoDate skips text that only looks like the start of the details', () => {
		const file = Buffer.concat([Buffer.from('Exif\0\0not a camera', 'latin1'), buildExif({ original: TAKEN })]);

		assert.equal(readPhotoDate(toArrayBuffer(file)), '2027-03-04');
	});

	test('readPhotoDate gives null for details with no date', () => {
		assert.equal(readPhotoDate(toArrayBuffer(buildExif({}))), null);
	});

	test('readPhotoDate gives null for a file with no details', () => {
		assert.equal(readPhotoDate(toArrayBuffer(Buffer.from('EEEE just some text'))), null);
	});

	test('readPhotoDate gives null when there are no camera details to point to', () => {
		const exif = buildExif({ original: TAKEN });
		// Renames the entry that points to the camera details.
		exif.writeUInt16BE(0x1234, 6 + 22);

		assert.equal(readPhotoDate(toArrayBuffer(exif)), null);
	});

	test('readPhotoDate gives null when the file is cut off part way through', () => {
		const exif = buildExif({ original: TAKEN });

		for (let length = 0; length < exif.length - 1; length += 1) {
			assert.ok([null, '2027-03-04'].includes(readPhotoDate(toArrayBuffer(exif.subarray(0, length)))), `cut to ${length} bytes`);
		}
	});
});

describe('completionDateOf', () => {
	test('completionDateOf uses the photo\'s own date', () => {
		assert.equal(completionDateOf('2027-03-04', '2027-06-01'), '2027-03-04');
	});

	test('completionDateOf uses the photo\'s own date when it was taken today', () => {
		assert.equal(completionDateOf('2027-06-01', '2027-06-01'), '2027-06-01');
	});

	test('completionDateOf uses today when the photo has no date', () => {
		assert.equal(completionDateOf(null, '2027-06-01'), '2027-06-01');
	});

	test('completionDateOf uses today when the photo claims to be from the future', () => {
		assert.equal(completionDateOf('2031-01-01', '2027-06-01'), '2027-06-01');
	});
});

/**
 * Copies a Node buffer to an ArrayBuffer of its own, which is what a browser gives for a file.
 * @param {Buffer} buffer - The bytes.
 * @returns {ArrayBuffer} The same bytes.
 */
function toArrayBuffer(buffer) {
	return new Uint8Array(buffer).buffer;
}
