/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-format.test.js
 * Description: Unit tests for the versioned photo record, which keeps each image apart from the card data.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createPhoto, isValidPhoto, PHOTO_FORMAT_VERSION, PHOTO_TYPES } from '../../../src/photo/photo-format.js';

describe('photo format version', () => {
	test('the photo format starts at version 1', () => {
		assert.equal(PHOTO_FORMAT_VERSION, 1);
	});
});

describe('photo types', () => {
	test('photos can be JPEG, PNG or WebP images, which every supported browser can show', () => {
		assert.deepEqual(PHOTO_TYPES, ['image/jpeg', 'image/png', 'image/webp']);
	});
});

describe('createPhoto', () => {
	test('createPhoto gives the photo the current format version', () => {
		assert.equal(createPhoto(jpegBlob(), () => 'photo-1').formatVersion, PHOTO_FORMAT_VERSION);
	});

	test('createPhoto gives the photo its own ID', () => {
		assert.equal(createPhoto(jpegBlob(), () => 'photo-1').id, 'photo-1');
	});

	test('createPhoto keeps the image', () => {
		const blob = jpegBlob();

		assert.equal(createPhoto(blob, () => 'photo-1').blob, blob);
	});

	test('createPhoto uses a random UUID when no ID maker is given', () => {
		assert.match(createPhoto(jpegBlob()).id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	});
});

describe('isValidPhoto', () => {
	test('isValidPhoto accepts a newly created photo', () => {
		assert.equal(isValidPhoto(createPhoto(jpegBlob(), () => 'photo-1')), true);
	});

	for (const value of [null, undefined, 'photo', []]) {
		test(`isValidPhoto rejects ${JSON.stringify(value) ?? 'undefined'}, which is not an object`, () => {
			assert.equal(isValidPhoto(value), false);
		});
	}

	test('isValidPhoto rejects a photo from a newer version of the app', () => {
		assert.equal(isValidPhoto({ ...createPhoto(jpegBlob(), () => 'photo-1'), formatVersion: PHOTO_FORMAT_VERSION + 1 }), false);
	});

	test('isValidPhoto rejects a photo without a format version', () => {
		assert.equal(isValidPhoto({ ...createPhoto(jpegBlob(), () => 'photo-1'), formatVersion: undefined }), false);
	});

	test('isValidPhoto rejects a photo without an ID', () => {
		assert.equal(isValidPhoto({ ...createPhoto(jpegBlob(), () => 'photo-1'), id: '' }), false);
	});

	test('isValidPhoto rejects a photo with no image', () => {
		assert.equal(isValidPhoto({ ...createPhoto(jpegBlob(), () => 'photo-1'), blob: 'not an image' }), false);
	});
});

/**
 * Builds a small stand-in for a photo file.
 * @returns {Blob} A blob typed as a JPEG image.
 */
function jpegBlob() {
	return new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
}
