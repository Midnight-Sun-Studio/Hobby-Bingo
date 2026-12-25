/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        multiple-cards.spec.js
 * Description: Browser tests for keeping several cards: the Your cards list, switching between cards and deleting one.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import {
	addPhoto, applyWatermark, crossOff, deleteCard, editModeSwitch, makeFirstCard, makerField, openSection, pressMakeCard, sectionToggle, turnOnEditMode,
} from './card-actions.js';
import { cardButtons, cardSquares, squareButton, squarePhoto } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

// A day in the cards' own year, so they are not locked.
const IN_THE_YEAR = new Date('2026-06-15T12:00:00');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(IN_THE_YEAR);
	await page.goto('./');
});

test.describe('the Your cards list', () => {
	test('it does not show until there is a card', async ({ page }) => {
		await expect(page.locator('.card-list')).toBeHidden();

		await makeFirstCard(page);

		await expect(cardButtons(page)).toHaveCount(1);
	});

	test('making another card keeps the first, and lists each with its title, year and name', async ({ page }) => {
		await makeCard(page, 'Club league', 'Sam');
		await makeCard(page, 'Army project');

		await expect(cardButtons(page)).toHaveCount(2);
		await expect(cardButtons(page).nth(0)).toContainText('Army project 2026');
		await expect(cardButtons(page).nth(1)).toContainText('Club league 2026');
		await expect(cardButtons(page).nth(1)).toContainText('Sam');
	});

	test('the card on show is marked, for screen readers too', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');

		await expect(cardButton(page, 'Army project')).toHaveAttribute('aria-current', 'true');
		await expect(cardButton(page, 'Army project').getByText('On show')).toBeVisible();
		await expect(cardButton(page, 'Club league')).not.toHaveAttribute('aria-current');
		await expect(cardButton(page, 'Club league').getByText('On show')).toBeHidden();
	});

	test('editing a card\'s title and name changes them in the list', async ({ page }) => {
		await makeCard(page, 'Club league');
		await turnOnEditMode(page);

		await press(page.getByRole('button', { name: 'Edit title, year or name' }));
		await page.locator('.card-details-dialog').getByLabel('Title').fill('Winter league');
		await page.locator('.card-details-dialog').getByLabel('Name or nickname').fill('Alex');
		await press(page.getByRole('button', { name: 'Save changes' }));

		await expect(cardButtons(page)).toHaveText([/Winter league 2026\s*Alex/]);
	});

	test('cards saved by version 1, which kept no record of the open card, are all listed', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		await page.evaluate(() => localStorage.clear());

		await page.reload();

		await expect(cardButtons(page)).toHaveCount(2);
		await expect(cardTitle(page)).toBeVisible();
	});

	test('a title that looks like HTML is shown as text', async ({ page }) => {
		await makeCard(page, '<b>Bold</b>');

		await expect(cardButtons(page).nth(0)).toContainText('<b>Bold</b> 2026');
	});

	test('its buttons are at least 44 pixels high, and long titles fit the narrowest phone', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });
		await makeCard(page, 'W'.repeat(60), 'M'.repeat(40));

		for (const button of await page.getByRole('list', { name: 'Your cards' }).getByRole('button').all()) {
			expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
		}

		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
	});
});

test.describe('switching between cards', () => {
	test('choosing a card shows it with its own goals and progress, and moves to its title', async ({ page }) => {
		await makeCard(page, 'Club league');
		await crossOff(page, 2);
		const goals = await cardSquares(page).allTextContents();
		await makeCard(page, 'Army project');
		await expect(squareButton(page, 2)).not.toHaveAttribute('data-mark');

		await press(cardButton(page, 'Club league'));

		await expect(cardTitle(page)).toHaveText('Club league 2026');
		await expect(cardTitle(page)).toBeFocused();
		await expect(cardSquares(page)).toHaveText(goals);
		await expect(squareButton(page, 2)).toHaveAttribute('data-mark', 'cross');
		await expect(cardButton(page, 'Club league')).toHaveAttribute('aria-current', 'true');
	});

	test('each card keeps its own photos and watermark', async ({ page }) => {
		await makeCard(page, 'Club league');
		await addPhoto(page, 3, await stripedImage(page));
		await applyWatermark(page, 'Add watermark', await stripedImage(page));
		await expect(page.locator('.card-watermark')).toBeVisible();
		await press(page.getByRole('button', { name: 'Clear image' }));
		await makeCard(page, 'Army project');
		await expect(page.locator('.card-watermark')).toBeHidden();
		await expect(squarePhoto(page, 3)).toBeHidden();

		await press(cardButton(page, 'Club league'));

		await expect(page.locator('.card-watermark')).toBeVisible();
		await expect(squarePhoto(page, 3)).toBeVisible();
	});

	test('a square marked after switching goes on the card on show alone', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		await press(cardButton(page, 'Club league'));
		await expect(cardTitle(page)).toHaveText('Club league 2026');

		await crossOff(page, 5);
		await press(cardButton(page, 'Army project'));
		await expect(cardTitle(page)).toHaveText('Army project 2026');

		await expect(squareButton(page, 5)).not.toHaveAttribute('data-mark');
	});

	test('the card chosen last opens after a reload, even if another was changed later', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		await press(cardButton(page, 'Club league'));
		await expect(cardTitle(page)).toHaveText('Club league 2026');

		await page.reload();

		await expect(cardTitle(page)).toHaveText('Club league 2026');
		await expect(cardButtons(page)).toHaveCount(2);
	});

	test('switching shows progress made on the card in another tab', async ({ context, page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		const otherTab = await openTab(context);
		await press(cardButton(otherTab, 'Club league'));
		await expect(cardTitle(otherTab)).toHaveText('Club league 2026');
		await crossOff(otherTab, 7);

		await press(cardButton(page, 'Club league'));

		await expect(squareButton(page, 7)).toHaveAttribute('data-mark', 'cross');
	});

	test('choosing a card that was deleted in another tab says so and takes it off the list', async ({ context, page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		const otherTab = await openTab(context);
		await deleteCard(otherTab, 'Club league');
		await expect(cardButtons(otherTab)).toHaveCount(1);

		await press(cardButton(page, 'Club league'));

		await expect(page.locator('.card-list').getByRole('alert')).toContainText('no longer saved');
		await expect(cardButtons(page)).toHaveCount(1);
		await expect(cardTitle(page)).toHaveText('Army project 2026');
	});

	test('choosing the only card after it was deleted in another tab says so and puts the page back as it was before there was one', async ({ context, page }) => {
		await makeCard(page, 'Club league');
		const otherTab = await openTab(context);
		await deleteCard(otherTab, 'Club league');
		await expect(otherTab.locator('.bingo-card')).toBeHidden();

		await press(cardButton(page, 'Club league'));

		await expect(page.locator('.card-list').getByRole('alert')).toContainText('no longer saved');
		await expect(page.locator('.bingo-card')).toBeHidden();
		await expect(page.getByText('Choose a card to see it')).toBeHidden();
		await expect(sectionToggle(page, 'Make a card')).toHaveAttribute('aria-expanded', 'true');

		await makeCard(page, 'Army project');
		await expect(page.locator('.card-list').getByRole('alert')).toBeHidden();
		await expect(cardButtons(page)).toHaveCount(1);
	});

	test('choosing the card on show after it was deleted in another tab says so and opens another', async ({ context, page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		const otherTab = await openTab(context);
		await deleteCard(otherTab, 'Army project');
		await expect(cardButtons(otherTab)).toHaveCount(1);

		await press(cardButton(page, 'Army project'));

		await expect(cardTitle(page)).toHaveText('Club league 2026');
		await expect(page.locator('.card-list').getByRole('alert')).toContainText('no longer saved');
	});

	test('a card that cannot be opened says so and leaves the card on show', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');
		await blockDatabase(page);

		await press(cardButton(page, 'Club league'));

		await expect(page.locator('.card-list').getByRole('alert')).toContainText('could not be opened');
		await expect(cardTitle(page)).toHaveText('Army project 2026');
	});

	test('a card can be chosen with the keyboard', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');

		await cardButton(page, 'Club league').focus();
		await page.keyboard.press('Enter');

		await expect(cardTitle(page)).toHaveText('Club league 2026');
	});
});

test.describe('deleting a card', () => {
	test('it asks first, naming the card, and Keep card changes nothing', async ({ page }) => {
		await makeCard(page, 'Club league', 'Sam');

		await press(page.getByRole('button', { name: 'Delete Club league' }));
		const dialog = page.getByRole('dialog', { name: 'Delete this card?' });
		await expect(dialog).toContainText('“Club league 2026, Sam”');
		await press(dialog.getByRole('button', { name: 'Keep card' }));

		await expect(dialog).toBeHidden();
		await expect(cardButtons(page)).toHaveCount(1);
		await expect(page.getByRole('button', { name: 'Delete Club league' })).toBeFocused();
	});

	test('deleting a card that is not on show leaves the one on show', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');

		await deleteCard(page, 'Club league');

		await expect(cardButtons(page)).toHaveCount(1);
		await expect(cardTitle(page)).toHaveText('Army project 2026');
		await expect(sectionToggle(page, 'Your cards')).toBeFocused();
		await page.reload();
		await expect(cardButtons(page)).toHaveCount(1);
	});

	test('deleting the card on show opens another', async ({ page }) => {
		await makeCard(page, 'Club league');
		await makeCard(page, 'Army project');

		await deleteCard(page, 'Army project');

		await expect(cardTitle(page)).toHaveText('Club league 2026');
		await expect(cardButton(page, 'Club league')).toHaveAttribute('aria-current', 'true');
		await expect(sectionToggle(page, 'Your cards')).toBeFocused();
	});

	test('deleting the last card puts the page back as it was before there was one', async ({ page }) => {
		await makeCard(page, 'Club league');
		await turnOnEditMode(page);

		await deleteCard(page, 'Club league');

		await expect(page.locator('.bingo-card')).toBeHidden();
		await expect(page.locator('.card-list')).toBeHidden();
		await expect(page.locator('.card-downloads')).toBeHidden();
		await expect(page.locator('.card-edit')).toBeHidden();
		await expect(editModeSwitch(page)).toBeHidden();
		await expect(page.getByRole('button', { name: 'Export card' })).toBeHidden();
		await expect(sectionToggle(page, 'Make a card')).toHaveAttribute('aria-expanded', 'true');
		await expect(sectionToggle(page, 'Make a card')).toBeFocused();
		await expect(page.getByRole('button', { name: 'Add watermark' })).toBeHidden();
	});

	test('a card can be made after the last one is deleted', async ({ page }) => {
		await makeCard(page, 'Club league');
		await deleteCard(page, 'Club league');
		await expect(page.locator('.bingo-card')).toBeHidden();

		await makeCard(page, 'Army project');

		await expect(cardButtons(page)).toHaveCount(1);
		await expect(page.getByRole('button', { name: 'Export card' })).toBeVisible();
		await expect(page.locator('.card-downloads')).toBeVisible();
	});

	test('a card that is locked because its year has ended can be deleted', async ({ page }) => {
		await makeCard(page, 'Club league');
		await page.clock.setFixedTime(new Date('2027-01-01T12:00:00'));
		await page.reload();
		await expect(page.locator('.bingo-card')).toContainText('this card is locked');

		await deleteCard(page, 'Club league');

		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('a card that cannot be deleted says so and stays', async ({ page }) => {
		await makeCard(page, 'Club league');
		await blockDatabase(page);

		await deleteCard(page, 'Club league');

		await expect(page.locator('.card-list').getByRole('alert')).toContainText('could not be deleted');
		await expect(cardButtons(page)).toHaveCount(1);
		await expect(cardTitle(page)).toHaveText('Club league 2026');
	});
});

/**
 * Makes every later use of the saved cards fail, the way it does when the browser blocks storage.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function blockDatabase(page) {
	await page.evaluate(() => {
		IDBFactory.prototype.open = () => {
			throw new DOMException('Blocked', 'SecurityError');
		};
	});
}

/**
 * Finds a card's button in the Your cards list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} title - The card's title.
 * @returns {import('@playwright/test').Locator} The button that shows the card.
 */
function cardButton(page, title) {
	return cardButtons(page).filter({ hasText: title });
}

/**
 * Finds the title of the card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The title.
 */
function cardTitle(page) {
	return page.locator('.bingo-card-title');
}

/**
 * Makes a card and waits for it to be on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} title - The card's title.
 * @param {string} [name] - Its name or nickname.
 */
async function makeCard(page, title, name = '') {
	await openSection(page, 'Make a card');
	await makerField(page, 'Title').fill(title);
	await makerField(page, 'Name or nickname').fill(name);
	await pressMakeCard(page);
	await expect(cardTitle(page)).toHaveText(`${title} 2026`);
	await expect(cardTitle(page)).toBeFocused();
}

/**
 * Opens the app in another tab that shares this one's saved cards.
 * @param {import('@playwright/test').BrowserContext} context - The first tab's browser context.
 * @returns {Promise<import('@playwright/test').Page>} The other tab, showing a card.
 */
async function openTab(context) {
	const otherTab = await context.newPage();

	await otherTab.clock.setFixedTime(IN_THE_YEAR);
	await otherTab.goto('./');
	await expect(cardSquares(otherTab)).toHaveCount(25);

	return otherTab;
}
