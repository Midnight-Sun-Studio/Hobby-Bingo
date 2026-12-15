/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        mark-square.spec.js
 * Description: Browser tests for marking squares complete: crossing one off, adding and cropping a photo, and the date banner.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { addExif, buildExif } from '../exif-photo.js';
import { applyWatermark, choosePhoto, confirmReplace, crossOff, makeFirstCard, openSquare, squareDialog } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { heicPhoto, middleColour, stripedImage } from './image-files.js';
import { press } from './press.js';

const DAMAGED_PHOTO = { buffer: Buffer.from('not really a photo'), mimeType: 'image/jpeg', name: 'damaged.jpg' };
const NOW = new Date('2027-03-10T12:00:00');
// Playwright's browsers use US English unless told otherwise, so dates show the month first.
const TODAY_TEXT = 'Mar 10, 2027';

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
	await makeFirstCard(page);
});

test.describe('crossing off a square', () => {
	test('crossing a square shows a cross and today\'s date banner', async ({ page }) => {
		await crossOff(page, 3);

		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
		await expect(banner(page, 3)).toBeVisible();
		await expect(banner(page, 3)).toContainText(TODAY_TEXT);
	});

	test('crossing a square leaves the others incomplete', async ({ page }) => {
		await crossOff(page, 3);

		await expect(page.locator('.square-date-banner:visible')).toHaveCount(1);
	});

	test('the goal on a crossed-off square can still be read', async ({ page }) => {
		const goal = await cardSquares(page).nth(3).locator('.card-square-goal').textContent();

		await crossOff(page, 3);

		await expect(cardSquares(page).nth(3).getByText(goal, { exact: true })).toBeVisible();
	});

	test('a crossed-off square is announced as complete with its date', async ({ page }) => {
		await crossOff(page, 12);

		await expect(squareButton(page, 12)).toHaveAccessibleName(`Any Model Completed ${TODAY_TEXT}`);
	});

	test('a crossed-off square is still crossed off, on the same day, after a reload', async ({ page }) => {
		await crossOff(page, 3);
		await page.clock.setFixedTime(new Date('2027-04-20T12:00:00'));

		await page.reload();

		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
		await expect(banner(page, 3)).toContainText(TODAY_TEXT);
	});

	test('a square can be crossed off with the keyboard alone', async ({ page }) => {
		await squareButton(page, 0).focus();
		await page.keyboard.press('Enter');
		await squareDialog(page).getByRole('button', { name: 'Cross off' }).focus();
		await page.keyboard.press('Enter');

		await expect(squareButton(page, 0)).toHaveAttribute('data-mark', 'cross');
		await expect(squareButton(page, 0)).toBeFocused();
	});

	test('cancelling leaves the square incomplete', async ({ page }) => {
		await openSquare(page, 3);
		await press(squareDialog(page).getByRole('button', { name: 'Cancel' }));

		await expect(squareDialog(page)).toBeHidden();
		await expect(banner(page, 3)).toBeHidden();
	});

	test('the dialog is titled with the square\'s goal', async ({ page }) => {
		await openSquare(page, 12);

		await expect(page.getByRole('dialog', { name: 'Any Model' })).toBeVisible();
	});

	test('a completed square opens to show its date and offers no way to mark it again', async ({ page }) => {
		await crossOff(page, 3);

		await openSquare(page, 3);

		await expect(squareDialog(page)).toContainText(`Completed ${TODAY_TEXT}`);
		await expect(squareDialog(page).getByRole('button')).toHaveText(['Close']);
	});

	test('a mark that cannot be saved shows a message and leaves the square incomplete', async ({ page }) => {
		await page.evaluate(() => {
			IDBObjectStore.prototype.put = () => {
				throw new DOMException('No room', 'QuotaExceededError');
			};
		});

		await openSquare(page, 3);
		await press(squareDialog(page).getByRole('button', { name: 'Cross off' }));

		await expect(squareDialog(page).getByRole('alert')).toContainText('no room left');
		await expect(banner(page, 3)).toBeHidden();
	});

	test('marking a card that was replaced in another tab says so', async ({ context, page }) => {
		const otherTab = await context.newPage();
		await otherTab.goto('./');
		await expect(cardSquares(otherTab)).toHaveCount(25);
		await press(otherTab.getByRole('button', { name: 'Make card' }));
		await confirmReplace(otherTab);
		await expect(otherTab.locator('.bingo-card-title')).toBeFocused();

		await openSquare(page, 3);
		await press(squareDialog(page).getByRole('button', { name: 'Cross off' }));

		await expect(squareDialog(page).getByRole('alert')).toContainText('Reload the page');
	});

	test('every square is at least 44 by 44 pixels, so it is easy to tap', async ({ page }) => {
		const box = await squareButton(page, 0).boundingBox();

		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.height).toBeGreaterThanOrEqual(44);
	});

	test('crossed-off squares fit the narrowest phone with nothing cut off', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });

		for (let index = 0; index < 5; index += 1) {
			await crossOff(page, index);
		}

		const overflow = await page.locator('.square-button').evaluateAll((buttonEls) =>
			buttonEls.flatMap((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]));
		const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

		expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
		expect(pageOverflow).toBeLessThanOrEqual(0);
	});
});

test.describe('adding a photo to a square', () => {
	test('adding a photo marks the square complete', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await expect(photo(page, 3)).toBeVisible();
		await expect(banner(page, 3)).toBeVisible();
	});

	test('a photo is still on its square after a reload', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await page.reload();

		await expect(photo(page, 3)).toBeVisible();
		await expect.poll(() => middleColour(photo(page, 3))).toBe('green');
	});

	test('a photo with no date of its own is dated today', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await expect(banner(page, 3)).toContainText(TODAY_TEXT);
	});

	test('a photo with its own date uses that date', async ({ page }) => {
		await addPhoto(page, 3, await datedPhoto(page));

		await expect(banner(page, 3)).toContainText('Jan 31, 2027');
	});

	test('the date is shown before the photo is saved', async ({ page }) => {
		await openSquare(page, 3);

		await choosePhoto(page, await datedPhoto(page));

		await expect(squareDialog(page)).toContainText('Jan 31, 2027');
	});

	test('the photo covers the watermark', async ({ page }) => {
		const file = await stripedImage(page);
		await applyWatermark(page, 'Add watermark', file);
		await expect(page.locator('.card-watermark')).toBeVisible();
		await addPhoto(page, 12, file);
		await photo(page, 12).scrollIntoViewIfNeeded();

		const topLayer = await photo(page, 12).evaluate((imageEl) => {
			const { height, left, top, width } = imageEl.getBoundingClientRect();

			// The watermark ignores the pointer, so it must accept it for a moment to be found.
			document.querySelector('.card-watermark').style.pointerEvents = 'auto';

			return document.elementsFromPoint(left + (width / 2), top + (height / 3))[0].className;
		});

		expect(topLayer).toBe('square-photo');
	});

	test('a file that is not a photo shows a message and leaves the square incomplete', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, DAMAGED_PHOTO);

		await expect(squareDialog(page).getByRole('alert')).toContainText('could not be opened');
		await press(squareDialog(page).getByRole('button', { name: 'Cancel' }));
		await expect(banner(page, 3)).toBeHidden();
	});

	test('cancelling while cropping saves nothing', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await expect(preview(page)).toBeVisible();
		await press(squareDialog(page).getByRole('button', { name: 'Cancel' }));

		await expect(banner(page, 3)).toBeHidden();
		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);
		await expect(banner(page, 3)).toBeHidden();
	});

	test('a completed photo square opens to show the photo larger', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await openSquare(page, 3);

		await expect(squareDialog(page).getByRole('img')).toBeVisible();
		await expect(squareDialog(page)).toContainText(`Completed ${TODAY_TEXT}`);
	});

	test('a large photo is shrunk to 1,000 pixels', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page, { height: 2400, width: 3000 }));

		await expect(photo(page, 3)).toHaveJSProperty('naturalWidth', 1000);
		await expect(photo(page, 3)).toHaveJSProperty('naturalHeight', 1000);
	});

	test('a small photo is not enlarged', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await expect(photo(page, 3)).toHaveJSProperty('naturalWidth', 100);
	});

	test('the see-through parts of a picture are saved as white, not black', async ({ page }) => {
		const dataUrl = await page.evaluate(() => {
			const canvasEl = document.createElement('canvas');

			canvasEl.width = 50;
			canvasEl.height = 50;

			return canvasEl.toDataURL('image/png');
		});
		await addPhoto(page, 3, { buffer: Buffer.from(dataUrl.split(',')[1], 'base64'), mimeType: 'image/png', name: 'clear.png' });

		const pixel = await photo(page, 3).evaluate(async (imageEl) => {
			const context = document.createElement('canvas').getContext('2d');

			await imageEl.decode();
			context.drawImage(imageEl, 0, 0);

			return [...context.getImageData(5, 5, 1, 1).data];
		});

		expect(pixel).toEqual([255, 255, 255, 255]);
	});

	test('the saved photo holds none of the details the camera wrote', async ({ page }) => {
		await addPhoto(page, 3, await datedPhoto(page));

		const hasDetails = await page.evaluate(async () => {
			const { loadCards, loadPhoto } = await import(new URL('storage/card-storage.js', document.baseURI).href);
			const [card] = await loadCards();
			const { blob } = await loadPhoto(card.squares[3].photoId);

			return new TextDecoder('latin1').decode(await blob.arrayBuffer()).includes('2027:01:31');
		});

		expect(hasDetails).toBe(false);
	});

	test('adding a photo sends nothing off the device', async ({ page }) => {
		const requests = [];
		page.on('request', (request) => requests.push(request.url()));

		await addPhoto(page, 3, await stripedImage(page));

		expect(requests.filter((url) => !url.startsWith('blob:') && !url.startsWith('data:'))).toEqual([]);
	});
});

test.describe('adding an iPhone HEIC photo', () => {
	test('a HEIC photo opens, and is saved as a JPEG every browser can show', async ({ page }) => {
		await addPhoto(page, 3, heicPhoto());

		await expect.poll(() => middleColour(photo(page, 3))).toBe('green');
		expect(await savedPhotoType(page, 3)).toBe('image/jpeg');
	});

	test('a HEIC photo taken on its side is turned the right way up', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, heicPhoto());

		await pressOnSlider(page, 'Up and down', 'Home');
		await usePhoto(page);

		await expect.poll(() => middleColour(photo(page, 3))).toBe('red');
	});

	test('a HEIC photo with its own date uses that date', async ({ page }) => {
		await addPhoto(page, 3, heicPhoto());

		await expect(banner(page, 3)).toContainText('Jan 31, 2027');
	});

	test('a damaged HEIC photo shows a message and leaves the square incomplete', async ({ page }) => {
		const file = heicPhoto();
		await openSquare(page, 3);
		await choosePhoto(page, { ...file, buffer: file.buffer.subarray(0, 300) });

		await expect(squareDialog(page).getByRole('alert')).toContainText('could not be opened');
		await press(squareDialog(page).getByRole('button', { name: 'Cancel' }));
		await expect(banner(page, 3)).toBeHidden();
	});

	test('opening a HEIC photo sends nothing off the device', async ({ page }) => {
		const requests = [];
		page.on('request', (request) => requests.push(request));

		await addPhoto(page, 3, heicPhoto());

		const sent = requests.filter((request) => !request.url().startsWith('blob:') && !request.url().startsWith('data:'));

		// Only the app's own HEIC scripts are fetched, with nothing sent along.
		expect(sent.every((request) => new URL(request.url()).origin === new URL(page.url()).origin)).toBe(true);
		expect(sent.every((request) => request.url().endsWith('.js') && request.method() === 'GET' && !request.postData())).toBe(true);
	});
});

test.describe('cropping a photo', () => {
	test('the crop starts in the middle of the photo', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));

		await expect.poll(() => middleColour(preview(page))).toBe('green');
	});

	test('the crop can be moved with the keyboard', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));

		await pressOnSlider(page, 'Left and right', 'Home');
		await usePhoto(page);

		await expect.poll(() => middleColour(photo(page, 3))).toBe('red');
	});

	test('the crop can be moved by dragging the photo', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await expect(preview(page)).toBeVisible();

		// Two drags to the left, each most of the way across, reach the photo's right edge.
		await dragPreviewLeft(page);
		await dragPreviewLeft(page);
		await usePhoto(page);

		await expect.poll(() => middleColour(photo(page, 3))).toBe('blue');
	});

	test('zooming in keeps a smaller part of the photo', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));

		await pressOnSlider(page, 'Zoom', 'End');
		await usePhoto(page);

		await expect(photo(page, 3)).toHaveJSProperty('naturalWidth', 25);
	});

	test('a tall photo can be zoomed out until none of it is cut off', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));

		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);

		await expect(photo(page, 3)).toHaveJSProperty('naturalWidth', 100);
		await expect(photo(page, 3)).toHaveJSProperty('naturalHeight', 300);
		await expect(photo(page, 3)).toHaveCSS('object-fit', 'contain');
	});

	test('a wide photo can be zoomed out until none of it is cut off', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));

		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);

		await expect(photo(page, 3)).toHaveJSProperty('naturalWidth', 300);
		await expect(photo(page, 3)).toHaveJSProperty('naturalHeight', 100);
	});

	test('the preview shows the whole photo, in its own shape, when zoomed out', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));

		await pressOnSlider(page, 'Zoom', 'Home');

		const drawn = await preview(page).evaluate((canvasEl) => canvasEl.width / canvasEl.height);

		expect(drawn).toBeCloseTo(1 / 3, 2);
		await expect(preview(page)).toHaveCSS('object-fit', 'contain');
	});

	test('a whole photo cannot be moved, because there is nothing more to show', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));
		await expect(squareDialog(page).getByLabel('Up and down')).toBeEnabled();

		await pressOnSlider(page, 'Zoom', 'Home');

		await expect(squareDialog(page).getByLabel('Left and right')).toBeDisabled();
		await expect(squareDialog(page).getByLabel('Up and down')).toBeDisabled();
	});

	test('a photo kept whole sits above the date banner, so none of it is hidden', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));
		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);

		await expect.poll(() => gapAboveBanner(photo(page, 3), banner(page, 3))).toBeCloseTo(0, 0);
	});

	test('a photo kept whole still sits above the date banner after a reload', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));
		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);
		await page.reload();
		await expect(photo(page, 3)).toBeVisible();

		await expect.poll(() => gapAboveBanner(photo(page, 3), banner(page, 3))).toBeCloseTo(0, 0);
	});

	test('a photo that fills the square reaches down behind the date banner', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		const [photoBox, squareBox] = await Promise.all([photo(page, 3).boundingBox(), squareButton(page, 3).boundingBox()]);

		expect(photoBox.height).toBeCloseTo(squareBox.height, 0);
	});

	test('a photo that fills the square leaves no gap when a long goal makes the square taller', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));

		await expect(photo(page, 3)).toHaveCSS('object-fit', 'cover');
	});

	test('the preview shows the date banner, covering as much of the photo as it will on the card', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await expect(previewBanner(page)).toHaveText(TODAY_TEXT);
		const previewShare = await bannerShare(previewBanner(page));

		await usePhoto(page);
		await expect(photo(page, 3)).toBeVisible();

		expect(Math.abs(previewShare - await bannerShare(banner(page, 3)))).toBeLessThan(0.03);
	});

	test('the preview moves a photo above the date banner once it is zoomed out', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));
		await expect(previewBanner(page)).toBeVisible();
		expect(await gapAboveBanner(preview(page), previewBanner(page))).toBeLessThan(-10);

		await pressOnSlider(page, 'Zoom', 'Home');

		await expect.poll(() => gapAboveBanner(preview(page), previewBanner(page))).toBeCloseTo(0, 0);
	});

	test('the space beside a whole photo hides the goal and watermark behind it', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page, { height: 300, width: 100 }));
		await pressOnSlider(page, 'Zoom', 'Home');
		await usePhoto(page);

		const colours = await photo(page, 3).evaluate((imageEl) =>
			[imageEl, imageEl.closest('.card-square')].map((el) => getComputedStyle(el).backgroundColor));

		expect(colours[0]).toBe(colours[1]);
		expect(colours[0]).not.toBe('rgba(0, 0, 0, 0)');
	});

	test('a direction with no room to move is switched off until the photo is zoomed', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await expect(squareDialog(page).getByLabel('Up and down')).toBeDisabled();

		await pressOnSlider(page, 'Zoom', 'End');

		await expect(squareDialog(page).getByLabel('Up and down')).toBeEnabled();
	});

	test('a photo the camera took on its side is turned the right way up', async ({ page }) => {
		const file = await stripedImage(page);
		await openSquare(page, 3);
		// Orientation 6 means the photo must be turned a quarter turn clockwise, so its left edge becomes its top.
		await choosePhoto(page, { ...file, buffer: addExif(file.buffer, buildExif({ orientation: 6 })) });

		await pressOnSlider(page, 'Up and down', 'Home');
		await usePhoto(page);

		await expect.poll(() => middleColour(photo(page, 3))).toBe('red');
	});

	test('a second photo starts with a fresh crop', async ({ page }) => {
		await openSquare(page, 3);
		await choosePhoto(page, await stripedImage(page));
		await pressOnSlider(page, 'Left and right', 'Home');
		await usePhoto(page);

		await addPhoto(page, 4, await stripedImage(page));

		await expect.poll(() => middleColour(photo(page, 4))).toBe('green');
	});
});

/**
 * Adds a photo to a square without changing the crop, and waits for it to show.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The photo.
 */
async function addPhoto(page, index, file) {
	await openSquare(page, index);
	await choosePhoto(page, file);
	await usePhoto(page);
	await expect(photo(page, index)).toBeVisible();
}

/**
 * Finds a square's completion date banner.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The banner.
 */
function banner(page, index) {
	return cardSquares(page).nth(index).locator('.square-date-banner');
}

/**
 * Measures how much of a square its date banner covers. It uses the square's width, because a long goal can make the
 * square taller than it is wide.
 * @param {import('@playwright/test').Locator} bannerLocator - The banner, inside the square or the crop preview.
 * @returns {Promise<number>} The banner's height as a share of the square's width.
 */
function bannerShare(bannerLocator) {
	return bannerLocator.evaluate((bannerEl) => bannerEl.offsetHeight / bannerEl.parentElement.clientWidth);
}

/**
 * Draws a photo that says it was taken on 31 January 2027.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas draws the photo.
 * @returns {Promise<{buffer: Buffer, mimeType: string, name: string}>} The photo, ready to choose.
 */
async function datedPhoto(page) {
	const file = await stripedImage(page);

	return { ...file, buffer: addExif(file.buffer, buildExif({ original: '2027:01:31 23:59:59' })) };
}

/**
 * Drags the photo in the crop preview from near its right edge to near its left edge.
 * @param {import('@playwright/test').Page} page - The app page, with the crop showing.
 */
async function dragPreviewLeft(page) {
	const { height, width, x, y } = await preview(page).boundingBox();
	const middle = y + (height / 2);

	await page.mouse.move(x + (width * 0.95), middle);
	await page.mouse.down();
	await page.mouse.move(x + (width * 0.05), middle, { steps: 5 });
	await page.mouse.up();
}

/**
 * Measures the space between the bottom of a photo and the top of a date banner.
 * @param {import('@playwright/test').Locator} photoLocator - The photo.
 * @param {import('@playwright/test').Locator} bannerLocator - The banner.
 * @returns {Promise<number>} The space in pixels, below 0 when the banner covers part of the photo.
 */
async function gapAboveBanner(photoLocator, bannerLocator) {
	const [photoBox, bannerBox] = await Promise.all([photoLocator.boundingBox(), bannerLocator.boundingBox()]);

	return bannerBox.y - (photoBox.y + photoBox.height);
}

/**
 * Finds a square's photo.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The photo, which has no role because the square's button names it.
 */
function photo(page, index) {
	return cardSquares(page).nth(index).locator('.square-photo');
}

/**
 * Presses a key on one of the crop's sliders.
 * @param {import('@playwright/test').Page} page - The app page, with the crop showing.
 * @param {string} name - The slider's label.
 * @param {string} key - The key, such as 'Home' for the lowest value.
 */
async function pressOnSlider(page, name, key) {
	const slider = squareDialog(page).getByLabel(name);

	// focus() does not wait for the crop step to show, and a hidden slider would miss the key.
	await expect(slider).toBeVisible();
	await slider.focus();
	await page.keyboard.press(key);
}

/**
 * Finds the crop preview.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The preview.
 */
function preview(page) {
	return squareDialog(page).getByRole('img', { name: 'Your photo as it will show in the square' });
}

/**
 * Finds the date banner in the crop preview.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The banner. Screen readers skip it, because the date is also in the text.
 */
function previewBanner(page) {
	return squareDialog(page).locator('.photo-crop-banner');
}

/**
 * Reads what kind of image was saved for a square.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {Promise<string>} The saved photo's MIME type.
 */
function savedPhotoType(page, index) {
	return page.evaluate(async (squareIndex) => {
		const { loadCards, loadPhoto } = await import(new URL('storage/card-storage.js', document.baseURI).href);
		const [card] = await loadCards();

		return (await loadPhoto(card.squares[squareIndex].photoId)).blob.type;
	}, index);
}

/**
 * Finds the button that fills a square.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The button.
 */
function squareButton(page, index) {
	return cardSquares(page).nth(index).getByRole('button');
}

/**
 * Presses Use photo and waits for the dialog to close.
 * @param {import('@playwright/test').Page} page - The app page, with the crop showing.
 */
async function usePhoto(page) {
	await press(squareDialog(page).getByRole('button', { name: 'Use photo' }));
	await expect(squareDialog(page)).toBeHidden();
}
