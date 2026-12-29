/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        data-file.js
 * Description: The Hobby Bingo data file: the one versioned format for backups, shared cards and, later, cloud sync.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle, NAME_MAX_LENGTH, TITLE_MAX_LENGTH } from '../card/card-details.js';
import { CARD_FORMAT_VERSION, isValidCard, latestCard, listPhotoIds } from '../card/card-format.js';
import { isGridSquareCount } from '../card/grid-size.js';
import { PHOTO_FORMAT_VERSION, PHOTO_TYPES } from '../photo/photo-format.js';
import { base64ToBytes, bytesToBase64 } from '../shared/base64.js';
import { safeFileName } from '../shared/file-name.js';
import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';
import { hasReadableLook } from '../watermark/watermark-look.js';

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
	 * @param {'damaged'|'newer-version'|'no-card'|'not-hobby-bingo'} reason - Why the file cannot be used: it is
	 *     damaged, it was made by a newer version of the app, it holds no card, or it is not a Hobby Bingo file.
	 */
	constructor(reason) {
		super(`The file cannot be read: ${reason}`);
		this.name = 'DataFileError';
		this.reason = reason;
	}
}

/**
 * Gives the name a card file is saved under: the card's title with its year.
 * @param {import('../card/card-format.js').Card} card - The card in the file.
 * @returns {string} The file name, ending in .json.
 */
export function cardFileName(card) {
	return safeFileName(formatCardTitle(card), 'json');
}

/**
 * Picks the card to import from a data file's contents, with the photos it uses as images ready to save. Export card
 * puts one card in a file, so when a file holds more than one, only the one changed most recently is imported.
 * @param {{cards: import('../card/card-format.js').Card[], photos: FilePhoto[]}} contents - What readDataFile gave.
 * @returns {{card: import('../card/card-format.js').Card, photos: import('../photo/photo-format.js').Photo[]}} The
 *     card and its photos.
 * @throws {DataFileError} With reason no-card if the file holds no card, or damaged if a photo's image is not Base64.
 */
export function cardToImport({ cards, photos }) {
	const card = latestCard(cards);

	if (!card) {
		throw new DataFileError('no-card');
	}

	const photoIds = new Set(listPhotoIds(card));

	return { card, photos: photos.filter(({ id }) => photoIds.has(id)).map(fromFilePhoto) };
}

/**
 * Checks one card from a data file.
 * @param {*} card - The card.
 * @throws {DataFileError} If the card is from a newer version of the app or is damaged.
 */
function checkCard(card) {
	checkVersion(card?.formatVersion, CARD_FORMAT_VERSION);

	if (!isValidCard(card) || !hasCardDetails(card) || !card.squares.every(hasSquareDetails)) {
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

	const hasImage = PHOTO_TYPES.includes(photo.type) && typeof photo.data === 'string';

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
 * Writes a card and its photos as the text of a data file, to back the card up or share it.
 * @param {object} contents - What the file holds.
 * @param {import('../card/card-format.js').Card} contents.card - The card.
 * @param {Date} contents.exportedAt - When the file is being made.
 * @param {import('../photo/photo-format.js').Photo[]} contents.photos - The card's photos. Any it does not use are
 *     left out.
 * @returns {Promise<string>} The file's JSON text.
 * @throws {TypeError} If a photo the card uses is missing, because the file could not be imported without it.
 */
export async function createCardFileText({ card, exportedAt, photos }) {
	const photoIds = new Set(listPhotoIds(card));
	const usedPhotos = photos.filter(({ id }) => photoIds.has(id));

	if (!hasEveryPhoto(card, usedPhotos)) {
		throw new TypeError('A photo the card uses is missing, so the card file was not made.');
	}

	const filePhotos = await Promise.all(usedPhotos.map(toFilePhoto));

	// Not indented, unlike the settings file, because the photos make it too long to read anyway.
	return JSON.stringify(createDataFile({ cards: [card], exportedAt, photos: filePhotos }));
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
 * Turns a photo from a data file back into a Photo record.
 * @param {FilePhoto} filePhoto - The photo as it is in the file.
 * @returns {import('../photo/photo-format.js').Photo} The photo with its image as a Blob.
 * @throws {DataFileError} With reason damaged if the image is not Base64.
 */
function fromFilePhoto({ data, type, ...fields }) {
	try {
		return { ...fields, blob: new Blob([base64ToBytes(data)], { type }) };
	}
	catch {
		throw new DataFileError('damaged');
	}
}

/**
 * Tells whether a card holds the details the app needs to show it: a title and year, and a square for every place on a
 * grid of one of the sizes a card can have. Its name and its watermark's size and transparency can be left out.
 * @param {import('../card/card-format.js').Card} card - A card that isValidCard accepts.
 * @returns {boolean} True when the card can be shown.
 */
function hasCardDetails(card) {
	const hasTitle = typeof card.title === 'string' && card.title.length <= TITLE_MAX_LENGTH;
	const hasName = card.name === undefined || (typeof card.name === 'string' && card.name.length <= NAME_MAX_LENGTH);

	return hasTitle && hasName && Number.isInteger(card.year) && isGridSquareCount(card.squares.length) &&
		isOptionalText(card.watermarkPhotoId) && hasReadableLook(card);
}

/**
 * Tells whether every photo a card uses is among some photos.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {{id: string}[]} photos - The photos, in a data file or loaded from the device.
 * @returns {boolean} True when none of the card's photos is missing.
 */
function hasEveryPhoto(card, photos) {
	const photoIds = new Set(photos.map(({ id }) => id));

	return listPhotoIds(card).every((photoId) => photoIds.has(photoId));
}

/**
 * Tells whether a square holds the details the app needs to show it: its goal, and the ID of its photo if it has one.
 * @param {import('../card/card-format.js').Square} square - A square that isValidCard accepts.
 * @returns {boolean} True when the square can be shown.
 */
function hasSquareDetails(square) {
	return typeof square.goal === 'string' && isOptionalText(square.photoId);
}

/**
 * Tells whether a value is text, null or left out, as an optional ID is.
 * @param {*} value - The value.
 * @returns {boolean} True for text, null and undefined.
 */
function isOptionalText(value) {
	return value === undefined || value === null || typeof value === 'string';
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

	if (!file.cards.every((card) => hasEveryPhoto(card, file.photos))) {
		throw new DataFileError('damaged');
	}

	return { cards: file.cards, photos: file.photos };
}

/**
 * Turns a photo into the form it is written in a data file.
 * @param {import('../photo/photo-format.js').Photo} photo - The photo.
 * @returns {Promise<FilePhoto>} The photo with its image as Base64 text.
 */
async function toFilePhoto({ blob, ...fields }) {
	return { ...fields, data: bytesToBase64(new Uint8Array(await blob.arrayBuffer())), type: blob.type };
}
