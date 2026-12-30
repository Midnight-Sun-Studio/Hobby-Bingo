/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        save-to-photos.spec.js
 * Description: Browser tests for saving a card's picture through the share sheet on an iPhone. The sheet is a stand-in, because no browser engine here has the real one.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { choosePhoto, crossOff, makeFirstCard, openSquare, usePhoto } from './card-actions.js';
import { BLANK_BUTTON, CARD_BUTTON, downloadButton, downloads, holdImages, releaseImages } from './download-actions.js';
import { downloadName } from './download-name.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
// Playwright's Chromium can put off making an image for several seconds.
const IMAGE_TIMEOUT_MS = 20000;
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const SHEET_OPEN_MESSAGE = 'choose Save Image';
const WINDOWS_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

test.describe('downloading a card on an iPhone', () => {
	test.use({ userAgent: IPHONE_SAFARI });

	for (const [button, name] of [[CARD_BUTTON, 'My Hobby Bingo 2027.png'], [BLANK_BUTTON, 'My Hobby Bingo 2027 blank.png']]) {
		test(`${button} opens the share sheet with the full-size picture, and downloads nothing`, async ({ page }) => {
			const names = await openCard(page, ['open']);

			await makePicture(page, button);

			await expect.poll(() => sharedPictures(page)).toEqual([{ keys: ['files'], name, type: 'image/png', width: 2400 }]);
			await expect(downloads(page).getByRole('status')).toContainText(SHEET_OPEN_MESSAGE);
			expect(names).toEqual([]);
		});
	}

	for (const [action, outcome] of [['saving the picture', 'done'], ['closing the share sheet', 'AbortError']]) {
		test(`${action} leaves no message and downloads nothing`, async ({ page }) => {
			const names = await openCard(page, [outcome]);

			await makePicture(page, CARD_BUTTON);

			await expect.poll(async () => (await sharedPictures(page)).length).toBe(1);
			await expect(downloads(page).getByRole('status')).toBeEmpty();
			await expect(downloads(page).getByRole('alert')).toBeHidden();
			await expect(savePictureButton(page)).toBeHidden();
			expect(names).toEqual([]);
		});
	}

	test('a picture that took too long to make opens the share sheet from Save picture', async ({ page }) => {
		const names = await openCard(page, ['NotAllowedError', 'done']);

		await makePicture(page, CARD_BUTTON);
		await expect(downloads(page).getByRole('status')).toContainText('Save picture');
		await press(savePictureButton(page));

		await expect.poll(async () => (await sharedPictures(page)).map(({ name }) => name)).toEqual(['My Hobby Bingo 2027.png', 'My Hobby Bingo 2027.png']);
		await expect(savePictureButton(page)).toBeHidden();
		await expect(downloads(page).getByRole('status')).toBeEmpty();
		expect(names).toEqual([]);
	});

	test('using Save picture from the keyboard moves focus to the button that made the picture', async ({ page }) => {
		await openCard(page, ['NotAllowedError', 'done']);
		await makePicture(page, BLANK_BUTTON);

		await savePictureButton(page).focus();
		await page.keyboard.press('Enter');

		await expect(savePictureButton(page)).toBeHidden();
		await expect(downloadButton(page, BLANK_BUTTON)).toBeFocused();
	});

	test('the picture downloads when Save picture cannot open the share sheet either', async ({ page }) => {
		await openCard(page, ['NotAllowedError', 'NotAllowedError']);
		await makePicture(page, CARD_BUTTON);
		const downloading = page.waitForEvent('download');

		await press(savePictureButton(page));

		expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027.png');
		await expect(savePictureButton(page)).toBeHidden();
	});

	test('the picture downloads when the share sheet fails', async ({ page }) => {
		await openCard(page, ['DataError']);
		const downloading = page.waitForEvent('download');

		await press(downloadButton(page, CARD_BUTTON));

		expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027.png');
		await expect(downloads(page).getByRole('status')).toContainText('ready');
	});

	test('the picture downloads when the browser cannot share files', async ({ page }) => {
		await openCard(page, []);
		await page.evaluate(() => {
			Navigator.prototype.canShare = undefined;
		});
		const downloading = page.waitForEvent('download');

		await press(downloadButton(page, CARD_BUTTON));

		expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027.png');
	});

	test('pressing again while the share sheet is open offers Save picture, and downloads nothing', async ({ page }) => {
		const names = await openCard(page, ['open', 'InvalidStateError']);
		await makePicture(page, CARD_BUTTON);

		await makePicture(page, CARD_BUTTON);

		await expect(savePictureButton(page)).toBeVisible();
		expect(names).toEqual([]);
	});

	test('the picture downloads from Save picture when the browser never says that the share sheet has closed', async ({ page }) => {
		await openCard(page, ['open', 'InvalidStateError', 'InvalidStateError']);
		await makePicture(page, CARD_BUTTON);
		await makePicture(page, BLANK_BUTTON);
		const downloading = page.waitForEvent('download');

		await press(savePictureButton(page));

		expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027 blank.png');
	});

	test('changing the card takes away Save picture, because the picture is out of date', async ({ page }) => {
		await openCard(page, ['NotAllowedError']);
		await makePicture(page, CARD_BUTTON);
		await expect(savePictureButton(page)).toBeVisible();

		await crossOff(page, 3);

		await expect(savePictureButton(page)).toBeHidden();
	});

	test('a picture of a card that changed while it was being made waits for Save picture', async ({ page }) => {
		await openCard(page, ['done']);
		await holdImages(page);
		await press(downloadButton(page, BLANK_BUTTON));
		await expect(downloads(page).getByRole('status')).toHaveText('Making your picture…');

		await crossOff(page, 3);
		await releaseImages(page);

		await expect(downloads(page).getByRole('status')).toContainText('My Hobby Bingo 2027 blank.png', { timeout: IMAGE_TIMEOUT_MS });
		expect(await sharedPictures(page)).toEqual([]);
		await press(savePictureButton(page));
		await expect.poll(async () => (await sharedPictures(page)).map(({ name }) => name)).toEqual(['My Hobby Bingo 2027 blank.png']);
	});

	test('the message about a photo that could not be opened stays after the share sheet closes', async ({ page }) => {
		await openCard(page, ['done']);
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await usePhoto(page);
		await page.evaluate(() => {
			Image.prototype.decode = () => Promise.reject(new DOMException('Damaged', 'EncodingError'));
		});

		await makePicture(page, CARD_BUTTON);

		await expect.poll(async () => (await sharedPictures(page)).length).toBe(1);
		await expect(downloads(page).getByRole('status')).toBeEmpty();
		await expect(downloads(page).getByRole('alert')).toContainText('could not be opened');
	});

	test('a card file still downloads, because it is not a picture', async ({ page }) => {
		await openCard(page, []);
		const downloading = page.waitForEvent('download');

		await press(page.getByRole('button', { name: 'Export card' }));

		expect(downloadName(await downloading)).toMatch(/\.json$/);
		expect(await sharedPictures(page)).toEqual([]);
	});
});

for (const [device, userAgent] of [['an Android phone', ANDROID_CHROME], ['a computer', WINDOWS_EDGE]]) {
	test.describe(`downloading a card on ${device} that can share files`, () => {
		test.use({ userAgent });

		test('the picture downloads without opening a share sheet', async ({ page }) => {
			await openCard(page, []);
			const downloading = page.waitForEvent('download');

			await press(downloadButton(page, CARD_BUTTON));

			expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027.png');
			expect(await sharedPictures(page)).toEqual([]);
		});
	});
}

/**
 * Presses a download button and waits until the picture is made.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {string} buttonName - BLANK_BUTTON or CARD_BUTTON.
 */
async function makePicture(page, buttonName) {
	await press(downloadButton(page, buttonName));
	await expect(downloads(page).getByRole('status')).not.toHaveText('Making your picture…', { timeout: IMAGE_TIMEOUT_MS });
}

/**
 * Opens the app with a stand-in for the share sheet, and makes a card.
 * @param {import('@playwright/test').Page} page - The page.
 * @param {string[]} outcomes - What each use of the share sheet does, in order: 'done' when the user chooses something,
 *     'open' when it never reports closing, or the name of the error the browser gives.
 * @returns {Promise<string[]>} The names of the files downloaded, which grows as they arrive.
 */
async function openCard(page, outcomes) {
	const names = [];

	page.on('download', (file) => names.push(downloadName(file)));
	await page.clock.setFixedTime(new Date('2027-03-10T12:00:00'));
	await page.addInitScript((results) => {
		globalThis.sharedData = [];
		Navigator.prototype.canShare = () => true;
		Navigator.prototype.share = async (data) => {
			const outcome = results[globalThis.sharedData.length];

			globalThis.sharedData.push(data);

			if (outcome === 'open') {
				await new Promise(() => {});
			}

			if (outcome !== 'done') {
				throw new DOMException('Not shared', outcome);
			}
		};
	}, outcomes);
	await page.goto('./');
	await makeFirstCard(page);

	return names;
}

/**
 * Finds the button that opens the share sheet for a picture that is ready.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function savePictureButton(page) {
	return page.getByRole('button', { name: 'Save picture' });
}

/**
 * Describes everything given to the share sheet so far.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<{keys: string[], name: string, type: string, width: number}[]>} What was given each time: the names
 *     of its parts, and the name, type and width of its first file.
 */
function sharedPictures(page) {
	return page.evaluate(() => Promise.all(globalThis.sharedData.map(async (data) => {
		const [file] = data.files;
		// A PNG has its width at byte 16.
		const width = new DataView(await file.arrayBuffer()).getUint32(16);

		return { keys: Object.keys(data), name: file.name, type: file.type, width };
	})));
}
