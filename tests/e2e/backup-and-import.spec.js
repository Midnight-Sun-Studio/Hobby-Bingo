/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        backup-and-import.spec.js
 * Description: Browser tests for backing up and sharing a card: exporting it with its photos to a card file, and importing that file.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { addPhoto, applyWatermark, confirmReplace, crossOff, deleteCard, makeFirstCard, makerField, openSection, pressMakeCard, sectionToggle } from './card-actions.js';
import { cardButtons, cardSquares, squareButton } from './card-squares.js';
import { downloadName } from './download-name.js';
import { middleColour, stripedImage } from './image-files.js';
import { press } from './press.js';

// A day in the card's own year, so the card is not locked.
const IN_THE_YEAR = new Date('2026-06-15T12:00:00');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(IN_THE_YEAR);
	await page.goto('./');
});

test.describe('exporting a card', () => {
	test('Export card is not offered until there is a card', async ({ page }) => {
		await expect(backupSection(page).getByRole('button', { name: 'Import card' })).toBeVisible();
		await expect(backupSection(page).getByRole('button', { name: 'Export card' })).toBeHidden();
	});

	test('Export card downloads a card file named after the card', async ({ page }) => {
		await makeFirstCard(page);

		const { download } = await exportCard(page);

		expect(downloadName(download)).toBe('My Hobby Bingo 2026.json');
		await expect(backupSection(page).getByRole('status')).toContainText('Your card file is ready: My Hobby Bingo 2026.json');
	});

	test('the card file holds the card with its progress', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 3);

		const { contents } = await exportCard(page);

		expect(contents.app).toBe('hobby-bingo');
		expect(contents.cards).toHaveLength(1);
		expect(contents.cards[0].title).toBe('My Hobby Bingo');
		expect(contents.cards[0].squares[3].completedOn).toBe('2026-06-15');
	});

	test('the card file holds the photos on the card', async ({ page }) => {
		await makeFirstCard(page);
		await addPhoto(page, 3, await stripedImage(page));

		const { contents } = await exportCard(page);

		expect(contents.photos).toHaveLength(1);
		expect(contents.photos[0].id).toBe(contents.cards[0].squares[3].photoId);
		expect(contents.photos[0].type).toBe('image/jpeg');
	});

	test('the card file holds the watermark image', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(page.locator('.card-watermark')).toBeVisible();

		const { contents } = await exportCard(page);

		expect(contents.photos.map(({ id }) => id)).toEqual([contents.cards[0].watermarkPhotoId]);
	});

	test('a card whose photo cannot be opened is not exported, and says so', async ({ page }) => {
		await makeFirstCard(page);
		await addPhoto(page, 3, await stripedImage(page));
		await deleteSavedPhotos(page);

		await press(backupSection(page).getByRole('button', { name: 'Export card' }));

		await expect(backupSection(page).getByRole('alert')).toContainText('At least one of your photos, or your watermark, could not be opened');
	});

	test('a card file that cannot be made for another reason says so in general terms', async ({ page }) => {
		await makeFirstCard(page);
		await addPhoto(page, 3, await stripedImage(page));
		// Stands in for the device running out of memory while the photo is read into the file.
		await page.evaluate(() => {
			Blob.prototype.arrayBuffer = () => Promise.reject(new RangeError('Out of memory'));
		});

		await press(backupSection(page).getByRole('button', { name: 'Export card' }));

		await expect(backupSection(page).getByRole('alert')).toContainText('Your card file could not be made');
	});
});

test.describe('importing a card', () => {
	test('a card file exported on one device opens on another, with its photos and progress', async ({ browser, page }) => {
		await makeFirstCard(page);
		await crossOff(page, 1);
		await addPhoto(page, 3, await stripedImage(page));
		const { file } = await exportCard(page);
		const otherDevice = await openOtherDevice(browser);

		await importCard(otherDevice, file);

		await expect(otherDevice.getByRole('heading', { name: 'My Hobby Bingo 2026' })).toBeVisible();
		await expect(squareButton(otherDevice, 1)).toHaveAttribute('data-mark', 'cross');
		await expect(squareButton(otherDevice, 3)).toHaveAttribute('data-mark', 'photo');
		await expect.poll(() => middleColour(cardSquares(otherDevice).nth(3).locator('.square-photo'))).toBe('green');
		await expect(backupSection(otherDevice).getByRole('status')).toContainText('Your card has been imported.');
		await otherDevice.context().close();
	});

	test('an imported card keeps the times its squares last changed, so cloud sync can compare them later', async ({ browser, page }) => {
		await makeFirstCard(page);
		await crossOff(page, 1);
		const { contents, file } = await exportCard(page);
		const otherDevice = await openOtherDevice(browser);
		// A day later, so a time stamped on import would differ from the times in the file.
		await otherDevice.clock.setFixedTime(new Date('2026-06-16T12:00:00'));

		await importCard(otherDevice, file);
		await expect(backupSection(otherDevice).getByRole('status')).toContainText('Your card has been imported.');
		const { contents: reexported } = await exportCard(otherDevice);

		expect(reexported.cards[0].squares.map((square) => square.updatedAt)).toEqual(contents.cards[0].squares.map((square) => square.updatedAt));
		await otherDevice.context().close();
	});

	test('an imported card shows its watermark', async ({ browser, page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(page.locator('.card-watermark')).toBeVisible();
		const { file } = await exportCard(page);
		const otherDevice = await openOtherDevice(browser);

		await importCard(otherDevice, file);

		await expect(otherDevice.locator('.card-watermark')).toBeVisible();
		await otherDevice.context().close();
	});

	test('an imported card keeps the size and transparency of its watermark', async ({ browser, page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await press(page.getByRole('button', { name: 'Adjust watermark' }));
		await page.getByRole('slider', { name: 'Size' }).press('End');
		await page.getByRole('slider', { name: 'Transparency' }).press('Home');
		await press(page.getByRole('button', { name: 'Save changes' }));
		await expect(page.getByRole('dialog')).toBeHidden();
		const { file } = await exportCard(page);
		const otherDevice = await openOtherDevice(browser);

		await importCard(otherDevice, file);

		await expect(otherDevice.locator('.card-watermark')).toBeVisible();
		await expect(otherDevice.locator('.card-watermark')).toHaveCSS('opacity', '0.5');
		expect(await otherDevice.locator('.card-watermark').evaluate((el) => el.offsetWidth / el.parentElement.offsetWidth)).toBeCloseTo(1, 1);
		await otherDevice.context().close();
	});

	test('an imported card is still there after the page is reloaded', async ({ browser, page }) => {
		await makeFirstCard(page);
		await crossOff(page, 1);
		const { file } = await exportCard(page);
		const otherDevice = await openOtherDevice(browser);

		await importCard(otherDevice, file);
		await expect(backupSection(otherDevice).getByRole('status')).toContainText('Your card has been imported.');
		await otherDevice.reload();

		await expect(squareButton(otherDevice, 1)).toHaveAttribute('data-mark', 'cross');
		await otherDevice.context().close();
	});

	test('importing a card you already have asks before replacing it', async ({ page }) => {
		await makeFirstCard(page);
		const { file } = await exportCard(page);

		await importCard(page, file);

		await expect(page.getByRole('dialog', { name: 'Replace your card?' })).toContainText('You already have “My Hobby Bingo 2026”.');
	});

	test('choosing Keep card leaves the card on show as it was', async ({ page }) => {
		await makeFirstCard(page);
		const { file } = await exportCard(page);
		await crossOff(page, 2);

		await importCard(page, file);
		await press(page.getByRole('dialog', { name: 'Replace your card?' }).getByRole('button', { name: 'Keep card' }));

		await expect(squareButton(page, 2)).toHaveAttribute('data-mark', 'cross');
		await expect(backupSection(page).getByRole('status')).toBeEmpty();
	});

	test('restoring a backup brings back the progress it holds', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 2);
		const { contents, file } = await exportCard(page);
		await deleteCard(page, 'My Hobby Bingo');
		await expect(page.locator('.bingo-card')).toBeHidden();

		await importCard(page, file);

		await expect(squareButton(page, 2)).toHaveAttribute('data-mark', 'cross');
		await expect(cardSquares(page).nth(0)).toContainText(contents.cards[0].squares[0].goal);
	});

	test('importing a card you do not have adds it to the ones you have, without asking', async ({ browser, page }) => {
		const friendsDevice = await openOtherDevice(browser);
		await makerField(friendsDevice, 'Title').fill('Shared card');
		await makeFirstCard(friendsDevice);
		const { file } = await exportCard(friendsDevice);
		await friendsDevice.context().close();
		await makeFirstCard(page);

		await importCard(page, file);

		await expect(page.locator('.bingo-card-title')).toHaveText('Shared card 2026');
		await expect(cardButtons(page)).toHaveCount(2);
	});

	test('replacing a card that is not on show leaves the one on show saved', async ({ page }) => {
		await makeFirstCard(page);
		const { file } = await exportCard(page);
		await crossOff(page, 2);
		await openSection(page, 'Make a card');
		await makerField(page, 'Title').fill('Second card');
		await pressMakeCard(page);
		await expect(page.locator('.bingo-card-title')).toContainText('Second card');

		await importCard(page, file);
		await confirmReplace(page);

		await expect(page.locator('.bingo-card-title')).toHaveText('My Hobby Bingo 2026');
		await expect(squareButton(page, 2)).not.toHaveAttribute('data-mark', 'cross');
		await expect(cardButtons(page)).toHaveCount(2);
	});

	test('importing a card collapses Make a card, and moves to the imported card', async ({ page }) => {
		await makeFirstCard(page);
		const { file } = await exportCard(page);
		await openSection(page, 'Make a card');

		await importCard(page, file);
		await confirmReplace(page);

		await expect(sectionToggle(page, 'Make a card')).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('.bingo-card-title')).toBeFocused();
	});

	test('a file that is not a card file is refused and changes nothing', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 2);

		await importCard(page, jsonFile({ app: 'hobby-bingo-settings', settings: {} }));

		await expect(backupSection(page).getByRole('alert')).toContainText('This is not a Hobby Bingo card file');
		await expect(squareButton(page, 2)).toHaveAttribute('data-mark', 'cross');
	});

	test('a damaged card file is refused before anything is asked or changed', async ({ page }) => {
		await makeFirstCard(page);
		await addPhoto(page, 3, await stripedImage(page));
		const { contents } = await exportCard(page);

		await importCard(page, jsonFile({ ...contents, photos: [] }));

		await expect(backupSection(page).getByRole('alert')).toContainText('This card file is damaged');
		await expect(page.getByRole('dialog', { name: 'Replace your card?' })).toBeHidden();
	});

	test('a card file from a newer version of the app is refused', async ({ page }) => {
		await importCard(page, jsonFile({ app: 'hobby-bingo', cards: [], formatVersion: 99, photos: [] }));

		await expect(backupSection(page).getByRole('alert')).toContainText('newer version of Hobby Bingo');
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('a card file with no card in it is refused', async ({ page }) => {
		await importCard(page, jsonFile({ app: 'hobby-bingo', cards: [], exportedAt: IN_THE_YEAR.toISOString(), formatVersion: 1, photos: [] }));

		await expect(backupSection(page).getByRole('alert')).toContainText('This card file holds no card');
	});

	test('importing a good file after a refused one clears the message', async ({ page }) => {
		await makeFirstCard(page);
		const { file } = await exportCard(page);
		await importCard(page, jsonFile({ app: 'other-app' }));
		await expect(backupSection(page).getByRole('alert')).toBeVisible();

		await importCard(page, file);
		await confirmReplace(page);

		await expect(backupSection(page).getByRole('alert')).toBeHidden();
		await expect(backupSection(page).getByRole('status')).toContainText('Your card has been imported.');
	});
});

/**
 * Finds the section that backs up and imports cards.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The section.
 */
function backupSection(page) {
	return page.getByRole('region', { name: 'Back up or share your card' });
}

/**
 * Deletes every saved photo, leaving the card that uses them, as if the browser had lost them.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function deleteSavedPhotos(page) {
	await page.evaluate(() => new Promise((resolve, reject) => {
		const request = indexedDB.open('hobby-bingo');

		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			const database = request.result;
			const transaction = database.transaction('photos', 'readwrite');

			transaction.objectStore('photos').clear();
			transaction.oncomplete = () => {
				database.close();
				resolve();
			};
			transaction.onerror = () => reject(transaction.error);
		};
	}));
}

/**
 * Presses Export card and reads the card file it downloads.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @returns {Promise<{contents: object, download: import('@playwright/test').Download, file: object}>} The parsed
 *     file, the download, and the file ready to choose for an import.
 */
async function exportCard(page) {
	const downloading = page.waitForEvent('download');

	await press(backupSection(page).getByRole('button', { name: 'Export card' }));

	const download = await downloading;
	const buffer = await readFile(await download.path());

	return { contents: JSON.parse(buffer.toString('utf8')), download, file: { buffer, mimeType: 'application/json', name: download.suggestedFilename() } };
}

/**
 * Presses Import card and picks a file.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The file to pick.
 */
async function importCard(page, file) {
	const picker = page.waitForEvent('filechooser');

	await press(backupSection(page).getByRole('button', { name: 'Import card' }));
	await (await picker).setFiles(file);
}

/**
 * Makes a file holding some JSON, ready to choose.
 * @param {object} value - What the file holds.
 * @returns {{buffer: Buffer, mimeType: string, name: string}} The file.
 */
function jsonFile(value) {
	return { buffer: Buffer.from(JSON.stringify(value)), mimeType: 'application/json', name: 'card.json' };
}

/**
 * Opens the app in a second browser context with storage of its own, standing in for another device or person.
 * @param {import('@playwright/test').Browser} browser - The test's browser.
 * @returns {Promise<import('@playwright/test').Page>} The app page on the other device. Close its context afterwards.
 */
async function openOtherDevice(browser) {
	const { hasTouch, viewport } = test.info().project.use;
	const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, hasTouch, viewport });
	const page = await context.newPage();

	await page.clock.setFixedTime(IN_THE_YEAR);
	await page.goto('./');

	return page;
}
