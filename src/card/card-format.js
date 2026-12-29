/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-format.js
 * Description: The versioned card record: creating a card with unique IDs, checking a stored card and stamping changed squares.
 *
 * This file is part of Hobby Bingo.
 */

import { isCalendarDate } from '../shared/calendar-date.js';
import { hasId, isPlainObject, isReadableVersion } from '../shared/record-checks.js';

/**
 * The version of the card record. Raise it, and convert older cards when reading, whenever the shape changes.
 * @type {number}
 */
export const CARD_FORMAT_VERSION = 1;

// The fields that detailsUpdatedAt covers. Each square has a change time of its own.
const DETAIL_FIELDS = ['name', 'title', 'watermarkPhotoId', 'watermarkSize', 'watermarkTransparency', 'year'];

/**
 * One square of a card. Later features add their own fields; fields this version does not know are kept when the
 * card is saved again.
 * @typedef {object} Square
 * @property {string} id - The square's unique ID, which stays the same for the life of the card.
 * @property {string} goal - The hobby goal shown in the square.
 * @property {string|null} [completedOn] - The day the square was completed, as YYYY-MM-DD, or null until it is.
 * @property {string|null} photoId - The ID of the square's photo record, or null when it has none. A completed square
 *     with no photo is crossed off.
 * @property {string|null} updatedAt - When the square last changed, as an ISO 8601 time, set as the card is saved.
 *     Cloud sync (v3) compares these times to find the squares changed on each device.
 */

/**
 * A bingo card as it is stored and as it appears in a data file. Photos are stored apart and referred to by ID.
 * @typedef {object} Card
 * @property {number} formatVersion - The CARD_FORMAT_VERSION the card was written with.
 * @property {string} id - The card's unique ID.
 * @property {string} [detailsUpdatedAt] - When the card's title, year, name or watermark last changed, as an ISO 8601
 *     time, set as the card is saved. A card made before this was recorded has none until one of them changes. Cloud
 *     sync (v3) needs it as it needs each square's updatedAt.
 * @property {Square[]} squares - The squares, in reading order: left to right, then top to bottom.
 * @property {string} [name] - The card's name or nickname.
 * @property {string} [title] - The card's title.
 * @property {number} [year] - The calendar year the card is for.
 * @property {string|null} [watermarkPhotoId] - The ID of the watermark image's photo record, if there is one.
 * @property {number} [watermarkSize] - The watermark's size, as a percentage of the grid. Left out until it is adjusted.
 * @property {number} [watermarkTransparency] - How see-through the watermark is, as a percentage. Left out until it is
 *     adjusted. watermarkLookOf in watermark-look.js gives the standard value in place of either.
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
	const squares = goals.map((goal) => ({ completedOn: null, goal, id: createId(), photoId: null, updatedAt: null }));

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
 * @returns {boolean} True when the value has a readable format version, an ID and a list of squares with unique IDs
 *     and real completion dates.
 */
export function isValidCard(value) {
	if (!isPlainObject(value) || !isReadableVersion(value.formatVersion, CARD_FORMAT_VERSION) || !hasId(value)) {
		return false;
	}

	if (!Array.isArray(value.squares) || !value.squares.every(isValidSquare)) {
		return false;
	}

	return new Set(value.squares.map((square) => square.id)).size === value.squares.length;
}

/**
 * Tells whether a value is a square this version of the app can read.
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value has an ID, and either a real completion date or none.
 */
function isValidSquare(value) {
	return isPlainObject(value) && hasId(value) && ((value.completedOn ?? null) === null || isCalendarDate(value.completedOn));
}

/**
 * Finds the time a card's squares last changed.
 * @param {Card} card - The card.
 * @returns {string} The latest change time, or empty text when no square has one.
 */
function lastChangeTime(card) {
	// ISO 8601 times sort as text in time order.
	return card.squares.map((square) => square.updatedAt ?? '').sort().at(-1) ?? '';
}

/**
 * Picks the card whose squares changed most recently.
 * @param {Card[]} cards - The cards.
 * @returns {Card|null} The card, or null when there are no cards.
 */
export function latestCard(cards) {
	return cards.reduce((latest, card) => (latest && lastChangeTime(latest) >= lastChangeTime(card) ? latest : card), null);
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
 * Gives a copy of a card that records the save time if its title, year, name or watermark is new or changed since the
 * saved copy.
 * @param {Card} card - The card about to be saved.
 * @param {Card|null} savedCard - The copy already in storage, or null when the card has not been saved before.
 * @param {Date} now - The time of the save.
 * @returns {Card} The card to save. The card passed in is left unchanged.
 */
export function stampChangedDetails(card, savedCard, now) {
	const isSame = savedCard && DETAIL_FIELDS.every((field) => (card[field] ?? null) === (savedCard[field] ?? null));

	return isSame ? { ...card } : { ...card, detailsUpdatedAt: now.toISOString() };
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
 * Gives a copy of a card with one square marked complete (FR-9, FR-10). A square that is already complete stays as
 * it is, so a mark made in another tab is never lost.
 * @param {Card} card - The card.
 * @param {string} squareId - The square's ID.
 * @param {object} completion - How the square was completed.
 * @param {string} completion.completedOn - The completion date, as YYYY-MM-DD.
 * @param {string|null} [completion.photoId] - The ID of the square's photo record. Left out when it is crossed off.
 * @returns {Card} The changed card. The card passed in is left unchanged.
 */
export function withCompletedSquare(card, squareId, { completedOn, photoId = null }) {
	const squares = card.squares.map((square) => (square.id === squareId && !square.completedOn ? { ...square, completedOn, photoId } : square));

	return { ...card, squares };
}

/**
 * Gives a copy of a card with a different title, year and name (FR-20). Its squares and watermark stay as they are.
 * @param {Card} card - The card.
 * @param {import('./card-details.js').CardDetails} details - The new details. Without a name, the card has none.
 * @returns {Card} The changed card. The card passed in is left unchanged.
 */
export function withDetails({ name, ...card }, details) {
	return { ...card, ...details };
}

/**
 * Gives a copy of a card as it was before any square was marked, for the blank card download (FR-11). The watermark
 * stays, because it is part of the card rather than a mark on it. Do not save the copy: its progress is gone.
 * @param {Card} card - The card.
 * @returns {Card} The unmarked card. The card passed in is left unchanged.
 */
export function withoutMarks(card) {
	return { ...card, squares: card.squares.map((square) => ({ ...square, completedOn: null, photoId: null })) };
}

/**
 * Gives a copy of a card with a different watermark (FR-24). Its squares and other details stay as they are. A new image
 * keeps the size and transparency the last one had, and taking the watermark off clears them.
 * @param {Card} card - The card.
 * @param {string|null} photoId - The ID of the new watermark image's photo record, or null for no watermark.
 * @returns {Card} The changed card. The card passed in is left unchanged.
 */
export function withWatermark(card, photoId) {
	if (photoId) {
		return { ...card, watermarkPhotoId: photoId };
	}

	const { watermarkSize: _size, watermarkTransparency: _transparency, ...plainCard } = card;

	return { ...plainCard, watermarkPhotoId: null };
}

/**
 * Gives a copy of a card whose watermark has a different size and transparency (FR-23). The rest stays as it is. A card with no
 * watermark, such as one whose watermark was removed in another tab, is given no look, so its next one starts standard.
 * @param {Card} card - The card.
 * @param {import('../watermark/watermark-look.js').WatermarkLook} look - The new size and transparency.
 * @returns {Card} The changed card. The card passed in is left unchanged.
 */
export function withWatermarkLook(card, { size, transparency }) {
	if (!card.watermarkPhotoId) {
		return { ...card };
	}

	return { ...card, watermarkSize: size, watermarkTransparency: transparency };
}
