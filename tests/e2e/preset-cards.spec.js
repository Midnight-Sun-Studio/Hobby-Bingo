/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        preset-cards.spec.js
 * Description: Browser tests for making a card from a preset in the Grid size list, and for how the form and the card behave.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { PRESET_CARDS } from '../../src/card/preset-cards.js';
import { crossOff, deleteCard, editModeSwitch, makerField, openSection } from './card-actions.js';
import { cardSquares, expectGoalsFit, squareButton } from './card-squares.js';
import { stripedImage } from './image-files.js';
import { press } from './press.js';

const AFTER_THE_YEAR = new Date('2027-01-02T12:00:00');
// The app uses each device's own font, so these tests choose one, or their result would depend on the computer running
// them. Arial and Liberation Sans have the same widths, close to the fonts phones use. Verdana and DejaVu Sans are the
// widest fonts a computer is likely to use.
const FONT_CASES = [
	{ font: 'Arial, "Liberation Sans"', name: 'a phone', viewport: { height: 844, width: 390 } },
	{ font: 'Verdana, "DejaVu Sans"', name: 'a computer with a wide font', viewport: { height: 800, width: 1280 } },
];
// In December the form starts on next year, so the preset has to change the year.
const IN_DECEMBER = new Date('2026-12-27T12:00:00');
const NARROWEST_PHONE = { height: 568, width: 320 };
const [PAINTING, GAMING] = PRESET_CARDS;
// The smallest text allowed for a goal with a long word on a phone, in pixels.
const SMALLEST_FONT_PX = 10;

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(IN_DECEMBER);
	await page.goto('./');
});

test('the Grid size list offers both presets by name after the ordinary sizes', async ({ page }) => {
	await expect(makerField(page, 'Grid size').locator('option')).toHaveText([
		'5 by 5 (25 squares)', '7 by 7 (49 squares)', '9 by 9 (81 squares)', PAINTING.title, GAMING.title,
	]);
	await expect(makerField(page, 'Grid size')).toHaveValue('5');
});

test('choosing a preset fills in its title, and sets its year and centre square', async ({ page }) => {
	await choosePreset(page, PAINTING);

	await expect(makerField(page, 'Title')).toHaveValue(PAINTING.title);
	await expect(makerField(page, 'Title')).toBeEditable();
	await expect(makerField(page, 'Year')).toHaveValue('2026');
	await expect(makerField(page, 'Year')).toBeDisabled();
	await expect(makerField(page, 'Centre square')).toHaveValue('Paint Anything');
	await expect(makerField(page, 'Centre square')).toBeDisabled();
});

test('the hint under Grid size says why the year and centre square cannot be changed', async ({ page }) => {
	await choosePreset(page, GAMING);

	await expect(makerField(page, 'Grid size')).toHaveAccessibleDescription(/preset card.*year and centre square cannot be changed/);
});

test('going back to an ordinary size brings back the title, year and centre square', async ({ page }) => {
	await makerField(page, 'Title').fill('Pile of shame');
	await makerField(page, 'Centre square').selectOption('Lord of War or Behemoth');
	await choosePreset(page, PAINTING);
	await choosePreset(page, GAMING);

	await makerField(page, 'Grid size').selectOption('7');

	await expect(makerField(page, 'Title')).toHaveValue('Pile of shame');
	await expect(makerField(page, 'Year')).toHaveValue('2027');
	await expect(makerField(page, 'Year')).toBeEnabled();
	await expect(makerField(page, 'Year').locator('option')).toHaveText(['2026', '2027']);
	await expect(makerField(page, 'Centre square')).toHaveValue('Lord of War or Behemoth');
	await expect(makerField(page, 'Centre square')).toBeEnabled();
	await expect(makerField(page, 'Grid size')).toHaveAccessibleDescription(/larger grid is a bigger challenge/);
});

test('choosing a preset clears the message about an empty title', async ({ page }) => {
	await makerField(page, 'Title').fill('');
	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(page.getByText('Enter a title for your card.')).toBeVisible();

	await choosePreset(page, PAINTING);

	await expect(page.getByText('Enter a title for your card.')).toBeHidden();
	await expect(makerField(page, 'Title')).not.toHaveAttribute('aria-invalid');
});

test('the form is back to an ordinary card after a reload', async ({ page }) => {
	await choosePreset(page, PAINTING);

	await page.reload();

	await expect(makerField(page, 'Grid size')).toHaveValue('5');
	await expect(makerField(page, 'Year')).toBeEnabled();
	await expect(makerField(page, 'Year')).toHaveValue('2027');
	await expect(makerField(page, 'Centre square')).toBeEnabled();
	await expect(makerField(page, 'Centre square')).toHaveValue('Any Model');
});

for (const preset of PRESET_CARDS) {
	test(`${preset.title} makes a card with every goal in its set square, and keeps it after a reload`, async ({ page }) => {
		await makePresetCard(page, preset);
		await expectPresetCard(page, preset);

		await page.reload();

		await expectPresetCard(page, preset);
	});

	test(`every goal of ${preset.title} fits its square on this screen and on the narrowest phone`, async ({ page }) => {
		await makePresetCard(page, preset);
		await expectGoalsFit(page, SMALLEST_FONT_PX);

		await page.setViewportSize(NARROWEST_PHONE);

		await expectGoalsFit(page, SMALLEST_FONT_PX);
	});

	for (const { font, name, viewport } of FONT_CASES) {
		test(`no word of ${preset.title} is split across two lines on ${name}`, async ({ page }) => {
			await page.setViewportSize(viewport);
			await page.addStyleTag({ content: `body { font-family: ${font}; }` });
			await makePresetCard(page, preset);

			expect(await splitWords(page)).toEqual([]);
		});
	}

	test(`${preset.title} is the same after it is exported, deleted and imported`, async ({ page }) => {
		await makePresetCard(page, preset);
		await openSection(page, 'Back up or share your card');
		const downloading = page.waitForEvent('download');

		await press(page.getByRole('button', { name: 'Export card' }));

		const buffer = await readFile(await (await downloading).path());

		await deleteCard(page, preset.title);
		await expect(cardSquares(page)).toHaveCount(0);
		await page.locator('.backup-file-input').setInputFiles({ buffer, mimeType: 'application/json', name: 'card.json' });

		await expectPresetCard(page, preset);
	});
}

test('a preset card can have its own title, name and watermark', async ({ page }) => {
	await choosePreset(page, PAINTING);
	await makerField(page, 'Title').fill('Bunker challenge');
	await makerField(page, 'Name or nickname').fill('Pile of shame');
	await makerField(page, 'Watermark image').setInputFiles(await stripedImage(page));
	await press(page.getByRole('button', { name: 'Make card' }));

	await expect(page.locator('.bingo-card-title')).toHaveText('Bunker challenge 2026');
	await expect(page.locator('.bingo-card-name')).toHaveText('Pile of shame');
	await expect(page.locator('.card-watermark')).toBeVisible();
	await expect(cardSquares(page)).toHaveText([...PAINTING.goals]);
});

test('an ordinary card made after a preset card has only ordinary goals', async ({ page }) => {
	await makePresetCard(page, PAINTING);
	await openSection(page, 'Make a card');
	await makerField(page, 'Grid size').selectOption('5');
	await press(page.getByRole('button', { name: 'Make card' }));

	await expect(page.locator('.bingo-card-title')).toHaveText('My Hobby Bingo 2027');
	await expect(cardSquares(page).nth(12)).toHaveText('Any Model');

	const goals = await cardSquares(page).allTextContents();

	expect(goals.filter((goal) => PAINTING.goals.includes(goal.trim()))).toEqual([]);
});

test('goals without a long word keep their usual size', async ({ page }) => {
	await makePresetCard(page, PAINTING);

	const [usual, centre] = await Promise.all([squareButton(page, 0), squareButton(page, 12)].map((button) => button.evaluate((el) => getComputedStyle(el).fontSize)));

	expect(usual).toBe(centre);
	expect(Number.parseFloat(usual)).toBeGreaterThanOrEqual(12);
});

test('a square of a preset card can be crossed off', async ({ page }) => {
	await makePresetCard(page, GAMING);

	await crossOff(page, 12);

	await expect(squareButton(page, 12)).toHaveAttribute('data-mark', 'cross');
});

test.describe('after 2026 has ended', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.setFixedTime(AFTER_THE_YEAR);
		await page.reload();
	});

	test('a preset card is still for 2026, and is locked', async ({ page }) => {
		await makePresetCard(page, PAINTING);

		await expectPresetCard(page, PAINTING);
		await expect(page.getByText('2026 has ended, so this card is locked.')).toBeVisible();
		await expect(editModeSwitch(page)).toBeHidden();
	});

	test('a preset card is not locked when the setting keeps cards editable', async ({ page }) => {
		await press(page.getByRole('button', { exact: true, name: 'Settings' }));
		await page.getByLabel('Keep it editable').check();
		await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { exact: true, name: 'Close' }));

		await makePresetCard(page, PAINTING);

		await expect(page.getByText('Choose a square to mark it complete.')).toBeVisible();
	});

	test('an ordinary card still cannot be made for 2026', async ({ page }) => {
		await choosePreset(page, PAINTING);
		await makerField(page, 'Grid size').selectOption('5');

		await expect(makerField(page, 'Year').locator('option')).toHaveText(['2027', '2028']);
	});
});

/**
 * Chooses a preset in the Make a card form.
 * @param {import('@playwright/test').Page} page - The app page, with the form open.
 * @param {import('../../src/card/preset-cards.js').PresetCard} preset - The preset.
 */
async function choosePreset(page, preset) {
	await makerField(page, 'Grid size').selectOption({ label: preset.title });
}

/**
 * Checks that the card on show is the preset, with every goal in its set square.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {import('../../src/card/preset-cards.js').PresetCard} preset - The preset.
 */
async function expectPresetCard(page, preset) {
	await expect(page.locator('.bingo-card-title')).toHaveText(preset.title);
	await expect(cardSquares(page)).toHaveText([...preset.goals]);
}

/**
 * Makes a card from a preset, leaving the rest of the form as it is, and waits for it to show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {import('../../src/card/preset-cards.js').PresetCard} preset - The preset.
 */
async function makePresetCard(page, preset) {
	await openSection(page, 'Make a card');
	await choosePreset(page, preset);
	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(page.locator('.bingo-card-title')).toBeFocused();
}

/**
 * Finds the words on the card that start on one line and end on another.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @returns {Promise<string[]>} The words, or an empty list when every word is whole.
 */
async function splitWords(page) {
	const goals = page.locator('.card-square-goal');

	return goals.evaluateAll((goalEls) => goalEls.flatMap(({ firstChild }) => [...firstChild.data.matchAll(/\S+/g)].filter(({ 0: word, index }) => {
		const range = document.createRange();

		range.setStart(firstChild, index);
		range.setEnd(firstChild, index + word.length);

		return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1;
	}).map(([word]) => word)));
}
