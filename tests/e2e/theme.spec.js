/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme.spec.js
 * Description: Browser tests for choosing the light or dark theme, or following the device.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { press } from './press.js';

// DARK_BACKGROUND and LIGHT_BACKGROUND are the page background in each theme, as the browser reports it. These match --colour-background in theme.css.
const DARK_BACKGROUND = 'rgb(21, 23, 28)';
// DARK_HEADER and LIGHT_HEADER are the header's background in each theme, --colour-surface in theme.css, which the browser's own bars match.
const DARK_HEADER = '#1f222a';
// DARK_ICON and LIGHT_ICON are the background of the app icon in each theme.
const DARK_ICON = 'rgb(31, 34, 42)';
const LIGHT_BACKGROUND = 'rgb(250, 250, 247)';
const LIGHT_HEADER = '#ffffff';
const LIGHT_ICON = 'rgb(138, 59, 18)';

test.describe('theme', () => {
	test('the theme picker starts on Auto, following the device', async ({ page }) => {
		await page.goto('./');

		await expect(themeOption(page, 'Auto')).toBeChecked();
	});

	test('the theme picker is labelled Theme', async ({ page }) => {
		await page.goto('./');

		await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
	});

	test('choosing Dark shows dark colours on a device set to light', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');

		await chooseTheme(page, 'Dark');

		await expect(page.locator('body')).toHaveCSS('background-color', DARK_BACKGROUND);
	});

	test('choosing Light shows light colours on a device set to dark', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto('./');

		await chooseTheme(page, 'Light');

		await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BACKGROUND);
	});

	test('choosing Auto after Dark follows the device again', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		await chooseTheme(page, 'Dark');

		await chooseTheme(page, 'Auto');

		await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BACKGROUND);
	});

	test('the chosen theme is remembered after the page is reloaded', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		await chooseTheme(page, 'Dark');

		await page.reload();

		await expect(themeOption(page, 'Dark')).toBeChecked();
		await expect(page.locator('body')).toHaveCSS('background-color', DARK_BACKGROUND);
	});

	for (const [colorScheme, background] of [['light', LIGHT_ICON], ['dark', DARK_ICON]]) {
		test(`the browser tab's icon has a ${colorScheme} version`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.goto('./icons/app-icon.svg');

			await expect(page.locator('.background').first()).toHaveCSS('fill', background);
		});
	}

	test('the icon in the header follows the chosen theme, not the device', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		const background = page.getByRole('banner').locator('.app-icon-background').first();
		await expect(background).toHaveCSS('fill', LIGHT_ICON);

		await chooseTheme(page, 'Dark');

		await expect(background).toHaveCSS('fill', DARK_ICON);
	});

	test('choosing Dark makes the browser\'s bars dark on a device set to light', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');

		await chooseTheme(page, 'Dark');

		expect(await barColour(page)).toBe(DARK_HEADER);
	});

	test('choosing Auto after Dark lets the browser\'s bars follow the device again', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		await chooseTheme(page, 'Dark');

		await chooseTheme(page, 'Auto');

		expect(await barColour(page)).toBe(LIGHT_HEADER);
	});

	test('the theme can be chosen with the arrow keys', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('./');
		await themeOption(page, 'Auto').focus();

		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');

		await expect(themeOption(page, 'Dark')).toBeChecked();
		await expect(page.locator('body')).toHaveCSS('background-color', DARK_BACKGROUND);
	});

	test('tabbing to the theme picker shows a focus outline on the chosen option', async ({ page }) => {
		await page.goto('./');

		await page.keyboard.press('Tab');

		await expect(themeOption(page, 'Auto')).toBeFocused();

		const outlineStyle = await page.locator('.theme-option-input:focus-visible + .theme-option-text')
			.evaluate((element) => getComputedStyle(element).outlineStyle);

		expect(outlineStyle).toBe('solid');
	});

	test('each theme option is at least 44 by 44 pixels, so it is easy to tap', async ({ page }) => {
		await page.goto('./');

		for (const name of ['Auto', 'Light', 'Dark']) {
			const box = await themeOption(page, name).locator('..').boundingBox();

			expect(box.width, `${name} width`).toBeGreaterThanOrEqual(44);
			expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
		}
	});
});

/**
 * Reads the colour the page asks the browser to give its bars.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<string>} The colour of the first theme-color tag that applies, which is the one browsers use.
 */
function barColour(page) {
	return page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].find(({ media }) => matchMedia(media).matches).content);
}

/**
 * Chooses a theme the way the user would: a tap on touch screens and a click elsewhere.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The option's label: Auto, Light or Dark.
 */
async function chooseTheme(page, name) {
	const option = themeOption(page, name);

	await press(option);
	await expect(option).toBeChecked();
}

/**
 * Finds one of the theme picker's options.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The option's label: Auto, Light or Dark.
 * @returns {import('@playwright/test').Locator} The option's radio button.
 */
function themeOption(page, name) {
	return page.getByRole('group', { name: 'Theme' }).getByRole('radio', { name, exact: true });
}
