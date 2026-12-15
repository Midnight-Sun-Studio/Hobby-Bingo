/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark.spec.js
 * Description: Browser tests for a card's watermark: adding one while making a card, and adding, changing or removing it later.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { applyWatermark, confirmReplace } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { press } from './press.js';

const DAMAGED_PNG = { buffer: Buffer.from('not really an image'), mimeType: 'image/png', name: 'damaged.png' };
const NO_IMAGE_MESSAGE = 'Choose an image first.';
const TEXT_FILE = { buffer: Buffer.from('some notes'), mimeType: 'text/plain', name: 'notes.txt' };
const UNREADABLE_MESSAGE = 'This image could not be opened. Choose another one.';
const WRONG_TYPE_MESSAGE = 'Choose a JPEG, PNG or WebP image.';

test.describe('watermark when making a card', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('./');
	});

	test('a card made without an image has no watermark', async ({ page }) => {
		await makeCard(page);

		await expect(watermark(page)).toBeHidden();
	});

	test('a card made with an image shows it as the watermark', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);

		await expectWatermarkWidth(page, 40);
	});

	test('the watermark is centred on the grid', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);
		await expect(watermark(page)).toBeVisible();

		const grid = centreOf(await page.locator('.bingo-card-grid').boundingBox());
		const image = centreOf(await watermark(page).boundingBox());

		expect(Math.abs(grid.x - image.x)).toBeLessThanOrEqual(1);
		expect(Math.abs(grid.y - image.y)).toBeLessThanOrEqual(1);
	});

	test('the watermark takes up the same space whatever the size of the image', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page, { height: 20, width: 20 }));
		await makeCard(page);
		await expectWatermarkWidth(page, 20);
		const small = await watermark(page).boundingBox();

		await applyWatermark(page, 'Change watermark', await pngFile(page, { height: 900, width: 1600 }));
		await expectWatermarkWidth(page, 1000);
		const large = await watermark(page).boundingBox();

		expect(large.width).toBeCloseTo(small.width, 0);
		expect(large.height).toBeCloseTo(small.height, 0);
	});

	test('the watermark is drawn over the square but behind its goal', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);
		await expect(watermark(page)).toBeVisible();

		expect(await layersAtCentreSquare(page)).toEqual(['card-square-goal', 'card-watermark', 'card-square']);
	});

	test('a file that is not an image is refused and no card is made', async ({ page }) => {
		await formImage(page).setInputFiles(TEXT_FILE);
		await makeCard(page);

		await expect(formImage(page)).toHaveAccessibleDescription(new RegExp(WRONG_TYPE_MESSAGE));
		await expect(formImage(page)).toBeFocused();
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('an image that cannot be opened is refused and no card is made', async ({ page }) => {
		await formImage(page).setInputFiles(DAMAGED_PNG);
		await makeCard(page);

		await expect(formImage(page)).toHaveAccessibleDescription(new RegExp(UNREADABLE_MESSAGE));
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('a blank title and a bad image are both reported at once', async ({ page }) => {
		await page.getByLabel('Title').fill('');
		await formImage(page).setInputFiles(TEXT_FILE);
		await makeCard(page);

		await expect(page.getByText('Enter a title for your card.')).toBeVisible();
		await expect(page.getByText(WRONG_TYPE_MESSAGE)).toBeVisible();
		await expect(page.getByLabel('Title')).toBeFocused();
	});

	test('a chosen image can be cleared before the card is made', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await press(page.getByRole('button', { name: 'Clear image' }));
		await makeCard(page);

		await expect(cardSquares(page)).toHaveCount(25);
		await expect(watermark(page)).toBeHidden();
	});

	test('clearing the image also clears its error', async ({ page }) => {
		await formImage(page).setInputFiles(TEXT_FILE);
		await makeCard(page);
		await expect(page.getByText(WRONG_TYPE_MESSAGE)).toBeVisible();

		await press(page.getByRole('button', { name: 'Clear image' }));

		await expect(page.getByText(WRONG_TYPE_MESSAGE)).toBeHidden();
	});

	test('clearing the image leaves the other messages in place', async ({ page }) => {
		await page.getByLabel('Title').fill('');
		await formImage(page).setInputFiles(TEXT_FILE);
		await makeCard(page);
		await expect(page.getByText('Enter a title for your card.')).toBeVisible();

		await press(page.getByRole('button', { name: 'Clear image' }));

		await expect(page.getByText('Enter a title for your card.')).toBeVisible();
	});

	test('the Clear image button only shows while an image is chosen', async ({ page }) => {
		const clearEl = page.getByRole('button', { name: 'Clear image' });

		await expect(clearEl).toBeHidden();
		await formImage(page).setInputFiles(await pngFile(page));
		await expect(clearEl).toBeVisible();
		await press(clearEl);
		await expect(clearEl).toBeHidden();
	});

	test('a new card without an image does not keep the last card\'s watermark', async ({ page }) => {
		await makeCard(page);
		await applyWatermark(page, 'Add watermark', await pngFile(page));
		await expect(watermark(page)).toBeVisible();

		await press(watermarkButton(page, 'Clear image'));
		await makeCard(page);
		await confirmReplace(page);

		await expect(watermark(page)).toBeHidden();
		await expect(watermarkButton(page, 'Add watermark')).toBeVisible();
	});

	test('pressing Make card again while an image is still opening makes only the newest card', async ({ page }) => {
		await holdFirstImage(page);
		await page.getByLabel('Title').fill('First card');
		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);

		await page.getByLabel('Title').fill('Second card');
		await press(page.getByRole('button', { name: 'Clear image' }));
		await makeCard(page);
		await expect(cardTitle(page)).toContainText('Second card');
		await releaseFirstImage(page);

		await expect(cardTitle(page)).toContainText('Second card');
		await expect(watermark(page)).toBeHidden();
	});

	test('the buttons that change a card\'s watermark do not show before there is a card', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));

		await expect(watermarkButton(page, 'Clear image')).toBeVisible();
		await expect(page.getByRole('button', { name: /(Add|Change|Remove) watermark/ })).toHaveCount(0);
	});

	test('a card made with an image offers Change watermark and Remove watermark', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);

		await expect(watermarkButton(page, 'Change watermark')).toBeVisible();
		await expect(watermarkButton(page, 'Remove watermark')).toBeVisible();
		await expect(watermarkButton(page, 'Add watermark')).toBeHidden();
	});

	test('adding a watermark sends nothing off the device', async ({ page }) => {
		const requests = [];
		page.on('request', (request) => requests.push(request.url()));

		await formImage(page).setInputFiles(await pngFile(page));
		await makeCard(page);
		await expect(watermark(page)).toBeVisible();

		// The browser reads the image through blob: and data: addresses, which never leave the page.
		expect(requests.filter((url) => !url.startsWith('blob:') && !url.startsWith('data:'))).toEqual([]);
	});
});

test.describe('watermark on a card already made', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('./');
		await makeCard(page);
		await expect(cardSquares(page)).toHaveCount(25);
	});

	test('a watermark can be added without changing the squares', async ({ page }) => {
		const goals = await cardSquares(page).allTextContents();

		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await expect(watermark(page)).toBeVisible();
		await expect(cardSquares(page)).toHaveText(goals);
	});

	test('the card section holds no controls apart from its squares', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));
		await expect(watermark(page)).toBeVisible();

		await expect(page.locator('.bingo-card').locator('button, input')).toHaveCount(25);
	});

	test('choosing an image leaves the card alone until Add watermark is pressed', async ({ page }) => {
		await formImage(page).setInputFiles(await pngFile(page));
		await expect(watermarkButton(page, 'Clear image')).toBeVisible();

		await expect(watermark(page)).toBeHidden();
	});

	test('adding a watermark moves to the card, so the change is seen', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await expect(watermark(page)).toBeVisible();
		await expect(cardTitle(page)).toBeFocused();
	});

	test('pressing Add watermark with no image chosen asks for one', async ({ page }) => {
		await press(watermarkButton(page, 'Add watermark'));

		await expect(formImage(page)).toHaveAccessibleDescription(new RegExp(NO_IMAGE_MESSAGE));
		await expect(formImage(page)).toBeFocused();
		await expect(watermark(page)).toBeHidden();
	});

	test('pressing Change watermark with no image chosen keeps the watermark', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));
		await press(watermarkButton(page, 'Clear image'));

		await press(watermarkButton(page, 'Change watermark'));

		await expect(page.getByText(NO_IMAGE_MESSAGE)).toBeVisible();
		await expectWatermarkWidth(page, 40);
	});

	test('choosing an image clears the message that asked for one', async ({ page }) => {
		await press(watermarkButton(page, 'Add watermark'));
		await expect(page.getByText(NO_IMAGE_MESSAGE)).toBeVisible();

		await formImage(page).setInputFiles(await pngFile(page));

		await expect(page.getByText(NO_IMAGE_MESSAGE)).toBeHidden();
	});

	test('the watermark can be changed without changing the squares', async ({ page }) => {
		const goals = await cardSquares(page).allTextContents();
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await applyWatermark(page, 'Change watermark', await pngFile(page, { height: 30, width: 70 }));

		await expectWatermarkWidth(page, 70);
		await expect(cardSquares(page)).toHaveText(goals);
	});

	test('removing the watermark asks first', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await press(watermarkButton(page, 'Remove watermark'));

		await expect(page.getByRole('dialog', { name: 'Remove the watermark?' })).toBeVisible();
		await expect(watermark(page)).toBeVisible();
	});

	test('confirming removes the watermark without changing the squares', async ({ page }) => {
		const goals = await cardSquares(page).allTextContents();
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await removeWatermark(page);

		await expect(watermark(page)).toBeHidden();
		await expect(cardSquares(page)).toHaveText(goals);
	});

	test('removing the watermark moves focus to the Add watermark button', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await removeWatermark(page);

		await expect(watermarkButton(page, 'Add watermark')).toBeFocused();
	});

	test('choosing to keep the watermark leaves it on the card', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await press(watermarkButton(page, 'Remove watermark'));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Keep watermark' }));

		await expect(page.getByRole('dialog')).toBeHidden();
		await expect(watermark(page)).toBeVisible();
	});

	test('closing the question with Escape keeps the watermark, even after an earlier one was removed', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));
		await removeWatermark(page);
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await press(watermarkButton(page, 'Remove watermark'));
		await expect(page.getByRole('dialog')).toBeVisible();
		await page.keyboard.press('Escape');

		await expect(page.getByRole('dialog')).toBeHidden();
		await expect(watermark(page)).toBeVisible();
	});

	test('a removed image can be added again', async ({ page }) => {
		const file = await pngFile(page);
		await applyWatermark(page, 'Add watermark', file);
		await removeWatermark(page);

		await applyWatermark(page, 'Add watermark', file);

		await expect(watermark(page)).toBeVisible();
	});

	test('the Remove watermark button only shows when the card has a watermark', async ({ page }) => {
		await expect(watermarkButton(page, 'Remove watermark')).toBeHidden();

		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await expect(watermarkButton(page, 'Remove watermark')).toBeVisible();
	});

	test('a file that cannot be used shows a message and keeps the watermark', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));
		await expectWatermarkWidth(page, 40);

		await applyWatermark(page, 'Change watermark', DAMAGED_PNG);

		await expect(formImage(page)).toHaveAccessibleDescription(new RegExp(UNREADABLE_MESSAGE));
		await expect(formImage(page)).toBeFocused();
		await expectWatermarkWidth(page, 40);
	});

	test('choosing a good image clears the message about the last one', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', TEXT_FILE);
		await expect(page.getByText(WRONG_TYPE_MESSAGE)).toBeVisible();

		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await expect(watermark(page)).toBeVisible();
		await expect(page.getByText(WRONG_TYPE_MESSAGE)).toBeHidden();
	});

	test('the newest image chosen is kept when an earlier one is slower to open', async ({ page }) => {
		await holdFirstImage(page);
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await applyWatermark(page, 'Add watermark', await pngFile(page, { height: 30, width: 70 }));
		await expectWatermarkWidth(page, 70);
		await releaseFirstImage(page);

		await expectWatermarkWidth(page, 70);
	});

	test('an image still opening when a new card is made is not put on the new card', async ({ page }) => {
		await holdFirstImage(page);
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		await press(watermarkButton(page, 'Clear image'));
		await page.getByLabel('Title').fill('Second card');
		await makeCard(page);
		await confirmReplace(page);
		await expect(cardTitle(page)).toContainText('Second card');
		await releaseFirstImage(page);

		await expect(watermark(page)).toBeHidden();
	});

	test('the watermark buttons are at least 44 pixels high, so they are easy to tap', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await pngFile(page));

		for (const name of ['Clear image', 'Change watermark', 'Remove watermark']) {
			expect((await watermarkButton(page, name).boundingBox()).height, name).toBeGreaterThanOrEqual(44);
		}
	});
});

/**
 * Finds the title of the card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The card's heading.
 */
function cardTitle(page) {
	return page.locator('.bingo-card-title');
}

/**
 * Finds the middle of a box on the page.
 * @param {{height: number, width: number, x: number, y: number}} box - The box.
 * @returns {{x: number, y: number}} Its middle point.
 */
function centreOf({ height, width, x, y }) {
	return { x: x + (width / 2), y: y + (height / 2) };
}

/**
 * Waits until the watermark shows an image of a given width, which tells one test image from another.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} width - The saved image's width in pixels, which is at most 1,000.
 */
async function expectWatermarkWidth(page, width) {
	await expect(watermark(page)).toBeVisible();
	await expect(watermark(page)).toHaveJSProperty('naturalWidth', width);
}

/**
 * Finds the watermark image box in the Make a card form.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The file input.
 */
function formImage(page) {
	return page.getByLabel('Watermark image');
}

/**
 * Makes the next image the app opens wait until releaseFirstImage is called, like a very large photo on a slow phone.
 * Images opened after it are not held up.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function holdFirstImage(page) {
	await page.evaluate(() => {
		const decode = Image.prototype.decode;
		const released = new Promise((resolve) => {
			document.addEventListener('release-first-image', resolve, { once: true });
		});

		Image.prototype.decode = async function decodeHeld() {
			Image.prototype.decode = decode;
			await decode.call(this);
			await released;
		};
	});
}

/**
 * Lists what is drawn at the middle of the centre square, from the top layer down.
 * @param {import('@playwright/test').Page} page - The app page, showing a card with a watermark.
 * @returns {Promise<string[]>} The class name of the goal, the watermark and the square, in the order they are stacked.
 */
async function layersAtCentreSquare(page) {
	await cardSquares(page).nth(12).scrollIntoViewIfNeeded();

	return cardSquares(page).nth(12).evaluate((squareEl) => {
		const { height, left, top, width } = squareEl.getBoundingClientRect();

		// The watermark ignores the pointer, so it must accept it for a moment to be listed.
		document.querySelector('.card-watermark').style.pointerEvents = 'auto';

		return document.elementsFromPoint(left + (width / 2), top + (height / 2))
			.map((el) => el.className)
			.filter((className) => className.startsWith('card-square') || className === 'card-watermark');
	});
}

/**
 * Presses Make card, leaving the form's starting title and year as they are.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function makeCard(page) {
	await press(page.getByRole('button', { name: 'Make card' }));
}

/**
 * Draws a plain PNG image to use as a watermark.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas draws the image.
 * @param {object} [size] - The image's size in pixels.
 * @param {number} [size.height] - Its height.
 * @param {number} [size.width] - Its width.
 * @returns {Promise<{buffer: Buffer, mimeType: string, name: string}>} The file, ready to choose.
 */
async function pngFile(page, { height = 40, width = 40 } = {}) {
	const dataUrl = await page.evaluate((size) => {
		const canvasEl = document.createElement('canvas');

		canvasEl.width = size.width;
		canvasEl.height = size.height;
		canvasEl.getContext('2d').fillRect(0, 0, size.width, size.height);

		return canvasEl.toDataURL('image/png');
	}, { height, width });

	return { buffer: Buffer.from(dataUrl.split(',')[1], 'base64'), mimeType: 'image/png', name: 'watermark.png' };
}

/**
 * Lets the image held by holdFirstImage finish opening, and waits for the app to act on it.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function releaseFirstImage(page) {
	await page.evaluate(async () => {
		document.dispatchEvent(new Event('release-first-image'));
		// The app acts on the image in the same turn of the event loop, so one later turn is enough.
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
	});
}

/**
 * Presses Remove watermark and confirms it.
 * @param {import('@playwright/test').Page} page - The app page, showing a card with a watermark.
 */
async function removeWatermark(page) {
	await press(watermarkButton(page, 'Remove watermark'));
	await press(page.getByRole('dialog').getByRole('button', { name: 'Remove watermark' }));
}

/**
 * Finds the watermark on the card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The watermark image, which is decorative and so has no role or name.
 */
function watermark(page) {
	return page.locator('.card-watermark');
}

/**
 * Finds a button under the form's Watermark image box, leaving out the ones in the dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The button's text.
 * @returns {import('@playwright/test').Locator} The button.
 */
function watermarkButton(page, name) {
	return page.locator('.card-form').getByRole('button', { name });
}
