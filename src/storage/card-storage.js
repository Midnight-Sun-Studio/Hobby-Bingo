/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-storage.js
 * Description: Saves and loads cards and their photos in the browser's IndexedDB database on this device.
 *
 * This file is part of Hobby Bingo.
 */

import { isValidCard, listPhotoIds, stampChangedSquares } from '../card/card-format.js';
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
	await withTransaction('readwrite', async (transaction) => {
		const card = await requestResult(transaction.objectStore(CARD_STORE).get(cardId));

		transaction.objectStore(CARD_STORE).delete(cardId);
		listPhotoIds(card ?? null).forEach((photoId) => transaction.objectStore(PHOTO_STORE).delete(photoId));
	});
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
 * Saves a whole card, replacing the saved copy, and stamps each new or changed square with the save time.
 * Photos the saved copy used and the new card no longer does are deleted in the same transaction, after the new card
 * is written, so they are only removed if the card that replaces them is saved. Save new photos with savePhoto first.
 * @param {import('../card/card-format.js').Card} card - The card to save.
 * @param {object} [options] - Save options.
 * @param {Date} [options.now] - The time of the save. Defaults to the current time.
 * @returns {Promise<import('../card/card-format.js').Card>} The card as saved, with its squares' change times.
 * @throws {TypeError} If the card is not valid. Nothing is saved then.
 * @throws {DOMException} If the browser blocks storage or it is full. The saved copy is left as it was.
 */
export async function saveCard(card, { now = new Date() } = {}) {
	if (!isValidCard(card)) {
		throw new TypeError('The card is not valid, so it was not saved.');
	}

	return withTransaction('readwrite', async (transaction) => {
		const cardStore = transaction.objectStore(CARD_STORE);
		const savedCard = (await requestResult(cardStore.get(card.id))) ?? null;
		const stampedCard = stampChangedSquares(card, savedCard, now);
		const keptPhotoIds = new Set(listPhotoIds(stampedCard));

		cardStore.put(stampedCard);
		listPhotoIds(savedCard)
			.filter((photoId) => !keptPhotoIds.has(photoId))
			.forEach((photoId) => transaction.objectStore(PHOTO_STORE).delete(photoId));

		return stampedCard;
	});
}

/**
 * Saves a photo on its own, apart from the card that will use it.
 * @param {import('../photo/photo-format.js').Photo} photo - The photo to save.
 * @returns {Promise<void>} Settles once the photo is saved.
 * @throws {TypeError} If the photo is not valid. Nothing is saved then.
 * @throws {DOMException} If the browser blocks storage or it is full.
 */
export async function savePhoto(photo) {
	if (!isValidPhoto(photo)) {
		throw new TypeError('The photo is not valid, so it was not saved.');
	}

	// The bytes are read before the transaction starts, because a transaction ends while it waits on anything else.
	const storedPhoto = await toStoredPhoto(photo);

	await withTransaction('readwrite', (transaction) => {
		transaction.objectStore(PHOTO_STORE).put(storedPhoto);
	});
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
