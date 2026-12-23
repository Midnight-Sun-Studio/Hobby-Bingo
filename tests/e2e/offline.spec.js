/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        offline.spec.js
 * Description: Browser tests for using the app without a connection, and for updating it without losing saved data.
 *
 * This file is part of Hobby Bingo.
 */

import { once } from 'node:events';

import { expect, test as base } from '@playwright/test';

import { choosePhoto, crossOff, makeFirstCard, openSquare, usePhoto } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { heicPhoto, middleColour } from './image-files.js';
import { press } from './press.js';
import { createSiteServer } from './site-server.js';

const FIRST_VERSION = '1.4.83';
const NEXT_VERSION = '1.5.44';

// Each test gets a site of its own, so it can cut the connection or release an update without affecting other tests.
const test = base.extend({
	baseURL: async ({ site }, use) => {
		await use(site.url);
	},
	// The empty pattern is how Playwright is told that this fixture uses no others.
	site: async ({}, use) => {
		const state = { brokenPath: null, isOffline: false, url: '', version: FIRST_VERSION };
		const server = createSiteServer(state).listen(0);
		await once(server, 'listening');
		state.url = `http://localhost:${server.address().port}/`;

		await use(state);

		server.closeAllConnections();
		server.close();
	},
});

// playwright.config.js turns service workers off for the other tests.
test.use({ serviceWorkers: 'allow' });

test.describe('using the app offline', () => {
	test('the app opens without a connection after one visit', async ({ page, site }) => {
		await openAndKeep(page);

		site.isOffline = true;
		await page.reload();

		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
		await expect(page.getByRole('heading', { level: 1, name: 'Hobby Bingo' })).toBeVisible();
	});

	test('the app looks the same without a connection', async ({ page, site }) => {
		await openAndKeep(page);
		const online = await countStyleRules(page);

		site.isOffline = true;
		await page.reload();

		expect(await countStyleRules(page)).toBe(online);
	});

	test('a link to index.html opens without a connection', async ({ page, site }) => {
		await openAndKeep(page);

		site.isOffline = true;
		await page.goto('./index.html?from=friend');

		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
	});

	test('a card can be made, marked and opened again without a connection', async ({ page, site }) => {
		await openAndKeep(page);
		site.isOffline = true;
		await page.reload();

		await makeFirstCard(page);
		await crossOff(page, 3);
		await page.reload();

		await expect(cardSquares(page)).toHaveCount(25);
		await expect(cardSquares(page).nth(3).getByRole('button')).toHaveAttribute('data-mark', 'cross');
	});

	test('a HEIC photo can be added without a connection, even before the page is reloaded', async ({ page, site }) => {
		await openAndKeep(page);
		site.isOffline = true;

		await makeFirstCard(page);
		await openSquare(page, 3);
		await choosePhoto(page, heicPhoto());
		await usePhoto(page);

		await expect.poll(() => middleColour(cardSquares(page).nth(3).locator('.square-photo'))).toBe('green');
	});

	test('the change log opens without a connection', async ({ page, site }) => {
		await openAndKeep(page);
		site.isOffline = true;
		await page.reload();

		await press(page.getByRole('contentinfo').getByRole('button', { name: 'Change log' }));

		await expect(page.getByRole('dialog', { name: 'Change log' }).getByRole('article')).toHaveCount(1);
	});

	for (const buttonName of ['Download card', 'Download blank card', 'Export card']) {
		test(`${buttonName} works without a connection`, async ({ page, site }) => {
			await openAndKeep(page);
			site.isOffline = true;
			await page.reload();
			await makeFirstCard(page);
			const downloading = page.waitForEvent('download');

			await press(page.getByRole('button', { exact: true, name: buttonName }));

			expect(await (await downloading).failure()).toBeNull();
		});
	}
});

test.describe('updating the app', () => {
	test('a new version shows the next time the app is opened', async ({ page, site }) => {
		await openAndKeep(page);

		site.version = NEXT_VERSION;
		await updateApp(page);
		await page.reload();

		await expect(footerVersion(page)).toHaveText(`Version ${NEXT_VERSION}`);
	});

	test('an update keeps the saved card, its crosses and the settings', async ({ page, site }) => {
		await openAndKeep(page);
		await makeFirstCard(page);
		await crossOff(page, 3);
		await press(page.locator('.theme-option', { hasText: 'Dark' }));
		await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
		const goals = await cardSquares(page).allInnerTexts();

		site.version = NEXT_VERSION;
		await updateApp(page);
		await page.reload();

		await expect(footerVersion(page)).toHaveText(`Version ${NEXT_VERSION}`);
		await expect(cardSquares(page).nth(3).getByRole('button')).toHaveAttribute('data-mark', 'cross');
		expect(await cardSquares(page).allInnerTexts()).toEqual(goals);
		await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
	});

	test('an update that cannot be downloaded in full leaves the version before it working offline', async ({ page, site }) => {
		await openAndKeep(page);

		site.version = NEXT_VERSION;
		site.brokenPath = 'card/card.css';
		await updateApp(page);
		site.isOffline = true;
		await page.reload();

		await expect(footerVersion(page)).toHaveText(`Version ${FIRST_VERSION}`);
	});

	test('an update removes the files of the version before it', async ({ page, site }) => {
		await openAndKeep(page);

		site.version = NEXT_VERSION;
		await updateApp(page);

		await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([expect.stringContaining(NEXT_VERSION)]);
	});
});

test.describe('a local copy of the app', () => {
	test('a copy that has not been released keeps no files, so edits show after a reload', async ({ page, site }) => {
		site.version = null;
		await page.goto('./');
		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

		expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
	});
});

/**
 * Counts the style rules the page has loaded.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<number>} The number of rules in all its style sheets.
 */
function countStyleRules(page) {
	return page.evaluate(() => [...document.styleSheets].reduce((total, sheet) => total + sheet.cssRules.length, 0));
}

/**
 * Finds the line of the footer that shows the version.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The line.
 */
function footerVersion(page) {
	return page.getByRole('contentinfo').getByText(/^Version/);
}

/**
 * Opens the app for the first time and waits until it has kept its files for offline use.
 * @param {import('@playwright/test').Page} page - A new page.
 */
async function openAndKeep(page) {
	await page.goto('./');
	await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
}

/**
 * Makes the browser look for a new version, as it does by itself when the app is opened, and waits for it to be put in
 * place or given up on.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function updateApp(page) {
	await page.evaluate(async () => {
		const registration = await (await navigator.serviceWorker.ready).update();
		const worker = registration.installing ?? registration.waiting;

		await new Promise((resolve) => {
			const check = () => ['activated', 'redundant'].includes(worker?.state ?? 'activated') && resolve();

			worker?.addEventListener('statechange', check);
			check();
		});
	});
}
