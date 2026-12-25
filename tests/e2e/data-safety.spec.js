/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        data-safety.spec.js
 * Description: Browser tests for keeping cards safe: the warning about clearing browser data, asking the browser to keep the app's data, and the Home Screen tip for iPhones and iPads.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { makeFirstCard } from './card-actions.js';
import { press } from './press.js';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
// Set on purpose, because Playwright's WebKit names a Mac when run on one, and a Mac with a touch screen looks like an iPad.
const WINDOWS_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

test.describe('the warning about clearing browser data', () => {
	test('the backup section warns that clearing browser data deletes the cards', async ({ page }) => {
		await page.goto('./');

		await expect(backupSection(page)).toContainText('Clearing your browser\'s data for this site deletes your cards and their photos');
	});
});

test.describe('asking the browser to keep the data', () => {
	test.beforeEach(async ({ page }) => {
		await countRequestsToKeepData(page);
	});

	test('opening the app does not ask the browser to keep its data', async ({ page }) => {
		await page.goto('./');
		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

		expect(await requestsToKeepData(page)).toBe(0);
	});

	test('making a card asks the browser to keep the data', async ({ page }) => {
		await page.goto('./');

		await makeFirstCard(page);

		await expect.poll(() => requestsToKeepData(page)).toBe(1);
	});

	test('importing a card asks the browser to keep the data', async ({ browser, page }) => {
		await page.goto('./');
		await makeFirstCard(page);
		const file = await exportCard(page);
		const otherDevice = await browser.newPage();
		await countRequestsToKeepData(otherDevice);
		await otherDevice.goto('./');

		await importCard(otherDevice, file);

		await expect(backupSection(otherDevice).getByRole('status')).toContainText('Your card has been imported.');
		await expect.poll(() => requestsToKeepData(otherDevice)).toBe(1);
		await otherDevice.context().close();
	});
});

test.describe('the Home Screen tip on an iPhone', () => {
	test.use({ userAgent: IPHONE_SAFARI });

	test('an iPhone is shown how to add the app to its Home Screen', async ({ page }) => {
		await page.goto('./');

		await expect(homeScreenTip(page)).toBeVisible();
		await expect(homeScreenTip(page)).toContainText('Add to Home Screen');
	});

	test('a hidden Home Screen tip stays hidden after the page is reloaded', async ({ page }) => {
		await page.goto('./');

		await press(homeScreenTip(page).getByRole('button', { name: 'Hide this tip' }));
		await expect(homeScreenTip(page)).toBeHidden();
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

		await expect(homeScreenTip(page)).toBeHidden();
	});

	test('the Home Screen tip is not shown when the app was opened from the Home Screen', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true });
		});
		await page.goto('./');
		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

		await expect(homeScreenTip(page)).toBeHidden();
	});
});

test.describe('the Home Screen tip elsewhere', () => {
	test.use({ userAgent: WINDOWS_EDGE });

	test('the Home Screen tip is not shown on a computer', async ({ page }) => {
		await page.goto('./');
		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

		await expect(homeScreenTip(page)).toBeHidden();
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
 * Swaps the browser's request to keep the site's data for one that counts the requests and agrees to each.
 * @param {import('@playwright/test').Page} page - A page that has not opened the app yet.
 */
async function countRequestsToKeepData(page) {
	await page.addInitScript(() => {
		globalThis.requestsToKeepData = 0;
		StorageManager.prototype.persist = () => {
			globalThis.requestsToKeepData += 1;

			return Promise.resolve(true);
		};
	});
}

/**
 * Presses Export card and reads the card file it downloads.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @returns {Promise<{buffer: Buffer, mimeType: string, name: string}>} The card file, ready to choose.
 */
async function exportCard(page) {
	const downloading = page.waitForEvent('download');

	await press(backupSection(page).getByRole('button', { name: 'Export card' }));

	const download = await downloading;

	return { buffer: await readFile(await download.path()), mimeType: 'application/json', name: 'card.json' };
}

/**
 * Finds the tip that shows how to add the app to the Home Screen.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The tip.
 */
function homeScreenTip(page) {
	return page.getByRole('region', { name: 'Add Hobby Bingo to your Home Screen' });
}

/**
 * Presses Import card and picks a file.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The card file.
 */
async function importCard(page, file) {
	const picker = page.waitForEvent('filechooser');

	await press(backupSection(page).getByRole('button', { name: 'Import card' }));
	await (await picker).setFiles(file);
}

/**
 * Reads how often the app has asked the browser to keep its data.
 * @param {import('@playwright/test').Page} page - The app page, set up by countRequestsToKeepData.
 * @returns {Promise<number>} The number of requests.
 */
function requestsToKeepData(page) {
	return page.evaluate(() => globalThis.requestsToKeepData);
}
