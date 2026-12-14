/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app-version.spec.js
 * Description: Browser tests for the app version shown in the page footer.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

test.describe('app version', () => {
	test('the footer shows the app version', async ({ page }) => {
		await page.goto('./');

		await expect(page.getByRole('contentinfo').getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();
	});

	test('the footer shows the version from the version file', async ({ page }) => {
		await page.goto('./');
		const appVersion = await page.evaluate(async () => (await import('./version.js')).APP_VERSION);

		await expect(page.getByRole('contentinfo').getByText(`Version ${appVersion}`, { exact: true })).toBeVisible();
	});
});

test.describe('app version before the scripts run', () => {
	// With scripts off, the page stays as it is before app.js fills in the number.
	test.use({ javaScriptEnabled: false });

	test('the footer does not show "Version" without a number', async ({ page }) => {
		await page.goto('./');

		await expect(page.getByRole('contentinfo').getByText(/^Version/)).toBeHidden();
	});
});
