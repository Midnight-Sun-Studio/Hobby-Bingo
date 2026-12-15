/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-format.js
 * Description: The versioned card record: creating a card with unique IDs, checking a stored card and stamping changed squares.
 *
 * This file is part of Hobby Bingo.
 */

import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';

/**
 * The version of the card record. Raise it, and convert older cards when reading, whenever the shape changes.
 * @type {number}
 */
export const CARD_FORMAT_VERSION = 1;

/**
 * One square of a card. Later features add their own fields, such as the completion date; fields this version
 * does not know are kept when the card is saved again.
 * @typedef {object} Square
 * @property {string} id - The square's unique ID, which stays the same for the life of the card.
 * @property {string} goal - The hobby goal shown in the square.
 * @property {string|null} photoId - The ID of the square's photo record, or null when it has none.
 * @property {string|null} updatedAt - When the square last changed, as an ISO 8601 time, set as the card is saved.
 *     Cloud sync (v3) compares these times to find the squares changed on each device.
 */

/**
 * A bingo card as it is stored and as it appears in a data file. Photos are stored apart and referred to by ID.
 * @typedef {object} Card
 * @property {number} formatVersion - The CARD_FORMAT_VERSION the card was written with.
 * @property {string} id - The card's unique ID.
 * @property {Square[]} squares - The squares, in reading order: left to right, then top to bottom.
 * @property {string} [name] - The card's name or nickname.
 * @property {string} [title] - The card's title.
 * @property {number} [year] - The calendar year the card is for.
 * @property {string|null} [watermarkPhotoId] - The ID of the watermark image's photo record, if there is one.
 */

/**
 * Creates a new card, giving the card and each of its squares a unique ID.
 * @param {object} details - What the card holds.
 * @param {string[]} details.goals - The goal for each square, in reading order.
 * @param {function(): string} [createId] - Makes each unique ID. Defaults to crypto.randomUUID.
 * @returns {Card} The new card, not yet saved. Every other field of details is kept on the card.
 */
export function createCard({ goals, ...fields }, createId = () => crypto.randomUUID()) {
	const id = createId();
	const squares = goals.map((goal) => ({ goal, id: createId(), photoId: null, updatedAt: null }));

	return { ...fields, formatVersion: CARD_FORMAT_VERSION, id, squares };
}

/**
 * Tells whether two copies of a square hold the same details, ignoring when each was last changed.
 * @param {Square} square - One copy.
 * @param {Square} otherSquare - The other copy.
 * @returns {boolean} True when every field other than updatedAt matches, in any order.
 */
function isSameSquare(square, otherSquare) {
	return squareContentText(square) === squareContentText(otherSquare);
}

/**
 * Tells whether a value is a card this version of the app can read, from storage or from a data file.
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value has a readable format version, an ID and a list of squares with unique IDs.
 */
export function isValidCard(value) {
	if (!isPlainObject(value) || !isReadableVersion(value.formatVersion, CARD_FORMAT_VERSION) || !hasId(value)) {
		return false;
	}

	if (!Array.isArray(value.squares) || !value.squares.every((square) => isPlainObject(square) && hasId(square))) {
		return false;
	}

	return new Set(value.squares.map((square) => square.id)).size === value.squares.length;
}

/**
 * Lists the photo records a card uses, for its squares and its watermark.
 * @param {Card|null} card - The card, or null when there is none.
 * @returns {string[]} Each photo ID once, in the order first used.
 */
export function listPhotoIds(card) {
	if (!card) {
		return [];
	}

	const ids = [...card.squares.map((square) => square.photoId), card.watermarkPhotoId];

	return [...new Set(ids.filter(Boolean))];
}

/**
 * Writes a square's details as text in a fixed field order, leaving out its change time, so copies can be compared.
 * @param {Square} square - The square.
 * @returns {string} JSON text of the square's other fields, sorted by name.
 */
function squareContentText(square) {
	const entries = Object.entries(square).filter(([field]) => field !== 'updatedAt');

	return JSON.stringify(entries.sort(([first], [second]) => first.localeCompare(second)));
}

/**
 * Gives a copy of a card in which every square that is new or changed since the saved copy records the save time.
 * @param {Card} card - The card about to be saved.
 * @param {Card|null} savedCard - The copy already in storage, or null when the card has not been saved before.
 * @param {Date} now - The time of the save.
 * @returns {Card} The card to save. The card passed in is left unchanged.
 */
export function stampChangedSquares(card, savedCard, now) {
	const savedSquares = new Map((savedCard?.squares ?? []).map((square) => [square.id, square]));
	const savedAt = now.toISOString();
	const squares = card.squares.map((square) => {
		const savedSquare = savedSquares.get(square.id);

		return savedSquare && isSameSquare(square, savedSquare) ? { ...square } : { ...square, updatedAt: savedAt };
	});

	return { ...card, squares };
}

/**
 * Gives a copy of a card with a different watermark (FR-24). Its squares and other details stay as they are.
 * @param {Card} card - The card.
 * @param {string|null} photoId - The ID of the new watermark image's photo record, or null for no watermark.
 * @returns {Card} The changed card. The card passed in is left unchanged.
 */
export function withWatermark(card, photoId) {
	return { ...card, watermarkPhotoId: photoId };
}
