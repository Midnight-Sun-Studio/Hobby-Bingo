/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        download-card.spec.js
 * Description: Browser tests for downloading the card as an image, blank or with its progress.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import {
	applyWatermark, choosePhoto, crossOff, makeFirstCard, makerField, openSection, openSquare, pressMakeCard, pressOnSlider, usePhoto,
} from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { downloadName } from './download-name.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';
import { watchRequests } from './watch-requests.js';

// BANNER_EDGE, MIDDLE, ON_CROSS and TOP_EDGE are places in a square, as shares of its width and height.
const BANNER_EDGE = { x: 0.03, y: 0.95 };
const BLANK_BUTTON = 'Download blank card';
const CARD_BUTTON = 'Download card';
// Where the grid is in the image, in pixels: the space round it, a square's width, and the distance between two squares.
const GRID = { margin: 60, square: 440, step: 460, width: 2280 };
const MIDDLE = { x: 0.5, y: 0.5 };
const MISSING_MESSAGE = 'At least one of your photos, or your watermark, could not be opened';
const NOW = new Date('2027-03-10T12:00:00');
const ON_CROSS = { x: 0.1, y: 0.1 };
const TOP_EDGE = { x: 0.5, y: 0.03 };

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
});

test.describe('the download buttons', () => {
	test('the download buttons only show once there is a card', async ({ page }) => {
		await expect(downloadButton(page, CARD_BUTTON)).toBeHidden();
		await expect(downloadButton(page, BLANK_BUTTON)).toBeHidden();

		await makeFirstCard(page);

		await expect(downloadButton(page, CARD_BUTTON)).toBeVisible();
		await expect(downloadButton(page, BLANK_BUTTON)).toBeVisible();
	});

	test('the download buttons are at least 44 pixels high, so they are easy to tap', async ({ page }) => {
		await makeFirstCard(page);

		for (const name of [BLANK_BUTTON, CARD_BUTTON]) {
			expect((await downloadButton(page, name).boundingBox()).height, name).toBeGreaterThanOrEqual(44);
		}
	});

	test('a card can be downloaded with the keyboard alone', async ({ page }) => {
		await makeFirstCard(page);
		const downloading = page.waitForEvent('download');

		await downloadButton(page, CARD_BUTTON).focus();
		await page.keyboard.press('Enter');

		expect(downloadName(await downloading)).toBe('My Hobby Bingo 2027.png');
		await expect(downloadButton(page, CARD_BUTTON)).toBeFocused();
	});
});

test.describe('the downloaded file', () => {
	test('the blank card downloads as a PNG named after the card, 2,400 pixels wide', async ({ page }) => {
		await makeFirstCard(page);

		const image = await download(page, BLANK_BUTTON);

		expect(image.name).toBe('My Hobby Bingo 2027 blank.png');
		expect(image.width).toBe(2400);
		expect(image.height).toBeGreaterThan(2400);
		expect(image.height).toBeLessThan(3000);
	});

	test('the card with progress downloads as a PNG named after the card, 2,400 pixels wide', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 3);

		const image = await download(page, CARD_BUTTON);

		expect(image.name).toBe('My Hobby Bingo 2027.png');
		expect(image.width).toBe(2400);
		expect(image.height).toBeGreaterThan(2400);
		expect(image.height).toBeLessThan(3000);
	});

	test('characters a device may refuse are left out of the file name', async ({ page }) => {
		await makerField(page, 'Title').fill('Tanks / Planes: "the pile"?');
		await makeFirstCard(page);

		expect((await download(page, CARD_BUTTON)).name).toBe('Tanks Planes the pile 2027.png');
	});

	test('a message names the file once it is ready', async ({ page }) => {
		await makeFirstCard(page);

		await download(page, BLANK_BUTTON);

		await expect(downloads(page).getByRole('status')).toContainText('My Hobby Bingo 2027 blank.png');
	});

	test('a card opened after a reload downloads with its photo', async ({ page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 3);
		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);

		const image = await download(page, CARD_BUTTON);

		expect(strongest(await colourAt(page, image, 3, MIDDLE))).toBe('green');
	});

	test('both images download with no connection, and send nothing off the device', async ({ context, page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 3);
		const requests = watchRequests(page);
		await context.setOffline(true);

		expect((await download(page, BLANK_BUTTON)).width).toBe(2400);
		expect((await download(page, CARD_BUTTON)).width).toBe(2400);
		expect(requests.map((request) => request.url())).toEqual([]);
	});
});

test.describe('the messages', () => {
	test('pressing again while a picture is being made does not make a second one', async ({ page }) => {
		await makeFirstCard(page);
		await holdImages(page);
		const names = [];
		page.on('download', (file) => names.push(downloadName(file)));
		// Playwright's Chromium can put off making an image for several seconds, so this waits for the file before reading the message.
		const downloading = page.waitForEvent('download');

		await press(downloadButton(page, CARD_BUTTON));
		await expect(downloads(page).getByRole('status')).toHaveText('Making your picture…');
		await press(downloadButton(page, CARD_BUTTON));
		await press(downloadButton(page, BLANK_BUTTON));
		await releaseImages(page);
		await downloading;
		await expect(downloads(page).getByRole('status')).toContainText('ready');
		// A download that works now shows that the button is not stuck, and comes after any extra ones would have.
		await download(page, BLANK_BUTTON);

		expect(names).toEqual(['My Hobby Bingo 2027.png', 'My Hobby Bingo 2027 blank.png']);
	});

	test('making a new card clears the message about the last card\'s picture', async ({ page }) => {
		await makeFirstCard(page);
		await download(page, CARD_BUTTON);
		await expect(downloads(page).getByRole('status')).toContainText('ready');

		await pressMakeCard(page);

		await expect(downloads(page).getByRole('status')).toBeEmpty();
	});

	test('marking a square clears the message, because the picture is out of date', async ({ page }) => {
		await makeFirstCard(page);
		await download(page, CARD_BUTTON);
		await expect(downloads(page).getByRole('status')).toContainText('ready');

		await crossOff(page, 3);

		await expect(downloads(page).getByRole('status')).toBeEmpty();
	});

	test('changing the watermark clears the message, because the picture is out of date', async ({ page }) => {
		await makeFirstCard(page);
		await download(page, CARD_BUTTON);
		await expect(downloads(page).getByRole('status')).toContainText('ready');

		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(page.locator('.card-watermark')).toBeVisible();

		await expect(downloads(page).getByRole('status')).toBeEmpty();
	});

	test('a picture is not called ready when the card changed while it was being made', async ({ page }) => {
		await makeFirstCard(page);
		await holdImages(page);
		const downloading = page.waitForEvent('download');
		await press(downloadButton(page, CARD_BUTTON));
		await expect(downloads(page).getByRole('status')).toHaveText('Making your picture…');

		await crossOff(page, 3);
		await releaseImages(page);
		await downloading;

		await expect(downloads(page).getByRole('status')).toBeEmpty();
	});
});

test.describe('what the images show', () => {
	test('a crossed-off square shows its cross and date banner on the card, and neither on the blank card', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 3);
		const accent = await themeColour(page, '.square-date-banner:visible', 'backgroundColor');
		const surface = await themeColour(page, '.card-square', 'backgroundColor');

		const card = await download(page, CARD_BUTTON);
		const blank = await download(page, BLANK_BUTTON);

		expect(await colourAt(page, card, 3, BANNER_EDGE)).toEqual(accent);
		expect(await colourAt(page, card, 3, ON_CROSS)).not.toEqual(surface);
		expect(await colourAt(page, blank, 3, BANNER_EDGE)).toEqual(surface);
		expect(await colourAt(page, blank, 3, ON_CROSS)).toEqual(surface);
	});

	test('a photo shows on the card and not on the blank card', async ({ page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 3);
		const surface = await themeColour(page, '.card-square', 'backgroundColor');

		const card = await download(page, CARD_BUTTON);
		const blank = await download(page, BLANK_BUTTON);

		expect(strongest(await colourAt(page, card, 3, TOP_EDGE))).toBe('green');
		expect(await colourAt(page, blank, 3, TOP_EDGE)).toEqual(surface);
	});

	test('a photo kept whole is not stretched, and has the square\'s own colour beside it', async ({ page }) => {
		await makeFirstCard(page);
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);
		const surface = await themeColour(page, '.card-square', 'backgroundColor');

		const card = await download(page, CARD_BUTTON);

		// The photo is three times as wide as it is high, so it crosses the middle of the space above the banner.
		expect(strongest(await colourAt(page, card, 3, { x: 0.1, y: 0.43 }))).toBe('red');
		expect(strongest(await colourAt(page, card, 3, { x: 0.9, y: 0.43 }))).toBe('blue');
		expect(await colourAt(page, card, 3, { x: 0.5, y: 0.15 })).toEqual(surface);
	});

	test('the watermark shows faintly on both images', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page, { height: 300 }));
		await expect(page.locator('.card-watermark')).toBeVisible();
		const [red, green, blue] = await themeColour(page, '.card-square', 'backgroundColor');
		// The middle stripe is pure green, drawn at a quarter strength over the square.
		const expected = [red * 0.75, (green * 0.75) + (255 * 0.25), blue * 0.75];

		for (const name of [CARD_BUTTON, BLANK_BUTTON]) {
			const colour = await colourAt(page, await download(page, name), 12, TOP_EDGE);

			colour.forEach((channel, index) => expect(Math.abs(channel - expected[index]), name).toBeLessThanOrEqual(3));
		}
	});

	test('the images use the size and transparency chosen for the watermark', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page, { height: 300 }));
		await expect(page.locator('.card-watermark')).toBeVisible();
		await openSection(page, 'Make a card');
		await press(page.getByRole('button', { name: 'Adjust watermark' }));
		await page.getByRole('slider', { name: 'Size' }).press('Home');
		await page.getByRole('slider', { name: 'Transparency' }).press('Home');
		await press(page.getByRole('button', { name: 'Save changes' }));
		await expect(page.getByRole('dialog')).toBeHidden();
		const surface = await themeColour(page, '.card-square', 'backgroundColor');
		// The smallest watermark is a fifth of the grid wide, so it only covers the centre square, at half strength.
		const expected = [surface[0] * 0.5, (surface[1] * 0.5) + (255 * 0.5), surface[2] * 0.5];

		for (const name of [CARD_BUTTON, BLANK_BUTTON]) {
			const image = await download(page, name);
			const colour = await colourAt(page, image, 12, TOP_EDGE);

			colour.forEach((channel, index) => expect(Math.abs(channel - expected[index]), name).toBeLessThanOrEqual(3));
			expect(await colourAt(page, image, 7, TOP_EDGE), name).toEqual(surface);
		}
	});

	test('goals over a solid watermark are outlined in the images, as on the page', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page, { height: 300 }));
		await expect(page.locator('.card-watermark')).toBeVisible();
		const surface = await themeColour(page, '.card-square', 'backgroundColor');
		// The watermark covers the whole centre square, so only an outline can show the square's own colour there.
		expect(await countPixels(page, await download(page, CARD_BUTTON), 12, surface)).toBeLessThan(50);

		await press(page.getByRole('button', { name: 'Adjust watermark' }));
		await page.getByRole('slider', { name: 'Transparency' }).press('Home');
		await press(page.getByRole('button', { name: 'Save changes' }));
		await expect(page.getByRole('dialog')).toBeHidden();

		for (const name of [CARD_BUTTON, BLANK_BUTTON]) {
			expect(await countPixels(page, await download(page, name), 12, surface), name).toBeGreaterThan(500);
		}
	});

	test('a photo covers the watermark', async ({ page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 12);
		const before = await colourAt(page, await download(page, CARD_BUTTON), 12, TOP_EDGE);

		await applyWatermark(page, 'Add watermark', await stripedImage(page, { height: 300 }));
		await expect(page.locator('.card-watermark')).toBeVisible();

		expect(await colourAt(page, await download(page, CARD_BUTTON), 12, TOP_EDGE)).toEqual(before);
	});

	test('downloading the blank card leaves the progress on the card', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 3);

		await download(page, BLANK_BUTTON);

		await expect(cardSquares(page).nth(3).locator('.square-date-banner')).toBeVisible();
		await page.reload();
		await expect(cardSquares(page).nth(3).locator('.square-date-banner')).toBeVisible();
	});

	for (const theme of ['Light', 'Dark']) {
		test(`the image uses the ${theme.toLowerCase()} theme when the page does, also with reduced motion`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await press(page.getByRole('radio', { name: theme }));
			await makeFirstCard(page);

			const image = await download(page, BLANK_BUTTON);

			expect(await colourAt(page, image, 0, { x: -0.07, y: 0.5 })).toEqual(await themeColour(page, 'body', 'backgroundColor'));
			expect(await colourAt(page, image, 0, TOP_EDGE)).toEqual(await themeColour(page, '.card-square', 'backgroundColor'));
		});
	}
});

test.describe('when an image cannot be made', () => {
	test('a message says so, and goes away when the next try works', async ({ page }) => {
		await makeFirstCard(page);
		await page.evaluate(() => {
			const { toBlob } = HTMLCanvasElement.prototype;

			// A browser with no memory left gives no image. The next try works.
			HTMLCanvasElement.prototype.toBlob = (giveBlob) => {
				HTMLCanvasElement.prototype.toBlob = toBlob;
				giveBlob(null);
			};
		});

		await press(downloadButton(page, CARD_BUTTON));
		await expect(downloads(page).getByRole('alert')).toContainText('could not be made');
		await expect(downloads(page).getByRole('status')).toBeEmpty();

		await download(page, CARD_BUTTON);
		await expect(downloads(page).getByRole('alert')).toBeHidden();
	});

	test('a photo that can no longer be opened is left out, and a message says so', async ({ page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 3);
		await page.evaluate(() => {
			Image.prototype.decode = () => Promise.reject(new DOMException('Damaged', 'EncodingError'));
		});

		const image = await download(page, CARD_BUTTON);

		expect(image.width).toBe(2400);
		await expect(downloads(page).getByRole('alert')).toContainText(MISSING_MESSAGE);
	});

	test('the same message covers several photos that can no longer be opened', async ({ page }) => {
		await makeFirstCard(page);
		await addStripedPhoto(page, 3);
		await addStripedPhoto(page, 4);
		await page.evaluate(() => {
			Image.prototype.decode = () => Promise.reject(new DOMException('Damaged', 'EncodingError'));
		});

		await download(page, CARD_BUTTON);

		await expect(downloads(page).getByRole('alert')).toContainText(MISSING_MESSAGE);
	});
});

/**
 * Adds a striped photo to a square, cropped to its green middle stripe.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 */
async function addStripedPhoto(page, index) {
	await openSquare(page, index);
	await choosePhoto(page, await stripedImage(page));
	await usePhoto(page);
}

/**
 * Reads the colour at a place in one square of a downloaded image.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas reads the image.
 * @param {{buffer: Buffer, height: number}} image - The image, from download.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {{x: number, y: number}} place - The place, as shares of the square's width and height.
 * @returns {Promise<number[]>} The red, green and blue, from 0 to 255.
 */
function colourAt(page, { buffer, height }, index, { x, y }) {
	const left = GRID.margin + ((index % 5) * GRID.step);
	const top = height - GRID.margin - GRID.width + (Math.floor(index / 5) * GRID.step);
	const point = { x: Math.round(left + (x * GRID.square)), y: Math.round(top + (y * GRID.square)) };

	return page.evaluate(async ({ base64, point: { x: pointX, y: pointY } }) => {
		const context = document.createElement('canvas').getContext('2d');
		const imageEl = new Image();

		imageEl.src = `data:image/png;base64,${base64}`;
		await new Promise((resolve, reject) => {
			imageEl.onload = resolve;
			imageEl.onerror = reject;
		});
		context.drawImage(imageEl, -pointX, -pointY);

		return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
	}, { base64: buffer.toString('base64'), point });
}

/**
 * Counts the pixels of one exact colour inside a square of a downloaded image, away from the square's edges.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas reads the image.
 * @param {{buffer: Buffer, height: number}} image - The image.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {number[]} colour - The red, green and blue, from 0 to 255.
 * @returns {Promise<number>} How many there are.
 */
function countPixels(page, { buffer, height }, index, colour) {
	const inset = GRID.square * 0.05;
	const left = GRID.margin + ((index % 5) * GRID.step) + inset;
	const top = height - GRID.margin - GRID.width + (Math.floor(index / 5) * GRID.step) + inset;
	const size = GRID.square - (2 * inset);

	return page.evaluate(async ({ area, base64, wanted }) => {
		const canvasEl = document.createElement('canvas');
		const imageEl = new Image();

		imageEl.src = `data:image/png;base64,${base64}`;
		await new Promise((resolve, reject) => {
			imageEl.onload = resolve;
			imageEl.onerror = reject;
		});
		canvasEl.width = area.size;
		canvasEl.height = area.size;

		const context = canvasEl.getContext('2d');

		context.drawImage(imageEl, -area.left, -area.top);

		const { data } = context.getImageData(0, 0, area.size, area.size);
		let count = 0;

		for (let start = 0; start < data.length; start += 4) {
			count += wanted.every((channel, offset) => data[start + offset] === channel) ? 1 : 0;
		}

		return count;
	}, { area: { left, size, top }, base64: buffer.toString('base64'), wanted: colour });
}

/**
 * Presses a download button and reads the file it gives.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {string} buttonName - BLANK_BUTTON or CARD_BUTTON.
 * @returns {Promise<{buffer: Buffer, height: number, name: string, width: number}>} The PNG file, its name and its size.
 */
async function download(page, buttonName) {
	const downloading = page.waitForEvent('download');

	await press(downloadButton(page, buttonName));

	const file = await downloading;
	const buffer = await readFile(await file.path());

	// Every PNG starts with the same 8 bytes, and has its width and height at bytes 16 and 20.
	expect(buffer.subarray(1, 4).toString('latin1')).toBe('PNG');

	return { buffer, height: buffer.readUInt32BE(20), name: downloadName(file), width: buffer.readUInt32BE(16) };
}

/**
 * Finds one of the download buttons.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - BLANK_BUTTON or CARD_BUTTON.
 * @returns {import('@playwright/test').Locator} The button.
 */
function downloadButton(page, name) {
	return page.getByRole('button', { name });
}

/**
 * Finds the section that holds the download buttons and their messages.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The section.
 */
function downloads(page) {
	return page.getByRole('region', { name: 'Download your card' });
}

/**
 * Makes every image wait until releaseImages is called, as a full card can on a slow phone.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function holdImages(page) {
	await page.evaluate(() => {
		const { toBlob } = HTMLCanvasElement.prototype;
		const released = new Promise((resolve) => {
			document.addEventListener('release-images', resolve, { once: true });
		});

		HTMLCanvasElement.prototype.toBlob = async function toBlobHeld(...options) {
			await released;
			toBlob.apply(this, options);
		};
	});
}

/**
 * Lets the images held by holdImages be made.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function releaseImages(page) {
	await page.evaluate(() => document.dispatchEvent(new Event('release-images')));
}

/**
 * Finds which of red, green and blue is strongest in a colour.
 * @param {number[]} colour - The red, green and blue.
 * @returns {'blue'|'green'|'red'} The strongest.
 */
function strongest(colour) {
	return ['red', 'green', 'blue'][colour.indexOf(Math.max(...colour))];
}

/**
 * Reads a colour the page is showing.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} selector - Finds the element. The first match is used.
 * @param {string} property - The style to read, such as 'backgroundColor'.
 * @returns {Promise<number[]>} The red, green and blue, from 0 to 255.
 */
async function themeColour(page, selector, property) {
	const colour = await page.locator(selector).first().evaluate((el, name) => getComputedStyle(el)[name], property);

	return colour.match(/\d+/g).slice(0, 3).map(Number);
}
