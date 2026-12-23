/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings.spec.js
 * Description: Browser tests for the app settings: the date format, locking cards when their year ends, and copying settings to another device.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { applyWatermark, crossOff, makeFirstCard, openSection, openSquare, pressMakeCard, squareDialog, turnOnEditMode } from './card-actions.js';
import { cardSquares, dateBanner, squareButton } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

// The page background in the dark theme. It matches --colour-background in theme.css.
const DARK_BACKGROUND = 'rgb(21, 23, 28)';
// The day the card is made and a square crossed off, in the card's own year.
const IN_THE_YEAR = new Date('2026-06-15T12:00:00');
// The first morning after the card's year has ended.
const NEXT_YEAR = new Date('2027-01-02T09:00:00');
const VALID_FILE = {
	app: 'hobby-bingo-settings',
	exportedAt: '2026-06-15T12:00:00.000Z',
	settings: { dateFormat: 'iso', formatVersion: 2, theme: 'dark', yearEnd: 'editable' },
};

test.describe('settings dialog', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('./');
	});

	test('the Settings button opens the settings', async ({ page }) => {
		await openSettings(page);

		await expect(settingsDialog(page)).toBeVisible();
	});

	test('Close shuts the settings and puts focus back on the Settings button', async ({ page }) => {
		await openSettings(page);

		await press(settingsDialog(page).getByRole('button', { name: 'Close' }));

		await expect(settingsDialog(page)).toBeHidden();
		await expect(settingsButton(page)).toBeFocused();
	});

	test('the Settings button is at least 44 by 44 pixels, so it is easy to tap', async ({ page }) => {
		const box = await settingsButton(page).boundingBox();

		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.height).toBeGreaterThanOrEqual(44);
	});
});

test.describe('date format', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.setFixedTime(IN_THE_YEAR);
		await page.goto('./');
		await makeFirstCard(page);
		await crossOff(page, 3);
	});

	test('dates follow the browser\'s own style until another format is chosen', async ({ page }) => {
		await openSettings(page);

		await expect(dateFormatBox(page)).toHaveValue('locale');
		// Playwright's browsers use US English unless told otherwise.
		await expect(dateBanner(page, 3)).toContainText('Jun 15, 2026');
	});

	test('choosing Day first shows completion dates day first', async ({ page }) => {
		await chooseDateFormat(page, 'day-first');

		await expect(dateBanner(page, 3)).toContainText('15/06/2026');
	});

	test('choosing Month first shows completion dates month first', async ({ page }) => {
		await chooseDateFormat(page, 'month-first');

		await expect(dateBanner(page, 3)).toContainText('06/15/2026');
	});

	test('choosing ISO shows completion dates as year, month and day', async ({ page }) => {
		await chooseDateFormat(page, 'iso');

		await expect(dateBanner(page, 3)).toContainText('2026-06-15');
	});

	test('the chosen date format is used when a completed square is opened', async ({ page }) => {
		await chooseDateFormat(page, 'iso');
		await closeSettings(page);

		await openSquare(page, 3);

		await expect(squareDialog(page)).toContainText('Completed 2026-06-15');
	});

	test('the chosen date format is used for squares completed afterwards', async ({ page }) => {
		await chooseDateFormat(page, 'day-first');
		await closeSettings(page);

		await crossOff(page, 4);

		await expect(dateBanner(page, 4)).toContainText('15/06/2026');
	});

	for (const format of ['day-first', 'month-first', 'iso']) {
		test(`a ${format} date in a square only wraps between its year and the rest`, async ({ page }) => {
			await chooseDateFormat(page, format);
			await closeSettings(page);

			const lineCounts = await dateBanner(page, 3).locator('.square-date-part')
				.evaluateAll((partEls) => partEls.map((partEl) => partEl.getClientRects().length));

			expect(lineCounts).toEqual([1, 1]);
		});
	}

	test('a date in the browser\'s own style can still wrap between its words, so it fits the square', async ({ page }) => {
		const isOverflowing = await dateBanner(page, 3).evaluate((bannerEl) => bannerEl.scrollWidth > bannerEl.clientWidth);

		expect(isOverflowing).toBe(false);
	});

	test('the chosen date format is used in the downloaded card', async ({ page }) => {
		await recordDrawnText(page);
		await chooseDateFormat(page, 'iso');
		await closeSettings(page);
		const downloading = page.waitForEvent('download');

		await press(page.getByRole('button', { name: 'Download card' }));
		await downloading;

		expect(await page.evaluate(() => globalThis.drawnText)).toContain('2026-06-15');
	});

	test('the chosen date format is remembered after the page is reloaded', async ({ page }) => {
		await chooseDateFormat(page, 'iso');

		await page.reload();

		await expect(dateBanner(page, 3)).toContainText('2026-06-15');
		await openSettings(page);
		await expect(dateFormatBox(page)).toHaveValue('iso');
	});
});

test.describe('locking a card when its year ends', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.setFixedTime(IN_THE_YEAR);
		await page.goto('./');
		await makeFirstCard(page);
		await crossOff(page, 3);
		// Both are remembered, so once the year ends the only thing that can hide the card's controls is the lock.
		await turnOnEditMode(page);
		await openSection(page, 'Make a card');
	});

	test('cards lock when their year ends until another choice is made', async ({ page }) => {
		await openSettings(page);

		await expect(yearEndOption(page, 'Lock the card')).toBeChecked();
	});

	test('a card can still be marked during its own year', async ({ page }) => {
		await openSquare(page, 4);

		await expect(squareDialog(page).getByRole('button', { name: 'Cross off' })).toBeVisible();
	});

	test('after its year ends, the card says it is locked', async ({ page }) => {
		await startNextYear(page);

		await expect(page.locator('.bingo-card')).toContainText('2026 has ended, so this card is locked.');
	});

	test('after its year ends, a square still to do cannot be marked', async ({ page }) => {
		await startNextYear(page);

		await openSquare(page, 4);

		await expect(squareDialog(page)).toContainText('2026 has ended, so this card is locked.');
		await expect(squareDialog(page).getByRole('button', { name: 'Cross off' })).toBeHidden();
		await expect(squareDialog(page).getByRole('button', { name: 'Add a photo' })).toBeHidden();
	});

	test('after its year ends, a completed square still opens to show its date', async ({ page }) => {
		await startNextYear(page);

		await openSquare(page, 3);

		await expect(squareDialog(page)).toContainText('Completed Jun 15, 2026');
	});

	test('after its year ends, a completed square cannot be changed', async ({ page }) => {
		await startNextYear(page);

		await openSquare(page, 3);

		await expect(squareDialog(page).getByRole('button')).toHaveText(['Close']);
	});

	test('after its year ends, the card\'s title, year and name cannot be edited', async ({ page }) => {
		await expect(page.getByRole('button', { name: 'Edit title, year or name' })).toBeVisible();

		await startNextYear(page);

		await expect(page.getByRole('button', { name: 'Edit title, year or name' })).toBeHidden();
	});

	test('after its year ends, the watermark cannot be added', async ({ page }) => {
		await startNextYear(page);

		await expect(page.locator('.card-form').getByRole('button', { name: 'Add watermark' })).toBeHidden();
	});

	test('after its year ends, the watermark cannot be changed or removed', async ({ page }) => {
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(page.locator('.card-watermark')).toBeVisible();

		await startNextYear(page);

		await expect(page.locator('.card-form').getByRole('button', { name: 'Change watermark' })).toBeHidden();
		await expect(page.locator('.card-form').getByRole('button', { name: 'Remove watermark' })).toBeHidden();
	});

	test('a new card can still be made in place of a locked one', async ({ page }) => {
		await startNextYear(page);

		await pressMakeCard(page);
		await press(page.getByRole('dialog', { name: 'Replace your card?' }).getByRole('button', { name: 'Replace card' }));

		await expect(page.locator('.bingo-card')).toContainText('Choose a square to mark it complete.');
	});

	test('choosing Keep it editable unlocks an ended card at once', async ({ page }) => {
		await startNextYear(page);

		await chooseYearEnd(page, 'Keep it editable');
		await closeSettings(page);
		await crossOff(page, 4);

		await expect(squareButton(page, 4)).toHaveAttribute('data-mark', 'cross');
		await expect(page.locator('.card-form').getByRole('button', { name: 'Add watermark' })).toBeVisible();
	});

	test('choosing Lock the card again locks an ended card at once', async ({ page }) => {
		await startNextYear(page);
		await chooseYearEnd(page, 'Keep it editable');

		await chooseYearEnd(page, 'Lock the card');
		await closeSettings(page);
		await openSquare(page, 4);

		await expect(squareDialog(page).getByRole('button', { name: 'Cross off' })).toBeHidden();
	});

	test('the year-end choice is remembered after the page is reloaded', async ({ page }) => {
		await chooseYearEnd(page, 'Keep it editable');

		await startNextYear(page);
		await openSettings(page);

		await expect(yearEndOption(page, 'Keep it editable')).toBeChecked();
	});

	test('a square whose dialog was open when the year ended is not marked', async ({ page }) => {
		await openSquare(page, 4);
		await page.clock.setFixedTime(NEXT_YEAR);

		await press(squareDialog(page).getByRole('button', { name: 'Cross off' }));

		await expect(squareDialog(page).getByRole('alert')).toContainText('the card\'s year has ended, so it is locked');
		await expect(dateBanner(page, 4)).toBeHidden();
	});
});

test.describe('copying settings to another device', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.setFixedTime(IN_THE_YEAR);
		await page.goto('./');
	});

	test('Export settings downloads a settings file holding the chosen settings', async ({ page }) => {
		await chooseDateFormat(page, 'month-first');
		await chooseYearEnd(page, 'Keep it editable');
		const downloading = page.waitForEvent('download');

		await press(settingsDialog(page).getByRole('button', { name: 'Export settings' }));

		const download = await downloading;
		const file = JSON.parse(await readFile(await download.path(), 'utf8'));

		expect(download.suggestedFilename()).toBe('hobby-bingo-settings.json');
		expect(file.app).toBe('hobby-bingo-settings');
		expect(file.settings).toEqual({ dateFormat: 'month-first', formatVersion: 2, theme: 'system', yearEnd: 'editable' });
	});

	test('importing a settings file uses its settings at once', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await makeFirstCard(page);
		await crossOff(page, 3);

		await importSettings(page, settingsFile(VALID_FILE));

		await expect(settingsDialog(page).getByRole('status')).toContainText('Your settings have been imported.');
		await expect(dateFormatBox(page)).toHaveValue('iso');
		await expect(yearEndOption(page, 'Keep it editable')).toBeChecked();
		await expect(dateBanner(page, 3)).toContainText('2026-06-15');
		await expect(page.getByRole('group', { name: 'Theme' }).getByRole('radio', { name: 'Dark' })).toBeChecked();
		await expect(page.locator('body')).toHaveCSS('background-color', DARK_BACKGROUND);
	});

	test('imported settings are remembered after the page is reloaded', async ({ page }) => {
		await importSettings(page, settingsFile(VALID_FILE));
		// The file is read before it is saved, so a reload any sooner could come before the save.
		await expect(settingsDialog(page).getByRole('status')).toContainText('Your settings have been imported.');

		await page.reload();
		await openSettings(page);

		await expect(dateFormatBox(page)).toHaveValue('iso');
	});

	test('a file that is not a settings file is refused and changes nothing', async ({ page }) => {
		await importSettings(page, { buffer: Buffer.from('not settings'), mimeType: 'application/json', name: 'notes.json' });

		await expect(settingsDialog(page).getByRole('alert')).toContainText('This is not a Hobby Bingo settings file');
		await expect(dateFormatBox(page)).toHaveValue('locale');
	});

	test('a settings file with a setting that is not valid is refused and changes nothing', async ({ page }) => {
		const damaged = { ...VALID_FILE, settings: { ...VALID_FILE.settings, yearEnd: 'archive' } };

		await importSettings(page, settingsFile(damaged));

		await expect(settingsDialog(page).getByRole('alert')).toContainText('This settings file is damaged');
		await expect(dateFormatBox(page)).toHaveValue('locale');
		await expect(yearEndOption(page, 'Lock the card')).toBeChecked();
	});

	test('a settings file from a newer version of the app is refused', async ({ page }) => {
		const newer = { ...VALID_FILE, settings: { ...VALID_FILE.settings, formatVersion: 99 } };

		await importSettings(page, settingsFile(newer));

		await expect(settingsDialog(page).getByRole('alert')).toContainText('newer version of Hobby Bingo');
		await expect(dateFormatBox(page)).toHaveValue('locale');
	});

	test('importing a good file after a refused one clears the message', async ({ page }) => {
		await importSettings(page, { buffer: Buffer.from('not settings'), mimeType: 'application/json', name: 'notes.json' });

		await importSettings(page, settingsFile(VALID_FILE));

		await expect(settingsDialog(page).getByRole('alert')).toBeHidden();
	});
});

/**
 * Chooses a date format in the settings, opening them first.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} value - The format's value: locale, day-first, month-first or iso.
 */
async function chooseDateFormat(page, value) {
	await openSettings(page);
	await dateFormatBox(page).selectOption(value);
}

/**
 * Chooses what happens to a card when its year ends, opening the settings first if they are closed.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The option's label: Lock the card or Keep it editable.
 */
async function chooseYearEnd(page, name) {
	if (!await settingsDialog(page).isVisible()) {
		await openSettings(page);
	}

	await press(yearEndOption(page, name));
	await expect(yearEndOption(page, name)).toBeChecked();
}

/**
 * Closes the settings with their Close button.
 * @param {import('@playwright/test').Page} page - The app page, with the settings open.
 */
async function closeSettings(page) {
	await press(settingsDialog(page).getByRole('button', { name: 'Close' }));
	await expect(settingsDialog(page)).toBeHidden();
}

/**
 * Finds the settings' date format list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The list.
 */
function dateFormatBox(page) {
	return settingsDialog(page).getByLabel('Date format');
}

/**
 * Presses Import settings and picks a file, opening the settings first if they are closed.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The file to pick.
 */
async function importSettings(page, file) {
	if (!await settingsDialog(page).isVisible()) {
		await openSettings(page);
	}

	const picker = page.waitForEvent('filechooser');

	await press(settingsDialog(page).getByRole('button', { name: 'Import settings' }));
	await (await picker).setFiles(file);
}

/**
 * Opens the settings with the header's Settings button.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function openSettings(page) {
	await press(settingsButton(page));
	await expect(settingsDialog(page)).toBeVisible();
}

/**
 * Finds the header's Settings button.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function settingsButton(page) {
	return page.getByRole('button', { name: 'Settings', exact: true });
}

/**
 * Finds the settings dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function settingsDialog(page) {
	return page.getByRole('dialog', { name: 'Settings' });
}

/**
 * Makes a settings file to import.
 * @param {object} contents - What the file holds.
 * @returns {{buffer: Buffer, mimeType: string, name: string}} The file.
 */
function settingsFile(contents) {
	return { buffer: Buffer.from(JSON.stringify(contents)), mimeType: 'application/json', name: 'hobby-bingo-settings.json' };
}

/**
 * Records every piece of text the page draws on a canvas, such as the dates on a downloaded card, in globalThis.drawnText.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function recordDrawnText(page) {
	await page.evaluate(() => {
		globalThis.drawnText = [];

		// A downloaded card may be drawn on either kind of canvas, depending on the browser.
		[globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D].filter(Boolean).forEach(({ prototype }) => {
			const { fillText } = prototype;

			prototype.fillText = function recordText(text, ...rest) {
				globalThis.drawnText.push(text);

				return fillText.call(this, text, ...rest);
			};
		});
	});
}

/**
 * Moves the clock past the end of the card's year and reloads, as when the app is opened in the new year.
 * @param {import('@playwright/test').Page} page - The app page, showing a card for 2026.
 */
async function startNextYear(page) {
	await page.clock.setFixedTime(NEXT_YEAR);
	await page.reload();
	await expect(cardSquares(page)).toHaveCount(25);
}

/**
 * Finds one of the year-end options in the settings.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The option's label: Lock the card or Keep it editable.
 * @returns {import('@playwright/test').Locator} The option's radio button.
 */
function yearEndOption(page, name) {
	return settingsDialog(page).getByRole('group', { name: 'When a card\'s year ends' }).getByRole('radio', { name });
}
