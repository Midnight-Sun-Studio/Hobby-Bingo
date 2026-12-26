/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        larger-grids.spec.js
 * Description: Browser tests for choosing a 7x7 or 9x9 grid and a challenging centre goal, and for using a larger card.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { addPhoto, choosePhoto, crossOff, deleteCard, makerField, openSection, openSquare, squareDialog } from './card-actions.js';
import { cardButtons, cardSquares, dateBanner, squareButton, squarePhoto } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

// The last day of a month with a long date, in the card's own year, so the card is not locked.
const IN_THE_YEAR = new Date('2026-10-31T12:00:00');
const LARGE_SIZES = [7, 9];
const NARROWEST_PHONE = { height: 568, width: 320 };
// The smallest text allowed on each size of card, in pixels. Tapping a square shows its goal at full size.
const SMALLEST_FONT_PX = { 7: 10, 9: 9 };

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(IN_THE_YEAR);
	await page.goto('./');
});

test.describe('the Make a card form', () => {
	test('the form offers three grid sizes and starts on 5 by 5', async ({ page }) => {
		await expect(makerField(page, 'Grid size').locator('option')).toHaveText(['5 by 5 (25 squares)', '7 by 7 (49 squares)', '9 by 9 (81 squares)']);
		await expect(makerField(page, 'Grid size')).toHaveValue('5');
	});

	test('the form offers the free square or a challenging goal for the centre, and starts on the free square', async ({ page }) => {
		await expect(makerField(page, 'Centre square').locator('option')).toHaveText([
			'Any Model', 'Named Hero or Character', 'Lord of War or Behemoth', 'Army Centrepiece Model',
		]);
		await expect(makerField(page, 'Centre square')).toHaveValue('Any Model');
	});

	test('a challenging centre goal takes the place of the free square', async ({ page }) => {
		await makeCard(page, { centre: 'Lord of War or Behemoth' });

		await expect(cardSquares(page)).toHaveCount(25);
		await expect(cardSquares(page).nth(12)).toHaveText('Lord of War or Behemoth');
	});

	test('a larger card can have a challenging centre goal', async ({ page }) => {
		await makeCard(page, { centre: 'Army Centrepiece Model', size: 9 });

		await expect(cardSquares(page).nth(40)).toHaveText('Army Centrepiece Model');
	});
});

test('changing the grid size and centre square while a watermark is still opening does not change the card being made', async ({ page }) => {
	await page.evaluate(() => {
		const { decode } = Image.prototype;
		const released = new Promise((resolve) => {
			document.addEventListener('release-images', resolve, { once: true });
		});

		Image.prototype.decode = async function decodeHeld() {
			document.documentElement.dataset.isImageHeld = 'true';
			await released;
			return decode.call(this);
		};
	});
	await makerField(page, 'Watermark image').setInputFiles(await stripedImage(page));
	await makerField(page, 'Grid size').selectOption('7');
	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(page.locator('html')).toHaveAttribute('data-is-image-held', 'true');

	await makerField(page, 'Grid size').selectOption('9');
	await makerField(page, 'Centre square').selectOption('Lord of War or Behemoth');
	await page.evaluate(() => document.dispatchEvent(new Event('release-images')));

	await expectGrid(page, 7);
	await expect(cardSquares(page).nth(24)).toHaveText('Any Model');
});

for (const size of LARGE_SIZES) {
	test.describe(`a ${size} by ${size} card`, () => {
		test(`choosing ${size} by ${size} makes ${size} rows of ${size} squares`, async ({ page }) => {
			await makeCard(page, { size });

			await expectGrid(page, size);
		});

		test(`a ${size} by ${size} card is the same after a reload`, async ({ page }) => {
			await makeCard(page, { size });
			const goals = await cardSquares(page).allTextContents();

			await page.reload();

			await expectGrid(page, size);
			expect(await cardSquares(page).allTextContents()).toEqual(goals);
		});

		test(`a ${size} by ${size} card fits the screen without scrolling sideways, with every goal inside its square`, async ({ page }) => {
			await makeCard(page, { size });

			await expectFit(page, size);
		});

		test(`a ${size} by ${size} card fits the narrowest phone, with every goal inside its square`, async ({ page }) => {
			await page.setViewportSize(NARROWEST_PHONE);
			await makeCard(page, { size });

			await expectFit(page, size);
		});

		for (const dateFormat of ['locale', 'day-first', 'iso']) {
			test(`the ${dateFormat} date fits its square on a ${size} by ${size} card on the narrowest phone`, async ({ page }) => {
				await page.setViewportSize(NARROWEST_PHONE);
				await makeCard(page, { size });
				await chooseDateFormat(page, dateFormat);
				await crossOff(page, 1);

				const banner = await dateBanner(page, 1).evaluate((el) => ({ height: el.scrollHeight - el.clientHeight, width: el.scrollWidth - el.clientWidth }));

				expect(banner).toEqual({ height: 0, width: 0 });
				await expectFit(page, size);
			});
		}

		test(`the last square of a ${size} by ${size} card can be crossed off`, async ({ page }) => {
			await makeCard(page, { size });

			await crossOff(page, (size * size) - 1);

			await expect(squareButton(page, (size * size) - 1)).toHaveAttribute('data-mark', 'cross');
		});

		test(`the photo preview for a ${size} by ${size} card shows as much of the date banner as the card does`, async ({ page }) => {
			await makeCard(page, { size });
			await openSquare(page, 1);
			await choosePhoto(page, await stripedImage(page));
			await expect(page.locator('.photo-crop-frame')).toBeVisible();
			const inPreview = await textShare(page.locator('.photo-crop-banner'), page.locator('.photo-crop-frame'));

			await press(squareDialog(page).getByRole('button', { name: 'Use photo' }));
			await expect(squarePhoto(page, 1)).toBeVisible();

			expect(inPreview).toBeCloseTo(await textShare(dateBanner(page, 1), squareButton(page, 1)), 2);
		});

		test(`a ${size} by ${size} card downloads as a picture 2,400 pixels wide`, async ({ page }) => {
			await makeCard(page, { size });
			await openSection(page, 'Download your card');
			const downloading = page.waitForEvent('download');

			await press(page.getByRole('button', { name: 'Download card' }));

			const buffer = await readFile(await (await downloading).path());

			// A PNG has its width and height at bytes 16 and 20.
			expect(buffer.readUInt32BE(16)).toBe(2400);
			expect(buffer.readUInt32BE(20)).toBeGreaterThan(2400);
		});

		test(`a ${size} by ${size} card file can be imported again with its photo`, async ({ page }) => {
			await makeCard(page, { size });
			await addPhoto(page, (size * size) - 1, await stripedImage(page));
			await openSection(page, 'Back up or share your card');
			const downloading = page.waitForEvent('download');

			await press(page.getByRole('button', { name: 'Export card' }));

			const buffer = await readFile(await (await downloading).path());

			await deleteCard(page, 'My Hobby Bingo');
			await expect(cardSquares(page)).toHaveCount(0);
			await page.locator('.backup-file-input').setInputFiles({ buffer, mimeType: 'application/json', name: 'card.json' });

			await expectGrid(page, size);
			await expect(squarePhoto(page, (size * size) - 1)).toBeVisible();
		});
	});
}

test('switching between cards of different sizes shows each with its own grid', async ({ page }) => {
	await makeCard(page, { size: 9, title: 'Large card' });
	await makeCard(page, { size: 5, title: 'Small card' });
	await expectGrid(page, 5);

	await openSection(page, 'Your cards');
	await press(cardButtons(page).filter({ hasText: 'Large card' }));

	await expectGrid(page, 9);
});

/**
 * Chooses how dates are shown, in the settings.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} value - The choice's value.
 */
async function chooseDateFormat(page, value) {
	await press(page.getByRole('button', { exact: true, name: 'Settings' }));
	await page.getByLabel('Date format').selectOption(value);
	await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { exact: true, name: 'Close' }));
}

/**
 * Checks that the card does not make the page scroll sideways, and that each goal is inside its square and big enough.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} size - The number of squares along each side.
 */
async function expectFit(page, size) {
	await expect(cardSquares(page)).toHaveCount(size * size);

	const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	const squares = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => ({
		fontPx: Number.parseFloat(getComputedStyle(squareEl.querySelector('.card-square-goal')).fontSize),
		overflowX: squareEl.scrollWidth - squareEl.clientWidth,
		overflowY: squareEl.scrollHeight - squareEl.clientHeight,
		text: squareEl.textContent,
	})));

	expect(sideways).toBeLessThanOrEqual(0);

	for (const square of squares) {
		expect(square.fontPx, square.text).toBeGreaterThanOrEqual(SMALLEST_FONT_PX[size]);
		expect(square.overflowX, square.text).toBeLessThanOrEqual(0);
		expect(square.overflowY, square.text).toBeLessThanOrEqual(0);
	}
}

/**
 * Checks that the card on show has the right number of rows and columns.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {number} size - The number of squares along each side.
 */
async function expectGrid(page, size) {
	await expect(cardSquares(page)).toHaveCount(size * size);

	const boxes = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => {
		const { left, top } = squareEl.getBoundingClientRect();

		return { left: Math.round(left), top: Math.round(top) };
	}));

	expect(new Set(boxes.map(({ left }) => left)).size).toBe(size);
	expect(new Set(boxes.map(({ top }) => top)).size).toBe(size);
}

/**
 * Makes a card from the Make a card form, and waits for it to show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {object} choices - What to choose. Anything left out stays as the form has it.
 * @param {string} [choices.centre] - The goal for the centre square.
 * @param {number} [choices.size] - The number of squares along each side.
 * @param {string} [choices.title] - The title.
 */
async function makeCard(page, { centre, size, title }) {
	await openSection(page, 'Make a card');

	if (title) {
		await makerField(page, 'Title').fill(title);
	}

	if (centre) {
		await makerField(page, 'Centre square').selectOption(centre);
	}

	if (size) {
		await makerField(page, 'Grid size').selectOption(String(size));
	}

	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(page.locator('.bingo-card-title')).toBeFocused();
}

/**
 * Finds how big a date's text is beside the square it is in.
 * @param {import('@playwright/test').Locator} banner - The date banner.
 * @param {import('@playwright/test').Locator} square - The square, or the enlarged one a photo is cropped in.
 * @returns {Promise<number>} The text size as a share of the square's width.
 */
async function textShare(banner, square) {
	const fontPx = await banner.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));

	return fontPx / await square.evaluate((el) => el.clientWidth);
}
