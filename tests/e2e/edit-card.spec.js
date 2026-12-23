/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        edit-card.spec.js
 * Description: Browser tests for editing a card's title, year and name after it is made.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { crossOff, makeFirstCard, turnOnEditMode } from './card-actions.js';
import { cardSquares, squareButton } from './card-squares.js';
import { press } from './press.js';

const NOW = new Date('2027-03-10T12:00:00');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
});

test('there is nothing to edit until a card is made', async ({ page }) => {
	await expect(editButton(page)).toBeHidden();
});

test('the title, year and name can be changed, and stay changed after a reload', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await press(editButton(page));

	await editDialog(page).getByLabel('Title').fill('Tanks');
	await editDialog(page).getByLabel('Year').selectOption('2028');
	await editDialog(page).getByLabel('Name or nickname').fill('Pile of shame');
	await saveChanges(page);

	await expect(editDialog(page)).toBeHidden();
	await expect(cardSection(page)).toContainText('Tanks 2028');
	await expect(cardSection(page)).toContainText('Pile of shame');
	await page.reload();
	await expect(cardSection(page)).toContainText('Tanks 2028');
	await expect(cardSection(page)).toContainText('Pile of shame');
});

test('the dialog starts with the card\'s own details', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);

	await press(editButton(page));

	await expect(editDialog(page).getByLabel('Title')).toHaveValue('My Hobby Bingo');
	await expect(editDialog(page).getByLabel('Year')).toHaveValue('2027');
	await expect(editDialog(page).getByLabel('Name or nickname')).toHaveValue('');
});

test('editing the details keeps the goals and completed squares', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await crossOff(page, 3);
	const goals = await cardSquares(page).locator('.card-square-goal').allTextContents();
	await press(editButton(page));

	await editDialog(page).getByLabel('Title').fill('Tanks');
	await saveChanges(page);
	await expect(cardSection(page)).toContainText('Tanks 2027');

	await expect(cardSquares(page).locator('.card-square-goal')).toHaveText(goals);
	await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
});

test('a change to the details records when it was made, and a change to a square does not', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await page.clock.setFixedTime(new Date('2027-04-01T12:00:00Z'));
	await press(editButton(page));
	await editDialog(page).getByLabel('Title').fill('Tanks');
	await saveChanges(page);
	await expect(editDialog(page)).toBeHidden();

	await page.clock.setFixedTime(new Date('2027-05-01T12:00:00Z'));
	await crossOff(page, 3);

	const changedAt = await page.evaluate(async () => {
		const { loadCards } = await import(new URL('storage/card-storage.js', document.baseURI).href);

		return (await loadCards())[0].detailsUpdatedAt;
	});

	expect(changedAt).toBe('2027-04-01T12:00:00.000Z');
});

test('an empty title shows a message and changes nothing', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await press(editButton(page));

	await editDialog(page).getByLabel('Title').fill('');
	await saveChanges(page);

	await expect(editDialog(page).getByLabel('Title')).toHaveAccessibleDescription('Enter a title for your card.');
	await expect(editDialog(page).getByLabel('Title')).toBeFocused();
	await expect(cardSection(page)).toContainText('My Hobby Bingo 2027');
});

test('cancelling changes nothing and returns focus to the button', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await press(editButton(page));

	await editDialog(page).getByLabel('Title').fill('Tanks');
	await press(editDialog(page).getByRole('button', { name: 'Cancel' }));

	await expect(cardSection(page)).toContainText('My Hobby Bingo 2027');
	await expect(editButton(page)).toBeFocused();
});

test('a change that cannot be saved shows a message and keeps the old title', async ({ page }) => {
	await makeFirstCard(page);
	await turnOnEditMode(page);
	await page.evaluate(() => {
		IDBObjectStore.prototype.put = () => {
			throw new DOMException('No room', 'QuotaExceededError');
		};
	});
	await press(editButton(page));

	await editDialog(page).getByLabel('Title').fill('Tanks');
	await saveChanges(page);

	await expect(editDialog(page).getByRole('alert')).toContainText('no room left');
	await expect(cardSection(page)).toContainText('My Hobby Bingo 2027');
});

/**
 * Finds the section that shows the card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The section.
 */
function cardSection(page) {
	return page.locator('.bingo-card');
}

/**
 * Finds the button that opens the dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function editButton(page) {
	return page.getByRole('button', { name: 'Edit title, year or name' });
}

/**
 * Finds the dialog that edits the card's details.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function editDialog(page) {
	return page.getByRole('dialog', { name: 'Edit title, year or name' });
}

/**
 * Presses Save changes.
 * @param {import('@playwright/test').Page} page - The app page, with the dialog open.
 */
async function saveChanges(page) {
	await press(editDialog(page).getByRole('button', { name: 'Save changes' }));
}
