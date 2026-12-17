/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-format.js
 * Description: The versioned photo record, which keeps each image apart from the card that uses it.
 *
 * This file is part of Hobby Bingo.
 */

import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';

/**
 * The version of the photo record. Raise it, and convert older photos when reading, whenever the shape changes.
 * @type {number}
 */
export const PHOTO_FORMAT_VERSION = 1;

/**
 * The image types a photo or watermark can be kept as. Every supported browser can show them, and the app makes no
 * others: photos are saved as JPEG, and watermarks as JPEG, WebP or PNG.
 * @type {readonly string[]}
 */
export const PHOTO_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

/**
 * A photo or watermark image as it is stored on the device. Cards refer to it by ID, so a card can be loaded and
 * saved without reading every image.
 * @typedef {object} Photo
 * @property {number} formatVersion - The PHOTO_FORMAT_VERSION the photo was written with.
 * @property {string} id - The photo's unique ID.
 * @property {Blob} blob - The image itself, with its MIME type.
 */

/**
 * Creates a photo record with a unique ID for an image.
 * @param {Blob} blob - The image, already cropped and shrunk.
 * @param {function(): string} [createId] - Makes the unique ID. Defaults to crypto.randomUUID.
 * @returns {Photo} The new photo record, not yet saved.
 */
export function createPhoto(blob, createId = () => crypto.randomUUID()) {
	return { blob, formatVersion: PHOTO_FORMAT_VERSION, id: createId() };
}

/**
 * Tells whether a value is a photo record this version of the app can read.
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value has a readable format version, an ID and an image.
 */
export function isValidPhoto(value) {
	return isPlainObject(value) && isReadableVersion(value.formatVersion, PHOTO_FORMAT_VERSION) && hasId(value) &&
		value.blob instanceof Blob;
}
