/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-storage.spec.js
 * Description: Browser tests for saving cards and photos on the device, run against each browser's real IndexedDB.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { watchRequests } from './watch-requests.js';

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

	test('saving with keepsChangeTimes keeps the times the squares already have, as an imported card needs', async ({ page }) => {
		const times = await page.evaluate(async ([firstSave, secondSave]) => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { loadCards, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const card = createCard({ goals: ['Terrain Piece', 'Any Model'] });
			const imported = { ...card, squares: [{ ...card.squares[0], updatedAt: firstSave }, card.squares[1]] };

			await saveCard(imported, { keepsChangeTimes: true, now: new Date(secondSave) });

			return (await loadCards())[0].squares.map((square) => square.updatedAt);
		}, [FIRST_SAVE, SECOND_SAVE]);

		expect(times).toEqual([FIRST_SAVE, null]);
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
			const { loadCards, loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });

			await saveCard({ ...card, squares: [{ ...card.squares[0], photoId: photo.id }] }, { photos: [photo] });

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
			const { loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const oldPhoto = createPhoto(new Blob(['old'], { type: 'image/jpeg' }));
			const newPhoto = createPhoto(new Blob(['new'], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });
			const withSquarePhoto = (photoId) => ({ ...card, squares: [{ ...card.squares[0], photoId }] });

			await saveCard(withSquarePhoto(oldPhoto.id), { photos: [oldPhoto] });
			// A function cannot be stored, so the browser refuses the write part way through this save.
			const hasFailed = await saveCard({ ...withSquarePhoto(newPhoto.id), extra: () => {} }, { photos: [newPhoto] })
				.then(() => false, () => true);
			const isOldKeptAfterFailure = (await loadPhoto(oldPhoto.id)) !== null;
			await saveCard(withSquarePhoto(newPhoto.id), { photos: [newPhoto] });

			return {
				hasFailed,
				isNewKept: (await loadPhoto(newPhoto.id)) !== null,
				isOldKeptAfterFailure,
				isOldKeptAfterSave: (await loadPhoto(oldPhoto.id)) !== null,
			};
		});

		expect(result).toEqual({ hasFailed: true, isNewKept: true, isOldKeptAfterFailure: true, isOldKeptAfterSave: false });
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
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);

			try {
				await saveCard(createCard({ goals: ['Terrain Piece'] }), { photos: [{ formatVersion: 1, id: 'photo-1', blob: 'not an image' }] });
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
			const { deleteCard, loadCards, loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));
			const card = createCard({ goals: ['Terrain Piece'] });

			await saveCard({ ...card, squares: [{ ...card.squares[0], photoId: photo.id }] }, { photos: [photo] });
			await deleteCard(card.id);

			return { cardCount: (await loadCards()).length, photo: await loadPhoto(photo.id) };
		});

		expect(result).toEqual({ cardCount: 0, photo: null });
	});

	test('a card and its new photos are saved together', async ({ page }) => {
		const isPhotoSaved = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));

			await saveCard({ ...createCard({ goals: ['Terrain Piece'] }), watermarkPhotoId: photo.id }, { photos: [photo] });

			return (await loadPhoto(photo.id)) !== null;
		});

		expect(isPhotoSaved).toBe(true);
	});

	test('saving a new card leaves the cards already saved as they were', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadCards, loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));

			await saveCard({ ...createCard({ goals: [], title: 'Old' }), watermarkPhotoId: photo.id }, { photos: [photo] });
			await saveCard(createCard({ goals: [], title: 'New' }));

			return { hasPhoto: (await loadPhoto(photo.id)) !== null, titles: (await loadCards()).map((card) => card.title).sort() };
		});

		expect(result).toEqual({ hasPhoto: true, titles: ['New', 'Old'] });
	});

	test('a card that cannot be saved leaves the saved copy as it was', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { loadCards, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const oldCard = await saveCard(createCard({ goals: [], title: 'Old' }));
			// A function cannot be stored, so the browser refuses the write part way through the save.
			const hasFailed = await saveCard({ ...oldCard, extra: () => {}, title: 'New' }).then(() => false, () => true);

			return { hasFailed, titles: (await loadCards()).map((card) => card.title) };
		});

		expect(result).toEqual({ hasFailed: true, titles: ['Old'] });
	});

	test('hasCard finds a saved card by its ID, even one this version of the app cannot read', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { DATABASE_NAME, hasCard, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const { id } = await saveCard(createCard({ goals: [] }));

			await new Promise((resolve) => {
				const request = indexedDB.open(DATABASE_NAME);

				request.onsuccess = () => {
					const transaction = request.result.transaction('cards', 'readwrite');

					transaction.objectStore('cards').put({ formatVersion: 99, id: 'newer' });
					transaction.oncomplete = () => {
						request.result.close();
						resolve();
					};
				};
			});

			return Promise.all([id, 'newer', 'unknown'].map(hasCard));
		});

		expect(result).toEqual([true, true, false]);
	});

	test('changing a card starts from the saved copy, so progress made in another tab is kept', async ({ page }) => {
		const dates = await page.evaluate(async () => {
			const { createCard, withCompletedSquare } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { loadCards, saveCard, updateCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const { id, squares } = await saveCard(createCard({ goals: ['Terrain Piece', 'Any Model'] }));

			await Promise.all([
				updateCard(id, (card) => withCompletedSquare(card, squares[0].id, { completedOn: '2027-01-01' })),
				updateCard(id, (card) => withCompletedSquare(card, squares[1].id, { completedOn: '2027-02-02' })),
			]);

			return (await loadCards())[0].squares.map((square) => square.completedOn);
		});

		expect(dates).toEqual(['2027-01-01', '2027-02-02']);
	});

	test('changing a card that is no longer saved is refused', async ({ page }) => {
		const result = await page.evaluate(async () => {
			const { loadCards, updateCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const errorName = await updateCard('no-such-card', (card) => card).then(() => null, (error) => error.name);

			return { cardCount: (await loadCards()).length, errorName };
		});

		expect(result).toEqual({ cardCount: 0, errorName: 'NotFoundError' });
	});

	test('a new photo the changed card does not use is not saved', async ({ page }) => {
		const photo = await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadPhoto, saveCard, updateCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const unused = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));
			const { id } = await saveCard(createCard({ goals: ['Terrain Piece'] }));

			await updateCard(id, (card) => card, { photos: [unused] });

			return loadPhoto(unused.id);
		});

		expect(photo).toBeNull();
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
		const requests = watchRequests(page);

		await page.evaluate(async () => {
			const { createCard } = await import(new URL('card/card-format.js', document.baseURI).href);
			const { createPhoto } = await import(new URL('photo/photo-format.js', document.baseURI).href);
			const { loadCards, loadPhoto, saveCard } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const photo = createPhoto(new Blob(['photo'], { type: 'image/jpeg' }));

			await saveCard({ ...createCard({ goals: ['Terrain Piece'] }), watermarkPhotoId: photo.id }, { photos: [photo] });
			await loadCards();
			await loadPhoto(photo.id);
		});

		const appOrigin = new URL(page.url()).origin;

		expect(requests.filter((request) => new URL(request.url()).origin !== appOrigin)).toEqual([]);
		// Only the app's own script files are fetched, never a request carrying data.
		expect(requests.every((request) => request.url().endsWith('.js'))).toBe(true);
	});
});
