/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-storage.spec.js
 * Description: Browser tests for saving cards and photos on the device, run against each browser's real IndexedDB.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

const FIRST_SAVE = '2027-01-02T03:04:05.000Z';
const SECOND_SAVE = '2027-02-03T04:05:06.000Z';

test.describe('card storage', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('./');
	});

	test('a saved card is still there after the page is reloaded', async ({ page }) => {
		await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			await saveCard(createCard({ goals: ['Terrain Piece', 'Any Model'], title: 'My Models 2027', year: 2027 }));
		});

		await page.reload();

		const cards = await page.evaluate(async () => {
			const { loadCards } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			return loadCards();
		});

		expect(cards).toHaveLength(1);
		expect(cards[0].title).toBe('My Models 2027');
		expect(cards[0].squares.map((square) => square.goal)).toEqual(['Terrain Piece', 'Any Model']);
	});

	test('saving a card records the save time on each new square', async ({ page }) => {
		const saved = await page.evaluate(async (savedAt) => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			return saveCard(createCard({ goals: ['Terrain Piece', 'Any Model'] }), { now: new Date(savedAt) });
		}, FIRST_SAVE);

		expect(saved.squares.map((square) => square.updatedAt)).toEqual([FIRST_SAVE, FIRST_SAVE]);
	});

	test('saving again records a new time only on the squares that changed', async ({ page }) => {
		const times = await page.evaluate(async ([firstSave, secondSave]) => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { loadCards, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const saved = await saveCard(createCard({ goals: ['Terrain Piece', 'Any Model'] }), { now: new Date(firstSave) });
			const changed = { ...saved, squares: [{ ...saved.squares[0], photoId: 'photo-1' }, saved.squares[1]] };

			await saveCard(changed, { now: new Date(secondSave) });

			return (await loadCards())[0].squares.map((square) => square.updatedAt);
		}, [FIRST_SAVE, SECOND_SAVE]);

		expect(times).toEqual([SECOND_SAVE, FIRST_SAVE]);
	});

	test('photos are stored apart from the card and load back by their ID', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadCards, loadPhoto, savePhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });

			await savePhoto(photo);
			await saveCard({ ...card, squares: [{ ...card.squares[0], photoId: photo.id }] });

			const [storedCard] = await loadCards();
			const storedPhoto = await loadPhoto(photo.id);

			return {
				bytes: [...new Uint8Array(await storedPhoto.blob.arrayBuffer())],
				cardText: JSON.stringify(storedCard),
				photoId: storedCard.squares[0].photoId,
				type: storedPhoto.blob.type,
				wantedId: photo.id,
			};
		});

		expect(result.photoId).toBe(result.wantedId);
		expect(result.cardText).not.toContain('blob');
		expect(result.bytes).toEqual([1, 2, 3]);
		expect(result.type).toBe('image/jpeg');
	});

	test('a missing photo loads as nothing', async ({ page }) => {
		const photo = await page.evaluate(async () => {
			const { loadPhoto } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			return loadPhoto('no-such-photo');
		});

		expect(photo).toBeNull();
	});

	test('a replaced photo is kept until the card that uses the new photo is saved', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadPhoto, savePhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const oldPhoto = createPhoto(new Blob(['old'], { type: 'image/jpeg' }));
			const newPhoto = createPhoto(new Blob(['new'], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });
			const withSquarePhoto = (photoId) => ({ ...card, squares: [{ ...card.squares[0], photoId }] });

			await savePhoto(oldPhoto);
			await saveCard(withSquarePhoto(oldPhoto.id));
			await savePhoto(newPhoto);
			const isOldKeptBeforeSave = (await loadPhoto(oldPhoto.id)) !== null;
			await saveCard(withSquarePhoto(newPhoto.id));

			return {
				isNewKept: (await loadPhoto(newPhoto.id)) !== null,
				isOldKeptAfterSave: (await loadPhoto(oldPhoto.id)) !== null,
				isOldKeptBeforeSave,
			};
		});

		expect(result).toEqual({ isNewKept: true, isOldKeptAfterSave: false, isOldKeptBeforeSave: true });
	});

	test('a card that is not valid is refused and the saved card is left as it was', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { loadCards, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const saved = await saveCard(createCard({ goals: ['Terrain Piece'], title: 'Kept' }));
			let errorName = null;

			try {
				await saveCard({ ...saved, squares: 'damaged', title: 'Damaged' });
			}
			catch (error) {
				errorName = error.name;
			}

			return { errorName, title: (await loadCards())[0].title };
		});

		expect(result).toEqual({ errorName: 'TypeError', title: 'Kept' });
	});

	test('a photo that is not valid is refused', async ({ page }) => {
		const errorName = await page.evaluate(async () => {
			const { savePhoto } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			try {
				await savePhoto({ formatVersion: 1, id: 'photo-1', blob: 'not an image' });
				return null;
			}
			catch (error) {
				return error.name;
			}
		});

		expect(errorName).toBe('TypeError');
	});

	test('deleting a card also deletes its photos', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { deleteCard, loadCards, loadPhoto, savePhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });

			await savePhoto(photo);
			await saveCard({ ...card, squares: [{ ...card.squares[0], photoId: photo.id }] });
			await deleteCard(card.id);

			return { cardCount: (await loadCards()).length, photo: await loadPhoto(photo.id) };
		});

		expect(result).toEqual({ cardCount: 0, photo: null });
	});

	test('a stored card this version cannot read is skipped instead of stopping the others loading', async ({ page }) => {
		const ids = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { DATABASE_NAME, loadCards, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const card = await saveCard(createCard({ goals: ['Terrain Piece'] }));
			// Writes straight to the database, as a newer version of the app would, to set up the test.
			const database = await new Promise((resolve, reject) => {
				const request = indexedDB.open(DATABASE_NAME);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			await new Promise((resolve, reject) => {
				const transaction = database.transaction('cards', 'readwrite');
				transaction.objectStore('cards').put({ formatVersion: 99, id: 'from-the-future', squares: [] });
				transaction.oncomplete = resolve;
				transaction.onerror = () => reject(transaction.error);
			});
			database.close();

			return { loaded: (await loadCards()).map((loaded) => loaded.id), wanted: card.id };
		});

		expect(ids.loaded).toEqual([ids.wanted]);
	});

	test('saving and loading cards and photos sends nothing off the device', async ({ page }) => {
		const requests = [];
		page.on('request', (request) => requests.push(request.url()));

		await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadCards, loadPhoto, savePhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));

			await savePhoto(photo);
			await saveCard(createCard({ goals: ['Terrain Piece'] }));
			await loadCards();
			await loadPhoto(photo.id);
		});

		const appOrigin = new URL(page.url()).origin;

		expect(requests.filter((url) => new URL(url).origin !== appOrigin)).toEqual([]);
		// Only the app's own script files are fetched, never a request carrying data.
		expect(requests.every((url) => url.endsWith('.js'))).toBe(true);
	});
});
