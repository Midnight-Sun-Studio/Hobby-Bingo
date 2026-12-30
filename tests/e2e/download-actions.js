/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        download-actions.js
 * Description: Shared browser test steps for downloading the card as an image.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The name of the button that downloads the card with nothing marked.
 * @type {string}
 */
export const BLANK_BUTTON = 'Download blank card';

/**
 * The name of the button that downloads the card as it is.
 * @type {string}
 */
export const CARD_BUTTON = 'Download card';

/**
 * Finds one of the download buttons.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - BLANK_BUTTON or CARD_BUTTON.
 * @returns {import('@playwright/test').Locator} The button.
 */
export function downloadButton(page, name) {
	return page.getByRole('button', { name });
}

/**
 * Finds the section that holds the download buttons and their messages.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The section.
 */
export function downloads(page) {
	return page.getByRole('region', { name: 'Download your card' });
}

/**
 * Makes every image wait until releaseImages is called, as a full card can on a slow phone.
 * @param {import('@playwright/test').Page} page - The app page.
 */
export async function holdImages(page) {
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
export async function releaseImages(page) {
	await page.evaluate(() => document.dispatchEvent(new Event('release-images')));
}
