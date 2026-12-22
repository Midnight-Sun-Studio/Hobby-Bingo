/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app-shell.spec.js
 * Description: Browser tests for the app shell: it loads, follows the theme and stays on the device.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

test.describe('app shell', () => {
	test('opening the app shows the Hobby Bingo heading', async ({ page }) => {
		await page.goto('./');

		await expect(page.getByRole('heading', { level: 1, name: 'Hobby Bingo' })).toBeVisible();
	});

	test('the browser tab is titled Hobby Bingo', async ({ page }) => {
		await page.goto('./');

		await expect(page).toHaveTitle('Hobby Bingo');
	});

	test('the app loads its script and reports no errors', async ({ page }) => {
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('console', (message) => {
			if (message.type() === 'error') {
				errors.push(message.text());
			}
		});

		await page.goto('./');

		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
		expect(errors).toEqual([]);
	});

	test('the footer links to the user guide on the GitHub wiki, in a new tab', async ({ page }) => {
		await page.goto('./');
		const guideLink = page.getByRole('contentinfo').getByRole('link', { name: 'User guide on the GitHub wiki' });

		await expect(guideLink).toBeVisible();
		await expect(guideLink).toHaveAttribute('href', 'https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki');
		await expect(guideLink).toHaveAttribute('target', '_blank');
	});

	test('the footer\'s Report a problem link opens the bug report form on GitHub, in a new tab', async ({ page }) => {
		await page.goto('./');
		const reportLink = page.getByRole('contentinfo').getByRole('link', { name: 'Report a problem' });

		await expect(reportLink).toBeVisible();
		await expect(reportLink).toHaveAttribute('href', 'https://github.com/Midnight-Sun-Studio/Hobby-Bingo/issues/new?template=bug-report.yml');
		await expect(reportLink).toHaveAttribute('target', '_blank');
	});

	test('the app requests nothing from another site', async ({ page, baseURL }) => {
		const appOrigin = new URL(baseURL).origin;
		const externalRequests = [];
		page.on('request', (request) => {
			const url = new URL(request.url());
			if (url.protocol.startsWith('http') && url.origin !== appOrigin) {
				externalRequests.push(request.url());
			}
		});

		await page.goto('./', { waitUntil: 'networkidle' });

		expect(externalRequests).toEqual([]);
	});

	test('the app follows the device dark and light settings', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		const lightBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

		await page.emulateMedia({ colorScheme: 'dark' });
		const darkBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

		expect(darkBackground).not.toBe(lightBackground);
	});

	test('the page fits the screen width without scrolling sideways', async ({ page }) => {
		await page.goto('./');

		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

		expect(overflow).toBeLessThanOrEqual(0);
	});

	test('each test starts with empty storage', async ({ page }) => {
		await page.goto('./');

		const storage = await page.evaluate(async () => ({
			cards: await (await import(new URL('storage/card-storage.js', document.baseURI).href)).loadCards(),
			storedItems: localStorage.length + sessionStorage.length,
		}));

		expect(storage).toEqual({ cards: [], storedItems: 0 });
	});
});
