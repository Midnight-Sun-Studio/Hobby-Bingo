/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-storage.js
 * Description: Saves and loads cards and their photos in the browser's IndexedDB database on this device.
 *
 * This file is part of Hobby Bingo.
 */

import { isValidCard, listPhotoIds, stampChangedDetails, stampChangedSquares } from '../card/card-format.js';
import { isValidPhoto } from '../photo/photo-format.js';

const CARD_STORE = 'cards';

/**
 * The name of the IndexedDB database that holds the cards and photos.
 * @type {string}
 */
export const DATABASE_NAME = 'hobby-bingo';

// Raise this, and add the new stores in createStores, whenever the database's stores change.
const DATABASE_VERSION = 1;
const PHOTO_STORE = 'photos';

/**
 * A photo as it is kept in the database: the Photo record with its image as raw bytes and a MIME type.
 * WebKit, Safari's engine, refused to store Blobs in testing ("Error preparing Blob/File data to be stored"), while
 * ArrayBuffers store in every supported browser, so the image is converted on the way in and out.
 * @typedef {object} StoredPhoto
 * @property {number} formatVersion - The photo's format version.
 * @property {string} id - The photo's unique ID.
 * @property {string} type - The image's MIME type.
 * @property {ArrayBuffer} bytes - The image itself.
 */

/**
 * Creates the database's stores the first time it is opened on this device.
 * @param {IDBDatabase} database - The database being upgraded.
 */
function createStores(database) {
	database.createObjectStore(CARD_STORE, { keyPath: 'id' });
	database.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
}

/**
 * Deletes a card and the photos it uses, together, so a photo is never left behind without its card.
 * Ask the user to confirm before calling this.
 * @param {string} cardId - The card's ID.
 * @returns {Promise<void>} Settles once the card and its photos are deleted.
 * @throws {DOMException} If the browser blocks storage or the delete fails. Nothing is deleted then.
 */
export async function deleteCard(cardId) {
	await withTransaction('readwrite', (transaction) => removeCard(transaction, cardId));
}

/**
 * Converts a photo from the form kept in the database back to a Photo record.
 * @param {StoredPhoto} storedPhoto - The photo as stored.
 * @returns {import('../photo/photo-format.js').Photo} The photo with its image as a Blob.
 */
function fromStoredPhoto({ bytes, type, ...fields }) {
	return { ...fields, blob: new Blob([bytes], { type }) };
}

/**
 * Tells whether a card is saved, even one that loadCards leaves out because this version of the app cannot read it.
 * @param {string} cardId - The card's ID.
 * @returns {Promise<boolean>} True when saving a card with this ID would replace a saved one.
 * @throws {DOMException} If the browser blocks storage or the database cannot be read.
 */
export async function hasCard(cardId) {
	return withTransaction('readonly', async (transaction) => await requestResult(transaction.objectStore(CARD_STORE).count(cardId)) > 0);
}

/**
 * Loads every saved card that this version of the app can read.
 * @returns {Promise<import('../card/card-format.js').Card[]>} The cards. A card saved by a newer version of the app,
 *     or one that is damaged, is left in storage but not loaded, so it cannot stop the others from opening.
 * @throws {DOMException} If the browser blocks storage or the database cannot be read.
 */
export async function loadCards() {
	const cards = await withTransaction('readonly', (transaction) => requestResult(transaction.objectStore(CARD_STORE).getAll()));

	return cards.filter(isValidCard);
}

/**
 * Loads one photo.
 * @param {string} photoId - The photo's ID, as a card's square or watermark refers to it.
 * @returns {Promise<import('../photo/photo-format.js').Photo|null>} The photo, or null when there is no readable
 *     photo with that ID.
 * @throws {DOMException} If the browser blocks storage or the database cannot be read.
 */
export async function loadPhoto(photoId) {
	const storedPhoto = await withTransaction('readonly', (transaction) => requestResult(transaction.objectStore(PHOTO_STORE).get(photoId)));
	const photo = storedPhoto?.bytes instanceof ArrayBuffer ? fromStoredPhoto(storedPhoto) : null;

	return isValidPhoto(photo) ? photo : null;
}

/**
 * Opens the database, creating it on first use.
 * @returns {Promise<IDBDatabase>} The open database.
 */
function openDatabase() {
	const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

	request.onupgradeneeded = () => createStores(request.result);

	return requestResult(request);
}

/**
 * Deletes a card and its photos within a transaction.
 * @param {IDBTransaction} transaction - A readwrite transaction over both stores.
 * @param {string} cardId - The card's ID. Nothing happens if there is no such card.
 */
async function removeCard(transaction, cardId) {
	const card = await requestResult(transaction.objectStore(CARD_STORE).get(cardId));

	transaction.objectStore(CARD_STORE).delete(cardId);
	listPhotoIds(card ?? null).forEach((photoId) => transaction.objectStore(PHOTO_STORE).delete(photoId));
}

/**
 * Waits for an IndexedDB request to finish.
 * @param {IDBRequest} request - The request.
 * @returns {Promise<*>} The request's result.
 */
function requestResult(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/**
 * Runs a transaction's work, cancelling the whole transaction if the work fails, so a half-made change is never saved.
 * @param {IDBTransaction} transaction - The transaction.
 * @param {function(IDBTransaction): *} work - Makes the requests.
 * @returns {Promise<*>} What work returned.
 */
async function runWork(transaction, work) {
	try {
		return await work(transaction);
	}
	catch (error) {
		try {
			transaction.abort();
		}
		catch {
			// The transaction had already finished, so there is nothing left to cancel.
		}

		throw error;
	}
}

/**
 * Saves a whole card, replacing the saved copy, and stamps whatever is new or changed with the save time unless told to
 * keep the times the card already has.
 * Photos the saved copy used and the new card no longer does are deleted in the same transaction, after the new card
 * is written, so they are only removed if the card that replaces them is saved.
 * @param {import('../card/card-format.js').Card} card - The card to save.
 * @param {object} [options] - Save options.
 * @param {boolean} [options.keepsChangeTimes] - True to keep the change times the card already has, rather than
 *     stamping what changed, as for a card imported from a file whose times say when it changed on another device.
 * @param {Date} [options.now] - The time of the save. Defaults to the current time.
 * @param {import('../photo/photo-format.js').Photo[]} [options.photos] - New photos the card uses, saved with it.
 * @returns {Promise<import('../card/card-format.js').Card>} The card as saved, with its change times.
 * @throws {TypeError} If the card or a photo is not valid. Nothing is saved then.
 * @throws {DOMException} If the browser blocks storage or it is full. The saved copy is left as it was.
 */
export async function saveCard(card, { keepsChangeTimes = false, now = new Date(), photos = [] } = {}) {
	if (!isValidCard(card)) {
		throw new TypeError('The card is not valid, so it was not saved.');
	}

	const storedPhotos = await toStoredPhotos(photos);

	return withTransaction('readwrite', async (transaction) => {
		const savedCard = (await requestResult(transaction.objectStore(CARD_STORE).get(card.id))) ?? null;
		const cardToWrite = keepsChangeTimes ? card : stampChanges(card, savedCard, now);

		return writeCard(transaction, { card: cardToWrite, savedCard, storedPhotos });
	});
}

/**
 * Records the save time on a card's details, and on each of its squares, that are new or changed since the saved copy.
 * @param {import('../card/card-format.js').Card} card - The card about to be saved.
 * @param {import('../card/card-format.js').Card|null} savedCard - The copy already in storage, if there is one.
 * @param {Date} now - The time of the save.
 * @returns {import('../card/card-format.js').Card} The card to save. The card passed in is left unchanged.
 */
function stampChanges(card, savedCard, now) {
	return stampChangedSquares(stampChangedDetails(card, savedCard, now), savedCard, now);
}

/**
 * Converts a photo to the form kept in the database.
 * @param {import('../photo/photo-format.js').Photo} photo - The photo.
 * @returns {Promise<StoredPhoto>} The photo with its image as bytes.
 */
async function toStoredPhoto({ blob, ...fields }) {
	return { ...fields, bytes: await blob.arrayBuffer(), type: blob.type };
}

/**
 * Checks photos and converts them to the form kept in the database. Call this before starting a transaction, because
 * a transaction ends while it waits on anything other than its own requests, such as reading an image's bytes.
 * @param {import('../photo/photo-format.js').Photo[]} photos - The photos.
 * @returns {Promise<StoredPhoto[]>} The photos with their images as bytes.
 * @throws {TypeError} If a photo is not valid.
 */
async function toStoredPhotos(photos) {
	if (!photos.every(isValidPhoto)) {
		throw new TypeError('The photo is not valid, so it was not saved.');
	}

	return Promise.all(photos.map(toStoredPhoto));
}

/**
 * Waits for a transaction to finish. A transaction is all or nothing: if any part fails, none of it is saved.
 * @param {IDBTransaction} transaction - The transaction.
 * @returns {Promise<void>} Settles once every change in the transaction is written.
 */
function transactionDone(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onabort = () => reject(transaction.error ?? new DOMException('The save was cancelled.', 'AbortError'));
	});
}

/**
 * Changes a saved card. The change is made to the copy in storage, read in the same transaction, rather than to the
 * copy on screen, so progress saved from another tab is kept.
 * @param {string} cardId - The card's ID.
 * @param {function(import('../card/card-format.js').Card): import('../card/card-format.js').Card} changeCard - Gives
 *     the changed card. It must not be async.
 * @param {object} [options] - Save options.
 * @param {Date} [options.now] - The time of the save. Defaults to the current time.
 * @param {import('../photo/photo-format.js').Photo[]} [options.photos] - New photos for the card. One the changed card
 *     does not use is not saved.
 * @returns {Promise<import('../card/card-format.js').Card>} The card as saved.
 * @throws {TypeError} If a photo is not valid. Nothing is saved then.
 * @throws {DOMException} NotFoundError if the card is no longer saved or cannot be read, or another error if the
 *     browser blocks storage or it is full. The saved copy is left as it was.
 */
export async function updateCard(cardId, changeCard, { now = new Date(), photos = [] } = {}) {
	const storedPhotos = await toStoredPhotos(photos);

	return withTransaction('readwrite', async (transaction) => {
		const savedCard = await requestResult(transaction.objectStore(CARD_STORE).get(cardId));

		if (!isValidCard(savedCard)) {
			throw new DOMException('The card is no longer saved.', 'NotFoundError');
		}

		return writeCard(transaction, { card: stampChanges(changeCard(savedCard), savedCard, now), savedCard, storedPhotos });
	});
}

/**
 * Runs work in one transaction over the card and photo stores, and waits for it to be written.
 * @param {IDBTransactionMode} mode - 'readonly' or 'readwrite'.
 * @param {function(IDBTransaction): *} work - Makes the requests. It may be async, but may only await requests in
 *     this transaction, because the browser ends a transaction that has nothing left to do.
 * @returns {Promise<*>} What work returned, once the transaction has finished.
 */
async function withTransaction(mode, work) {
	const database = await openDatabase();

	try {
		const transaction = database.transaction([CARD_STORE, PHOTO_STORE], mode);
		// Awaiting both together means a failed transaction is reported even when the work itself failed first.
		const [result] = await Promise.all([runWork(transaction, work), transactionDone(transaction)]);

		return result;
	}
	finally {
		database.close();
	}
}

/**
 * Writes a card with its new photos, then deletes the photos it no longer uses.
 * @param {IDBTransaction} transaction - A readwrite transaction over both stores.
 * @param {object} changes - What to write.
 * @param {import('../card/card-format.js').Card} changes.card - The card to write.
 * @param {import('../card/card-format.js').Card|null} changes.savedCard - The copy it replaces, if there is one.
 * @param {StoredPhoto[]} changes.storedPhotos - New photos. One the card does not use is not written.
 * @returns {import('../card/card-format.js').Card} The card written.
 */
function writeCard(transaction, { card, savedCard, storedPhotos }) {
	const photoStore = transaction.objectStore(PHOTO_STORE);
	const usedPhotoIds = new Set(listPhotoIds(card));

	storedPhotos.filter(({ id }) => usedPhotoIds.has(id)).forEach((storedPhoto) => photoStore.put(storedPhoto));
	transaction.objectStore(CARD_STORE).put(card);
	listPhotoIds(savedCard)
		.filter((photoId) => !usedPhotoIds.has(photoId))
		.forEach((photoId) => photoStore.delete(photoId));

	return card;
}
