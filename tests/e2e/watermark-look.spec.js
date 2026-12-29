/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-look.spec.js
 * Description: Browser tests for adjusting the size and transparency of a card's watermark.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { addPhoto, applyWatermark, crossOff, makeFirstCard, openSection, pressMakeCard } from './card-actions.js';
import { cardSquares, dateBanner, squareButton, squarePhoto } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

const NOW = new Date('2027-03-10T12:00:00');
// The look every watermark has until it is adjusted.
const STANDARD = { opacity: 0.25, size: 0.8 };

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
	await makeFirstCard(page);
	await openSection(page, 'Make a card');
});

test.describe('the Adjust watermark button', () => {
	test('the button only shows when the card has a watermark', async ({ page }) => {
		await expect(adjustButton(page)).toBeHidden();

		await addWatermark(page);
		await expect(adjustButton(page)).toBeVisible();

		await press(page.locator('.card-form').getByRole('button', { name: 'Remove watermark' }));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Remove watermark' }));
		await expect(adjustButton(page)).toBeHidden();
	});

	test('a locked card\'s watermark cannot be adjusted', async ({ page }) => {
		await addWatermark(page);
		await page.clock.setFixedTime(new Date('2028-01-02T12:00:00'));

		await page.reload();
		await openSection(page, 'Make a card');
		await expect(cardWatermark(page)).toBeVisible();

		await expect(adjustButton(page)).toBeHidden();
	});

	test('the dialog\'s controls are at least 44 pixels high, so they are easy to tap', async ({ page }) => {
		await addWatermark(page);
		await openDialog(page);

		for (const control of await dialog(page).locator('button:visible, input').all()) {
			// The preview's squares cannot be pressed, and are as small as the preview makes them.
			if (await control.evaluate((el) => !el.closest('[inert]'))) {
				expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
			}
		}
	});
});

test.describe('adjusting the watermark', () => {
	test.beforeEach(async ({ page }) => {
		await addWatermark(page);
	});

	test('the sliders start at the look the watermark has', async ({ page }) => {
		await expectLook(page, cardWatermark(page), STANDARD);

		await openDialog(page);

		await expect(slider(page, 'Size')).toHaveValue('80');
		await expect(slider(page, 'Transparency')).toHaveValue('75');
		await expect(slider(page, 'Size')).toHaveAttribute('aria-valuetext', '80%');
		await expect(slider(page, 'Transparency')).toHaveAttribute('aria-valuetext', '75%');
	});

	test('the number beside each slider follows it', async ({ page }) => {
		await openDialog(page);
		await expect(values(page)).toHaveText(['80%', '75%']);

		await pressOn(page, 'Size', 'Home');
		await pressOn(page, 'Transparency', 'End');

		await expect(values(page)).toHaveText(['20%', '95%']);
	});

	test('moving the Transparency slider to the right makes the watermark fainter', async ({ page }) => {
		await openDialog(page);

		await pressOn(page, 'Transparency', 'ArrowRight');

		await expect(previewWatermark(page)).toHaveCSS('opacity', '0.2');
		await expect(values(page).last()).toHaveText('80%');
	});

	test('the preview leaves out completed squares, which stay on the card', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await crossOff(page, 12);

		await openDialog(page);

		await expect(dialog(page).locator('.card-square')).toHaveCount(25);
		await expect(dialog(page).locator('.square-photo:visible, .square-date-banner:visible, [data-mark]')).toHaveCount(0);
		await expectPreviewFits(page);

		await press(dialog(page).getByRole('button', { name: 'Cancel' }));
		await expect(squarePhoto(page, 3)).toBeVisible();
		await expect(squarePhoto(page, 3)).toHaveJSProperty('naturalWidth', 100);
		await expect(squareButton(page, 12)).toHaveAttribute('data-mark', 'cross');
		await expect(dateBanner(page, 12)).toBeVisible();
	});

	test('the preview follows the sliders while the card stays as it is', async ({ page }) => {
		await openDialog(page);

		await pressOn(page, 'Size', 'Home');
		await pressOn(page, 'Transparency', 'End');

		await expectLook(page, previewWatermark(page), { opacity: 0.05, size: 0.2 });
		await expectLook(page, cardWatermark(page), STANDARD);
		await expect(slider(page, 'Size')).toHaveAttribute('aria-valuetext', '20%');
	});

	test('the preview shows the whole card inside the dialog, and still does when the window changes size', async ({ page }) => {
		await openDialog(page);
		await expectPreviewFits(page);

		await page.setViewportSize({ height: 700, width: 360 });

		await expectPreviewFits(page);
	});

	test('saving changes the card, and the change is still there after a reload', async ({ page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'End');
		await pressOn(page, 'Transparency', 'Home');
		await save(page);

		await expectLook(page, cardWatermark(page), { opacity: 0.5, size: 1 });
		await expect(adjustButton(page)).toBeFocused();

		await page.reload();

		await expect(cardWatermark(page)).toBeVisible();
		await expectLook(page, cardWatermark(page), { opacity: 0.5, size: 1 });
	});

	for (const [way, close] of [
		['Cancel', (page) => press(dialog(page).getByRole('button', { name: 'Cancel' }))],
		['Escape', (page) => page.keyboard.press('Escape')],
	]) {
		test(`closing the dialog with ${way} leaves the watermark as it was`, async ({ page }) => {
			await openDialog(page);
			await pressOn(page, 'Size', 'Home');
			await close(page);
			await expect(dialog(page)).toBeHidden();

			await expectLook(page, cardWatermark(page), STANDARD);
			await openDialog(page);
			await expect(slider(page, 'Size')).toHaveValue('80');
		});
	}

	test('Use standard look puts both sliders back', async ({ page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'Home');
		await pressOn(page, 'Transparency', 'End');

		await press(dialog(page).getByRole('button', { name: 'Use standard look' }));

		await expect(slider(page, 'Size')).toHaveValue('80');
		await expect(slider(page, 'Transparency')).toHaveValue('75');
		await expectLook(page, previewWatermark(page), STANDARD);
	});

	test('goals are outlined only over a watermark more solid than the standard one', async ({ page }) => {
		const goal = cardSquares(page).first().locator('.card-square-goal');
		await expect(goal).toHaveCSS('text-shadow', 'none');

		await openDialog(page);
		await pressOn(page, 'Transparency', 'Home');
		await save(page);

		await expect(goal).not.toHaveCSS('text-shadow', 'none');
	});

	test('a new image keeps the look, and one added after removing the watermark has the standard look', async ({ page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'Home');
		await save(page);

		await applyWatermark(page, 'Change watermark', await stripedImage(page, { height: 200, width: 200 }));
		await expect(cardWatermark(page)).toHaveJSProperty('naturalWidth', 200);
		await expectLook(page, cardWatermark(page), { ...STANDARD, size: 0.2 });

		await press(page.locator('.card-form').getByRole('button', { name: 'Remove watermark' }));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Remove watermark' }));
		await expect(cardWatermark(page)).toBeHidden();
		await addWatermark(page);

		await expectLook(page, cardWatermark(page), STANDARD);
	});

	test('each card keeps its own look', async ({ page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'Home');
		await save(page);

		await pressMakeCard(page);
		await expect(page.getByRole('list', { name: 'Your cards' }).locator('.card-list-open')).toHaveCount(2);
		await expect(cardWatermark(page)).toBeVisible();

		await expectLook(page, cardWatermark(page), STANDARD);
	});

	test('a look saved after the watermark was removed in another tab is not kept for the next watermark', async ({ context, page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'Home');
		const otherPage = await context.newPage();
		await otherPage.clock.setFixedTime(NOW);
		await otherPage.goto('./');
		await openSection(otherPage, 'Make a card');
		await press(otherPage.locator('.card-form').getByRole('button', { name: 'Remove watermark' }));
		await press(otherPage.getByRole('dialog').getByRole('button', { name: 'Remove watermark' }));
		await expect(cardWatermark(otherPage)).toBeHidden();
		await otherPage.close();

		await save(page);
		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);
		await addWatermark(page);

		await expectLook(page, cardWatermark(page), STANDARD);
	});

	test('a look that cannot be saved shows a message and keeps the dialog open', async ({ page }) => {
		await openDialog(page);
		await pressOn(page, 'Size', 'Home');
		// The card's year ends while the dialog is open.
		await page.clock.setFixedTime(new Date('2028-01-02T12:00:00'));
		await press(dialog(page).getByRole('button', { name: 'Save changes' }));

		await expect(dialog(page).getByRole('alert')).toContainText('the card\'s year has ended');
		await expect(dialog(page)).toBeVisible();
		await expectLook(page, cardWatermark(page), STANDARD);
	});
});

/**
 * Puts a square image on the card as its watermark.
 * @param {import('@playwright/test').Page} page - The app page, showing a card with no watermark.
 */
async function addWatermark(page) {
	await applyWatermark(page, 'Add watermark', await stripedImage(page, { height: 300 }));
	await expect(cardWatermark(page)).toBeVisible();
}

/**
 * Finds the button that opens the dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function adjustButton(page) {
	return page.getByRole('button', { name: 'Adjust watermark' });
}

/**
 * Finds the watermark on the card itself, not the one in the preview.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The image.
 */
function cardWatermark(page) {
	return page.locator('.bingo-card .card-watermark');
}

/**
 * Finds the dialog that adjusts the watermark.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function dialog(page) {
	return page.getByRole('dialog', { name: 'Adjust the watermark' });
}

/**
 * Checks how large and how solid a watermark is.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {import('@playwright/test').Locator} imageEl - The watermark.
 * @param {{opacity: number, size: number}} look - Its opacity, and its width as a share of the grid's, both from 0 to 1.
 */
async function expectLook(page, imageEl, { opacity, size }) {
	await expect(imageEl).toHaveCSS('opacity', String(opacity));

	const share = await imageEl.evaluate((el) => el.offsetWidth / el.parentElement.offsetWidth);

	expect(share).toBeCloseTo(size, 1);
}

/**
 * Checks that the preview's copy of the card is as wide as the preview, and that none of it is cut off.
 * @param {import('@playwright/test').Page} page - The app page, with the dialog open.
 */
async function expectPreviewFits(page) {
	await expect(async () => {
		const preview = await dialog(page).locator('.watermark-look-preview').boundingBox();
		const board = await dialog(page).locator('.bingo-card-board').boundingBox();

		expect(Math.abs(board.width - preview.width)).toBeLessThanOrEqual(1);
		expect(Math.abs(board.height - preview.height)).toBeLessThanOrEqual(2);
	}).toPass({ timeout: 5000 });
}

/**
 * Opens the dialog.
 * @param {import('@playwright/test').Page} page - The app page, showing a card with a watermark.
 */
async function openDialog(page) {
	await openSection(page, 'Make a card');
	await press(adjustButton(page));
	await expect(dialog(page)).toBeVisible();
}

/**
 * Presses a key on one of the dialog's sliders.
 * @param {import('@playwright/test').Page} page - The app page, with the dialog open.
 * @param {string} name - The slider's label.
 * @param {string} key - The key, such as 'Home' for the lowest value.
 */
async function pressOn(page, name, key) {
	await slider(page, name).focus();
	await page.keyboard.press(key);
}

/**
 * Finds the watermark in the dialog's preview.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The image.
 */
function previewWatermark(page) {
	return dialog(page).locator('.card-watermark');
}

/**
 * Saves the look and waits for the dialog to close.
 * @param {import('@playwright/test').Page} page - The app page, with the dialog open.
 */
async function save(page) {
	await press(dialog(page).getByRole('button', { name: 'Save changes' }));
	await expect(dialog(page)).toBeHidden();
}

/**
 * Finds one of the dialog's sliders.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The slider's label.
 * @returns {import('@playwright/test').Locator} The slider.
 */
function slider(page, name) {
	return dialog(page).getByLabel(name);
}

/**
 * Finds the numbers beside the dialog's sliders.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The size, then the transparency.
 */
function values(page) {
	return dialog(page).locator('.watermark-look-value');
}
