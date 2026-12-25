/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-actions.js
 * Description: Shared browser test helpers that make a card and mark its squares, the way the user would.
 *
 * This file is part of Hobby Bingo.
 */

import { expect } from '@playwright/test';

import { cardSquares, squarePhoto } from './card-squares.js';
import { press } from './press.js';

/**
 * Adds a photo to a square without changing the crop, and waits for it to show.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The photo.
 */
export async function addPhoto(page, index, file) {
	await openSquare(page, index);
	await choosePhoto(page, file);
	await usePhoto(page);
	await expect(squarePhoto(page, index)).toBeVisible();
}

/**
 * Chooses an image in the form's Watermark image box and puts it on the card on show.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {string} buttonName - 'Add watermark' or 'Change watermark', whichever the form should be showing.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The image's file.
 */
export async function applyWatermark(page, buttonName, file) {
	await openSection(page, 'Make a card');
	await page.getByLabel('Watermark image').setInputFiles(file);
	await press(page.locator('.card-form').getByRole('button', { name: buttonName }));
}

/**
 * Presses Add a photo in the open square's dialog and picks a file.
 * @param {import('@playwright/test').Page} page - The app page, with a square's dialog open.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The file to pick.
 */
export async function choosePhoto(page, file) {
	const picker = page.waitForEvent('filechooser');

	await press(squareDialog(page).getByRole('button', { name: 'Add a photo' }));
	await (await picker).setFiles(file);
}

/**
 * Says yes to the question asked before an imported card replaces the saved copy of the same card.
 * @param {import('@playwright/test').Page} page - The app page, just after a card file was chosen.
 */
export async function confirmReplace(page) {
	await press(page.getByRole('dialog', { name: 'Replace your card?' }).getByRole('button', { name: 'Replace card' }));
}

/**
 * Crosses off a square and waits for the dialog to close.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 */
export async function crossOff(page, index) {
	await openSquare(page, index);
	await press(squareDialog(page).getByRole('button', { name: 'Cross off' }));
	await expect(squareDialog(page)).toBeHidden();
}

/**
 * Deletes a card from the Your cards list and says yes to the question, without waiting for it to go.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} title - The card's title, or enough of it to pick out one card.
 */
export async function deleteCard(page, title) {
	await openSection(page, 'Your cards');
	await press(page.getByRole('button', { name: `Delete ${title}` }));
	await press(page.getByRole('dialog', { name: 'Delete this card?' }).getByRole('button', { name: 'Delete card' }));
}

/**
 * Finds the Edit Mode toggle under the card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The toggle.
 */
export function editModeSwitch(page) {
	return page.getByRole('switch', { name: 'Edit Mode' });
}

/**
 * Presses Make card, leaving the form as it is, and waits for the card.
 * @param {import('@playwright/test').Page} page - The app page, with no card yet.
 */
export async function makeFirstCard(page) {
	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(cardSquares(page)).toHaveCount(25);
}

/**
 * Finds a field of the Make a card form. The dialog that edits a card has fields with the same labels.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} label - The field's label.
 * @returns {import('@playwright/test').Locator} The field.
 */
export function makerField(page, label) {
	return page.locator('.card-form').getByLabel(label);
}

/**
 * Opens one of the page's sections, unless it is open already. Make a card collapses each time a card is made.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The section's heading, such as 'Make a card'.
 */
export async function openSection(page, name) {
	const toggle = sectionToggle(page, name);

	if (await toggle.getAttribute('aria-expanded') === 'false') {
		await press(toggle);
	}

	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

/**
 * Opens a square's dialog.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 */
export async function openSquare(page, index) {
	await press(cardSquares(page).nth(index).getByRole('button'));
	await expect(squareDialog(page)).toBeVisible();
}

/**
 * Opens the Make a card section, which is collapsed while there is a card, and presses Make card.
 * @param {import('@playwright/test').Page} page - The app page.
 */
export async function pressMakeCard(page) {
	await openSection(page, 'Make a card');
	await press(page.getByRole('button', { name: 'Make card' }));
}

/**
 * Presses a key on one of the crop's sliders.
 * @param {import('@playwright/test').Page} page - The app page, with the crop showing.
 * @param {string} name - The slider's label.
 * @param {string} key - The key, such as 'Home' for the lowest value.
 */
export async function pressOnSlider(page, name, key) {
	const slider = squareDialog(page).getByLabel(name);

	// focus() does not wait for the crop step to show, and a hidden slider would miss the key.
	await expect(slider).toBeVisible();
	await slider.focus();
	await page.keyboard.press(key);
}

/**
 * Finds the button in a section's heading, which opens and collapses the section.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The section's heading, such as 'Make a card'.
 * @returns {import('@playwright/test').Locator} The button.
 */
export function sectionToggle(page, name) {
	return page.getByRole('heading', { name }).getByRole('button', { exact: true, name });
}

/**
 * Finds the dialog that marks a square complete.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
export function squareDialog(page) {
	return page.locator('.square-dialog');
}

/**
 * Turns on Edit Mode, which shows the controls that edit the card and its squares.
 * @param {import('@playwright/test').Page} page - The app page, showing a card with Edit Mode off.
 */
export async function turnOnEditMode(page) {
	await press(editModeSwitch(page));
	await expect(editModeSwitch(page)).toBeChecked();
}

/**
 * Presses Use photo and waits for the dialog to close.
 * @param {import('@playwright/test').Page} page - The app page, with the crop showing.
 */
export async function usePhoto(page) {
	await press(squareDialog(page).getByRole('button', { name: 'Use photo' }));
	await expect(squareDialog(page)).toBeHidden();
}
