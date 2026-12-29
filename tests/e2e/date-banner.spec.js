/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        date-banner.spec.js
 * Description: Browser tests for how completion dates fit the date banners of a 5x5 card on phones.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { choosePhoto, crossOff, makeFirstCard, openSquare, squareDialog } from './card-actions.js';
import { dateBanner } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

// The digits 0, 2 and 6 are wide and 1 is narrow in fonts such as the iPhone's, so these dates are not equally wide there.
const COMPLETED_ON = ['2026-01-23', '2026-04-18', '2026-04-02', '2026-03-05', '2026-04-28', '2026-09-28'];
// From the narrowest supported phone to a large one.
const PHONE_WIDTHS = [320, 360, 390, 430];

test.describe('completion dates on a phone', () => {
	// The browser's own style for British English has the longest month name in English, Sept.
	test.use({ locale: 'en-GB' });

	for (const dateFormat of ['locale', 'day-first', 'month-first', 'iso']) {
		for (const width of PHONE_WIDTHS) {
			test(`every ${dateFormat} date stays on one line inside its square on a phone ${width}px wide`, async ({ page }) => {
				await page.setViewportSize({ height: 800, width });
				await completeSquares(page, dateFormat);

				const banners = await Promise.all(COMPLETED_ON.map((date, index) => measureDate(dateBanner(page, index))));

				expect(banners).toEqual(COMPLETED_ON.map(() => ({ height: banners[0].height, isInside: true, lineCount: 1 })));
			});
		}
	}

	test('the photo preview shows the date on one line, as the card does', async ({ page }) => {
		await page.setViewportSize({ height: 800, width: PHONE_WIDTHS[0] });
		await completeSquares(page, 'day-first');
		await openSquare(page, COMPLETED_ON.length);
		await choosePhoto(page, await stripedImage(page));
		await expect(squareDialog(page).locator('.photo-crop-frame')).toBeVisible();

		const { isInside, lineCount } = await measureDate(squareDialog(page).locator('.photo-crop-banner'));

		expect({ isInside, lineCount }).toEqual({ isInside: true, lineCount: 1 });
	});
});

/**
 * Makes a card, chooses a date format and crosses off one square on each of the days in COMPLETED_ON.
 * @param {import('@playwright/test').Page} page - The app page, not yet open.
 * @param {string} dateFormat - The date format, as the settings hold it.
 */
async function completeSquares(page, dateFormat) {
	await page.clock.setFixedTime(new Date(`${COMPLETED_ON[0]}T12:00:00`));
	await page.goto('./');
	await makeFirstCard(page);
	await press(page.getByRole('button', { name: 'Settings' }));
	await page.getByLabel('Date format').selectOption(dateFormat);
	await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }));

	for (const [index, date] of COMPLETED_ON.entries()) {
		await page.clock.setFixedTime(new Date(`${date}T12:00:00`));
		await crossOff(page, index);
	}
}

/**
 * Measures how a date sits in its banner.
 * @param {import('@playwright/test').Locator} bannerLocator - The banner, in a square or the photo preview.
 * @returns {Promise<{height: number, isInside: boolean, lineCount: number}>} The banner's height, whether all of the date
 *     is between the banner's sides, and the number of lines the date takes.
 */
function measureDate(bannerLocator) {
	return bannerLocator.evaluate((bannerEl) => {
		const banner = bannerEl.getBoundingClientRect();
		const range = document.createRange();

		range.selectNodeContents(bannerEl.querySelector('.square-date'));

		// The place where the date may wrap has no width, and Firefox gives it a height of its own, so it is left out.
		const rects = [...range.getClientRects()].filter(({ width }) => width > 0);

		return {
			height: banner.height,
			isInside: rects.every(({ left, right }) => left >= banner.left && right <= banner.right),
			lineCount: new Set(rects.map(({ top }) => Math.round(top))).size,
		};
	});
}
