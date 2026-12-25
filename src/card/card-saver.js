/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-saver.js
 * Description: Opens, saves and deletes cards on this device, giving an error code in place of each failure.
 *
 * This file is part of Hobby Bingo.
 */

import { deleteCard, hasCard, loadCards, loadPhoto, saveCard, updateCard } from '../storage/card-storage.js';
import { askToKeepData } from '../storage/persistent-storage.js';
import { saveErrorCode } from '../storage/save-error.js';

/**
 * The result of opening or saving a card.
 * @typedef {object} CardResult
 * @property {import('./card-format.js').Card|null} card - The card as it is in storage, or null when there is none or
 *     something went wrong.
 * @property {string|null} errorCode - A code from saveErrorCode, or null when nothing went wrong.
 */

/**
 * The result of opening or changing the set of saved cards.
 * @typedef {object} CardsResult
 * @property {import('./card-format.js').Card[]} cards - Every saved card, or none when something went wrong.
 * @property {string|null} errorCode - A code from saveErrorCode, or null when nothing went wrong.
 */

/**
 * Tells whether a card is already saved on this device, so the user can be asked before it is replaced.
 * @param {string} cardId - The card's ID.
 * @returns {Promise<{errorCode: string|null, isSaved: boolean}>} Whether it is saved, or why that cannot be told.
 */
export async function checkForCard(cardId) {
	try {
		return { errorCode: null, isSaved: await hasCard(cardId) };
	}
	catch (error) {
		return { errorCode: saveErrorCode(error), isSaved: false };
	}
}

/**
 * Deletes a card and its photos. Ask the user to confirm first.
 * @param {string} cardId - The card's ID.
 * @returns {Promise<CardsResult>} The cards that are left.
 */
export function deleteSavedCard(cardId) {
	return toCardsResult(async () => {
		await deleteCard(cardId);
		return loadCards();
	});
}

/**
 * Opens a photo a card uses. A card is still worth showing without one of its photos, so this never throws.
 * @param {string|null|undefined} photoId - The photo's ID, or nothing when there is no photo.
 * @returns {Promise<import('../photo/photo-format.js').Photo|null>} The photo, or null when there is none to show.
 */
export async function openPhoto(photoId) {
	if (!photoId) {
		return null;
	}

	try {
		return await loadPhoto(photoId);
	}
	catch {
		return null;
	}
}

/**
 * Opens every saved card.
 * @returns {Promise<CardsResult>} The cards.
 */
export function openSavedCards() {
	return toCardsResult(loadCards);
}

/**
 * Saves a change to the card, starting from the copy in storage.
 * @param {string} cardId - The card's ID.
 * @param {function(import('./card-format.js').Card): import('./card-format.js').Card} changeCard - Gives the changed card.
 * @param {import('../photo/photo-format.js').Photo|null} photo - A new photo the change uses, or null.
 * @returns {Promise<CardResult>} The changed card.
 */
export function saveCardChange(cardId, changeCard, photo) {
	return toResult(() => updateCard(cardId, changeCard, { photos: photo ? [photo] : [] }));
}

/**
 * Saves a card imported from a card file, keeping its change times, then asks the browser to keep the app's data. It
 * takes the place of any saved card with the same ID, so ask the user to confirm first when checkForCard finds one.
 * @param {import('./card-format.js').Card} card - The imported card.
 * @param {import('../photo/photo-format.js').Photo[]} photos - The photos it uses.
 * @returns {Promise<CardResult>} The card as saved.
 */
export function saveImportedCard(card, photos) {
	return toResultKeepingData(() => saveCard(card, { keepsChangeTimes: true, photos }));
}

/**
 * Saves a new card beside the ones already saved, then asks the browser to keep the app's data.
 * @param {import('./card-format.js').Card} card - The new card.
 * @param {import('../photo/photo-format.js').Photo|null} watermark - Its watermark image, or null.
 * @returns {Promise<CardResult>} The card as saved.
 */
export function saveNewCard(card, watermark) {
	return toResultKeepingData(() => saveCard(card, { photos: watermark ? [watermark] : [] }));
}

/**
 * Runs some storage work that gives the saved cards, turning anything it throws into an error code.
 * @param {function(): Promise<import('./card-format.js').Card[]>} work - The work.
 * @returns {Promise<CardsResult>} The cards the work gave, or why it failed.
 */
async function toCardsResult(work) {
	try {
		return { cards: await work(), errorCode: null };
	}
	catch (error) {
		return { cards: [], errorCode: saveErrorCode(error) };
	}
}

/**
 * Runs some storage work, turning anything it throws into an error code.
 * @param {function(): Promise<import('./card-format.js').Card|null>} work - The work.
 * @returns {Promise<CardResult>} The card the work gave, or why it failed.
 */
async function toResult(work) {
	try {
		return { card: await work(), errorCode: null };
	}
	catch (error) {
		return { card: null, errorCode: saveErrorCode(error) };
	}
}

/**
 * Runs some storage work like toResult, then, once a card is saved, asks the browser to keep the app's data (FR-50).
 * Asking then, rather than when the app opens, means Firefox's question comes just after the user has made something
 * worth keeping.
 * @param {function(): Promise<import('./card-format.js').Card|null>} work - The work.
 * @returns {Promise<CardResult>} The card the work gave, or why it failed.
 */
async function toResultKeepingData(work) {
	const result = await toResult(work);

	if (result.card) {
		// Not awaited, because Firefox waits for the user to answer and the card should show meanwhile. It never rejects.
		askToKeepData();
	}

	return result;
}
