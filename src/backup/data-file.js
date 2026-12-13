/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        data-file.js
 * Description: The Hobby Bingo data file: the one versioned format for backups, shared cards and, later, cloud sync.
 *
 * This file is part of Hobby Bingo.
 */

import { CARD_FORMAT_VERSION, isValidCard } from '../card/card-format.js';
import { PHOTO_FORMAT_VERSION } from '../photo/photo-format.js';
import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';

/**
 * The app name every data file carries, so a file from another app is recognised and refused.
 * @type {string}
 */
export const DATA_FILE_APP = 'hobby-bingo';

/**
 * The version of the data file's outer shape. The cards and photos inside carry their own format versions.
 * @type {number}
 */
export const DATA_FILE_FORMAT_VERSION = 1;

/**
 * A photo as it is written in a data file. It is the stored Photo record with the image as Base64 text,
 * because a data file is JSON text.
 * @typedef {object} FilePhoto
 * @property {number} formatVersion - The PHOTO_FORMAT_VERSION the photo was written with.
 * @property {string} id - The photo's unique ID, the same as on the device it came from.
 * @property {string} type - The image's MIME type, such as image/jpeg.
 * @property {string} data - The image bytes as Base64 text.
 */

/**
 * A Hobby Bingo data file.
 * @typedef {object} DataFile
 * @property {string} app - Always DATA_FILE_APP.
 * @property {number} formatVersion - The DATA_FILE_FORMAT_VERSION the file was written with.
 * @property {string} exportedAt - When the file was made, as an ISO 8601 time.
 * @property {import('../card/card-format.js').Card[]} cards - The cards, in the same format as on the device.
 * @property {FilePhoto[]} photos - The photos the cards use.
 */

/**
 * The error readDataFile throws when it cannot read a file. The reason tells the app which message to show.
 */
export class DataFileError extends Error {
	/**
	 * Creates the error.
	 * @param {'damaged'|'newer-version'|'not-hobby-bingo'} reason - Why the file cannot be read: it is damaged, it was
	 *     made by a newer version of the app, or it is not a Hobby Bingo file.
	 */
	constructor(reason) {
		super(`The file cannot be read: ${reason}`);
		this.name = 'DataFileError';
		this.reason = reason;
	}
}

/**
 * Checks one card from a data file.
 * @param {*} card - The card.
 * @throws {DataFileError} If the card is from a newer version of the app or is damaged.
 */
function checkCard(card) {
	checkVersion(card?.formatVersion, CARD_FORMAT_VERSION);

	if (!isValidCard(card)) {
		throw new DataFileError('damaged');
	}
}

/**
 * Checks one photo from a data file.
 * @param {*} photo - The photo.
 * @throws {DataFileError} If the photo is from a newer version of the app or is damaged.
 */
function checkPhoto(photo) {
	if (!isPlainObject(photo)) {
		throw new DataFileError('damaged');
	}

	checkVersion(photo.formatVersion, PHOTO_FORMAT_VERSION);

	const hasImage = typeof photo.type === 'string' && photo.type !== '' && typeof photo.data === 'string';

	if (!hasId(photo) || !hasImage) {
		throw new DataFileError('damaged');
	}
}

/**
 * Checks a format version from a data file, telling a newer version apart from a damaged one.
 * @param {*} version - The version in the file.
 * @param {number} currentVersion - The newest version this app writes.
 * @throws {DataFileError} With reason newer-version if the version is newer than currentVersion, or damaged if it is
 *     not a version number.
 */
function checkVersion(version, currentVersion) {
	if (isReadableVersion(version, currentVersion)) {
		return;
	}

	throw new DataFileError(Number.isInteger(version) && version > currentVersion ? 'newer-version' : 'damaged');
}

/**
 * Builds a data file holding cards and their photos.
 * @param {object} contents - What the file holds.
 * @param {import('../card/card-format.js').Card[]} contents.cards - The cards.
 * @param {Date} contents.exportedAt - When the file is being made.
 * @param {FilePhoto[]} contents.photos - The photos the cards use, with their images as Base64 text.
 * @returns {DataFile} The file, ready to write as JSON text.
 */
export function createDataFile({ cards, exportedAt, photos }) {
	return { app: DATA_FILE_APP, cards, exportedAt: exportedAt.toISOString(), formatVersion: DATA_FILE_FORMAT_VERSION, photos };
}

/**
 * Parses a data file's JSON text.
 * @param {string} text - The text.
 * @returns {*} The parsed value.
 * @throws {DataFileError} With reason not-hobby-bingo if the text is not JSON.
 */
function parseJson(text) {
	try {
		return JSON.parse(text);
	}
	catch {
		throw new DataFileError('not-hobby-bingo');
	}
}

/**
 * Reads the cards and photos from a data file's text, checking every record before any of it is used.
 * @param {string} text - The file's text.
 * @returns {{cards: import('../card/card-format.js').Card[], photos: FilePhoto[]}} The cards and photos.
 * @throws {DataFileError} If the text is not a Hobby Bingo data file, was made by a newer version of the app, or
 *     holds a record that is damaged.
 */
export function readDataFile(text) {
	const file = parseJson(text);

	if (!isPlainObject(file) || file.app !== DATA_FILE_APP) {
		throw new DataFileError('not-hobby-bingo');
	}

	checkVersion(file.formatVersion, DATA_FILE_FORMAT_VERSION);

	if (!Array.isArray(file.cards) || !Array.isArray(file.photos)) {
		throw new DataFileError('damaged');
	}

	file.cards.forEach(checkCard);
	file.photos.forEach(checkPhoto);

	return { cards: file.cards, photos: file.photos };
}
