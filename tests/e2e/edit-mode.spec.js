/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        edit-mode.spec.js
 * Description: Browser tests for the Edit Mode toggle, which shows or hides the controls for editing a card and its squares.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { addPhoto, crossOff, editModeSwitch, makeFirstCard, openSection, openSquare, sectionToggle, squareDialog, turnOnEditMode } from './card-actions.js';
import { cardSquares, squareButton } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

const EDIT_SECTION = 'Edit your card';
const NOW = new Date('2027-03-10T12:00:00');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
});

test('there is no Edit Mode toggle until there is a card', async ({ page }) => {
	await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');

	await expect(editModeSwitch(page)).toBeHidden();
});

test('Edit Mode starts off, with the Edit your card section hidden', async ({ page }) => {
	await makeFirstCard(page);

	await expect(editModeSwitch(page)).not.toBeChecked();
	await expect(sectionToggle(page, EDIT_SECTION)).toBeHidden();
});

test('Edit Mode stays as it was left after a reload', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);

	await page.reload();
	await expect(editModeSwitch(page)).toBeChecked();
	await expect(sectionToggle(page, EDIT_SECTION)).toBeVisible();

	await press(editModeSwitch(page));
	await page.reload();
	await expect(cardSquares(page)).toHaveCount(25);

	await expect(editModeSwitch(page)).not.toBeChecked();
	await expect(sectionToggle(page, EDIT_SECTION)).toBeHidden();
});

test('Edit Mode turns on and off with the keyboard', async ({ page }) => {
	await makeFirstCard(page);
	await editModeSwitch(page).focus();

	await page.keyboard.press('Space');
	await expect(sectionToggle(page, EDIT_SECTION)).toBeVisible();
	await page.keyboard.press('Space');

	await expect(sectionToggle(page, EDIT_SECTION)).toBeHidden();
	await expect(editModeSwitch(page)).toBeFocused();
});

test('Edit your card comes back collapsed when it was left collapsed', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await press(sectionToggle(page, EDIT_SECTION));

	await press(editModeSwitch(page));
	await turnOnEditMode(page);

	await expect(sectionToggle(page, EDIT_SECTION)).toHaveAttribute('aria-expanded', 'false');
});

test('with Edit Mode off, a square still to do can be marked but its goal cannot be changed', async ({ page }) => {
	await makeFirstCard(page);

	await openSquare(page, 3);

	await expect(shownButtons(page)).toHaveText(['Add a photo', 'Cross off', 'Cancel']);
	await press(squareDialog(page).getByRole('button', { name: 'Cross off' }));
	await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
});

test('with Edit Mode off, a completed square shows its photo and date and can only be closed', async ({ page }) => {
	await makeFirstCard(page);
	await addPhoto(page, 3, await stripedImage(page));

	await openSquare(page, 3);

	await expect(squareDialog(page).getByAltText('Your photo for this square')).toBeVisible();
	await expect(squareDialog(page)).toContainText('Mar 10, 2027');
	await expect(shownButtons(page)).toHaveText(['Close']);
	await expect(squareDialog(page).getByRole('button', { name: 'Close' })).toBeFocused();
});

test('with Edit Mode on, every edit is offered', async ({ page }) => {
	await makeFirstCard(page);
	await addPhoto(page, 3, await stripedImage(page));
	await crossOff(page, 4);
	await turnOnEditMode(page);

	await openSquare(page, 2);
	await expect(shownButtons(page)).toHaveText(['Add a photo', 'Cross off', 'Change goal', 'Cancel']);
	await page.keyboard.press('Escape');
	await openSquare(page, 3);
	await expect(shownButtons(page)).toHaveText(['Change date', 'Change photo', 'Move photo', 'Undo square', 'Close']);
	await page.keyboard.press('Escape');
	await openSquare(page, 4);

	await expect(shownButtons(page)).toHaveText(['Change date', 'Add a photo', 'Undo square', 'Close']);
});

test('a locked card has no toggle and cannot be edited, even when Edit Mode was left on', async ({ page }) => {
	await makeFirstCard(page);
	await crossOff(page, 3);
	await turnOnEditMode(page);
	await page.clock.setFixedTime(new Date('2028-01-02T12:00:00'));

	await page.reload();
	await expect(cardSquares(page)).toHaveCount(25);

	await expect(editModeSwitch(page)).toBeHidden();
	await expect(sectionToggle(page, EDIT_SECTION)).toBeHidden();
	await openSquare(page, 3);
	await expect(shownButtons(page)).toHaveText(['Close']);
});

test('the watermark buttons do not need Edit Mode', async ({ page }) => {
	await makeFirstCard(page);

	await openSection(page, 'Make a card');

	await expect(page.locator('.card-form').getByRole('button', { name: 'Add watermark' })).toBeVisible();
});

/**
 * Finds the buttons the open square's dialog is offering.
 * @param {import('@playwright/test').Page} page - The app page, with a square's dialog open.
 * @returns {import('@playwright/test').Locator} The buttons that can be seen, in order.
 */
function shownButtons(page) {
	return squareDialog(page).getByRole('button');
}
