/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        saved-card.spec.js
 * Description: Browser tests for keeping the card on this device: opening it again later, and asking before it is replaced.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { applyWatermark, confirmReplace, crossOff, makeFirstCard, makerField } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

test.describe('saved card', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('./');
	});

	test('no card shows before one has been made', async ({ page }) => {
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('the card is still there after a reload', async ({ page }) => {
		await makerField(page, 'Title').fill('Kept card');
		await makerField(page, 'Name or nickname').fill('Pile of shame');
		await makeFirstCard(page);
		const title = await page.locator('.bingo-card-title').textContent();
		const goals = await cardSquares(page).allTextContents();

		await page.reload();

		await expect(page.locator('.bingo-card-title')).toHaveText(title);
		await expect(page.locator('.bingo-card-name')).toHaveText('Pile of shame');
		await expect(cardSquares(page)).toHaveText(goals);
	});

	test('a watermark chosen in the form is still there after a reload', async ({ page }) => {
		await page.getByLabel('Watermark image').setInputFiles(await stripedImage(page));
		await makeFirstCard(page);

		await page.reload();

		await expect(watermark(page)).toBeVisible();
		await expect(watermark(page)).toHaveJSProperty('naturalWidth', 300);
	});

	test('a watermark added later is still there after a reload', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(watermark(page)).toBeVisible();

		await page.reload();

		await expect(watermark(page)).toBeVisible();
	});

	test('a removed watermark stays removed after a reload', async ({ page }) => {
		await makeFirstCard(page);
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await press(page.locator('.card-form').getByRole('button', { name: 'Remove watermark' }));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Remove watermark' }));
		await expect(watermark(page)).toBeHidden();

		await page.reload();

		await expect(cardSquares(page)).toHaveCount(25);
		await expect(watermark(page)).toBeHidden();
	});

	test('a large watermark is shrunk before it is saved', async ({ page }) => {
		await page.getByLabel('Watermark image').setInputFiles(await stripedImage(page, { height: 1000, width: 3000 }));
		await makeFirstCard(page);

		await expect(watermark(page)).toHaveJSProperty('naturalWidth', 1000);
	});

	test('making another card asks before replacing the saved one', async ({ page }) => {
		await makeFirstCard(page);

		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByRole('dialog', { name: 'Replace your card?' })).toBeVisible();
	});

	test('keeping the card leaves it and its progress as they were', async ({ page }) => {
		await makeFirstCard(page);
		await crossOff(page, 0);
		const squares = await cardSquares(page).allTextContents();

		await makerField(page, 'Title').fill('Another card');
		await press(page.getByRole('button', { name: 'Make card' }));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Keep card' }));

		await expect(cardSquares(page)).toHaveText(squares);
		await page.reload();
		await expect(cardSquares(page)).toHaveText(squares);
	});

	test('the new card is the one that opens after a reload', async ({ page }) => {
		await makeFirstCard(page);
		await makerField(page, 'Title').fill('Another card');
		await press(page.getByRole('button', { name: 'Make card' }));
		await confirmReplace(page);
		await expect(page.locator('.bingo-card-title')).toContainText('Another card');

		await page.reload();

		await expect(page.locator('.bingo-card-title')).toContainText('Another card');
	});

	test('a mistake in the form is shown before the question is asked', async ({ page }) => {
		await makeFirstCard(page);

		await makerField(page, 'Title').fill('');
		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByText('Enter a title for your card.')).toBeVisible();
		await expect(page.getByRole('dialog')).toBeHidden();
	});

	test('a full device shows a clear message and makes no card', async ({ page }) => {
		await fillDevice(page);

		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByRole('alert')).toContainText('no room left');
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('a watermark that cannot be saved shows a message and is not put on the card', async ({ page }) => {
		await makeFirstCard(page);
		await fillDevice(page);

		await applyWatermark(page, 'Add watermark', await stripedImage(page));

		await expect(page.getByLabel('Watermark image')).toHaveAccessibleDescription(/no room left/);
		await expect(page.getByLabel('Watermark image')).toBeFocused();
		await expect(watermark(page)).toBeHidden();
	});

	test('a saved card that cannot be opened shows a message', async ({ page }) => {
		await page.addInitScript(() => {
			IDBFactory.prototype.open = () => {
				throw new DOMException('Blocked', 'SecurityError');
			};
		});

		await page.reload();

		await expect(page.getByRole('alert')).toContainText('could not be opened');
	});
});

/**
 * Makes every later save fail the way it does when the device has no room left.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function fillDevice(page) {
	await page.evaluate(() => {
		IDBObjectStore.prototype.put = () => {
			throw new DOMException('No room', 'QuotaExceededError');
		};
	});
}

/**
 * Finds the watermark on the card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The watermark image, which is decorative and so has no role or name.
 */
function watermark(page) {
	return page.locator('.card-watermark');
}
