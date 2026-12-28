/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        privacy.spec.js
 * Description: Browser tests for the privacy notice, opened from the page footer.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { press } from './press.js';

test.describe('privacy notice', () => {
	test('the footer opens the privacy notice', async ({ page }) => {
		await page.goto('./');

		await press(page.getByRole('contentinfo').getByRole('button', { name: 'Privacy notice' }));

		await expect(privacyNotice(page)).toBeVisible();
	});

	test('the privacy notice says that cards and photos stay on the device', async ({ page }) => {
		await page.goto('./');

		await press(page.getByRole('contentinfo').getByRole('button', { name: 'Privacy notice' }));

		await expect(privacyNotice(page)).toContainText('Your cards, photos, goal lists and settings are stored only in this browser, on this device');
	});

	test('the privacy notice warns that clearing browser data deletes the cards', async ({ page }) => {
		await page.goto('./');

		await press(page.getByRole('contentinfo').getByRole('button', { name: 'Privacy notice' }));

		await expect(privacyNotice(page)).toContainText('Clearing your browser\'s data for this site deletes your cards and photos');
	});

	test('the privacy notice says that reporting a problem opens GitHub', async ({ page }) => {
		await page.goto('./');

		await press(page.getByRole('contentinfo').getByRole('button', { name: 'Privacy notice' }));

		await expect(privacyNotice(page)).toContainText('the form for reporting a problem, which the footer links open on GitHub');
	});

	test('Close shuts the privacy notice and returns to the footer', async ({ page }) => {
		await page.goto('./');
		const openButton = page.getByRole('contentinfo').getByRole('button', { name: 'Privacy notice' });
		await press(openButton);

		await press(privacyNotice(page).getByRole('button', { name: 'Close' }));

		await expect(privacyNotice(page)).toBeHidden();
		await expect(openButton).toBeFocused();
	});
});

/**
 * Finds the privacy notice dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function privacyNotice(page) {
	return page.getByRole('dialog', { name: 'Privacy notice' });
}
