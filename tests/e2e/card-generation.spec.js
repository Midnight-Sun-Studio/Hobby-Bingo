/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-generation.spec.js
 * Description: Browser tests for making a card: the title, year and name form, and viewing the 5x5 card it makes.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { NAME_MAX_LENGTH, TITLE_MAX_LENGTH } from '../../src/card/card-details.js';
import { DEFAULT_GOALS } from '../../src/card/default-goals.js';
import { confirmReplace, makerField, openSection } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { press } from './press.js';

// A fixed moment in December, when people make next year's card; the device's own time zone reads it as 2026.
const NOW = new Date('2026-12-14T12:00:00');
// Text smaller than this is hard to read on a phone.
const SMALLEST_LEGIBLE_FONT_PX = 12;

test.describe('card generation', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.setFixedTime(NOW);
		await page.goto('./');
	});

	test('the Make a card form offers this year and next year', async ({ page }) => {
		await expect(makerField(page, 'Year').locator('option')).toHaveText(['2026', '2027']);
	});

	test('in December the year starts on next year', async ({ page }) => {
		await expect(makerField(page, 'Year')).toHaveValue('2027');
	});

	test('outside December the year starts on this year', async ({ page }) => {
		await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'));
		await page.reload();

		await expect(makerField(page, 'Year')).toHaveValue('2026');
	});

	test('making a card shows a grid of 25 squares', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });

		await expect(cardSquares(page)).toHaveCount(25);
	});

	test('the squares are laid out as 5 rows of 5', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });
		await expect(cardSquares(page)).toHaveCount(25);

		const boxes = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => {
			const box = squareEl.getBoundingClientRect();

			return { left: Math.round(box.left), top: Math.round(box.top) };
		}));

		expect(new Set(boxes.map(({ left }) => left)).size).toBe(5);
		expect(new Set(boxes.map(({ top }) => top)).size).toBe(5);
	});

	test('the centre square holds Any Model and nothing else', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });

		await expect(cardSquares(page).nth(12)).toHaveText('Any Model');
	});

	test('the centre square looks like every other square', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });
		await expect(cardSquares(page)).toHaveCount(25);

		const looks = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => {
			const style = getComputedStyle(squareEl);

			return [style.backgroundColor, style.borderColor, style.borderWidth, squareEl.className].join(' | ');
		}));

		expect(new Set(looks).size).toBe(1);
	});

	test('every goal on the card appears within its range', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });
		await expect(cardSquares(page)).toHaveCount(25);

		const goals = await cardSquares(page).locator('.card-square-goal').allTextContents();

		for (const { max, min, text } of DEFAULT_GOALS) {
			const count = goals.filter((goal) => goal === text).length;

			expect(count, text).toBeGreaterThanOrEqual(min);
			expect(count, text).toBeLessThanOrEqual(max);
		}
	});

	test('the card is titled with its title and year', async ({ page }) => {
		await makeCard(page, { title: 'My Models', year: '2027' });

		await expect(cardTitle(page)).toHaveText('My Models 2027');
	});

	test('the card shows its name or nickname', async ({ page }) => {
		await makeCard(page, { name: 'Pile of shame', title: 'My Models' });

		await expect(page.locator('.bingo-card-name')).toHaveText('Pile of shame');
	});

	test('a card with no name shows no name line', async ({ page }) => {
		await makeCard(page, { name: '', title: 'My Models' });

		await expect(page.locator('.bingo-card-name')).toBeHidden();
	});

	test('a blank title shows an error and makes no card', async ({ page }) => {
		await makeCard(page, { title: '   ' });

		await expect(makerField(page, 'Title')).toHaveAccessibleDescription('Enter a title for your card.');
		await expect(makerField(page, 'Title')).toHaveAttribute('aria-invalid', 'true');
		await expect(page.locator('.bingo-card')).toBeHidden();
	});

	test('a blank title moves focus to the title box', async ({ page }) => {
		await makeCard(page, { title: '' });

		await expect(makerField(page, 'Title')).toBeFocused();
	});

	test('fixing the title clears its error', async ({ page }) => {
		await makeCard(page, { title: '' });

		await makeCard(page, { title: 'My Models' });

		await expect(makerField(page, 'Title')).not.toHaveAttribute('aria-invalid', 'true');
		await expect(page.getByText('Enter a title for your card.')).toBeHidden();
	});

	test('the title and name boxes stop at their longest allowed length', async ({ page }) => {
		await expect(makerField(page, 'Title')).toHaveAttribute('maxlength', String(TITLE_MAX_LENGTH));
		await expect(makerField(page, 'Name or nickname')).toHaveAttribute('maxlength', String(NAME_MAX_LENGTH));
	});

	test('making a card moves focus to the card title', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });

		await expect(cardTitle(page)).toBeFocused();
	});

	test('a card can be made with the keyboard alone', async ({ page }) => {
		await makerField(page, 'Title').fill('Keyboard card');
		await makerField(page, 'Title').press('Enter');

		await expect(cardTitle(page)).toHaveText('Keyboard card 2027');
	});

	test('making another card replaces the one shown', async ({ page }) => {
		await makeCard(page, { title: 'First card' });
		// Focus moves to the new card's title once it is saved, so typing must wait for that, as a person would.
		await expect(cardTitle(page)).toBeFocused();

		await makeCard(page, { title: 'Second card' });
		await confirmReplace(page);

		await expect(cardTitle(page)).toHaveText('Second card 2027');
		await expect(cardSquares(page)).toHaveCount(25);
	});

	test('an invalid title box keeps the same border width and size, changing only its colour', async ({ page }) => {
		const titleEl = makerField(page, 'Title');
		const before = await borderOf(titleEl);

		await makeCard(page, { title: '' });

		await expect(titleEl).toHaveAttribute('aria-invalid', 'true');
		const after = await borderOf(titleEl);

		expect(after.width).toBe(before.width);
		expect(after.boxHeight).toBe(before.boxHeight);
		expect(after.colour).not.toBe(before.colour);
	});

	test('an invalid title is also shown in words, not by colour alone', async ({ page }) => {
		await makeCard(page, { title: '' });

		await expect(page.getByText('Enter a title for your card.')).toBeVisible();
	});

	test('hovering the Make card button in the light theme changes its background colour', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		const buttonEl = page.getByRole('button', { name: 'Make card' });
		const before = await buttonEl.evaluate((el) => getComputedStyle(el).backgroundColor);

		await buttonEl.hover();

		await expect.poll(() => buttonEl.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before);
	});

	test('the Make card button is at least 44 by 44 pixels, so it is easy to tap', async ({ page }) => {
		const box = await page.getByRole('button', { name: 'Make card' }).boundingBox();

		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.height).toBeGreaterThanOrEqual(44);
	});

	test('every square shows its whole goal at a legible size', async ({ page }) => {
		await makeCard(page, { title: 'My Models' });

		await expectLegibleSquares(page);
	});

	test('every square shows its whole goal at a legible size on the narrowest phone', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });
		await makeCard(page, { title: 'My Models' });

		await expectLegibleSquares(page);
	});

	test('the card fits the narrowest phone without scrolling sideways', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });
		await makeCard(page, { title: 'My Models' });
		await expect(cardSquares(page)).toHaveCount(25);

		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

		expect(overflow).toBeLessThanOrEqual(0);
	});
});

/**
 * Reads a box's border and height, to check that showing an error does not move the layout.
 * @param {import('@playwright/test').Locator} locator - The box.
 * @returns {Promise<{boxHeight: number, colour: string, width: string}>} Its height, border colour and border width.
 */
function borderOf(locator) {
	return locator.evaluate((el) => {
		const style = getComputedStyle(el);

		return { boxHeight: el.getBoundingClientRect().height, colour: style.borderTopColor, width: style.borderTopWidth };
	});
}

/**
 * Finds the title of the card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The card's heading.
 */
function cardTitle(page) {
	return page.locator('.bingo-card').getByRole('heading', { level: 2 });
}

/**
 * Checks that the goal in every square fits inside the square and is big enough to read.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 */
async function expectLegibleSquares(page) {
	await expect(cardSquares(page)).toHaveCount(25);

	const squares = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => ({
		fontPx: Number.parseFloat(getComputedStyle(squareEl.querySelector('.card-square-goal')).fontSize),
		overflowX: squareEl.scrollWidth - squareEl.clientWidth,
		overflowY: squareEl.scrollHeight - squareEl.clientHeight,
		text: squareEl.textContent,
	})));

	for (const square of squares) {
		expect(square.fontPx, square.text).toBeGreaterThanOrEqual(SMALLEST_LEGIBLE_FONT_PX);
		expect(square.overflowX, square.text).toBeLessThanOrEqual(0);
		expect(square.overflowY, square.text).toBeLessThanOrEqual(0);
	}
}

/**
 * Fills in the Make a card form and presses Make card, the way the user would.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {object} details - What to enter.
 * @param {string} details.title - The title.
 * @param {string} [details.name] - The name or nickname. Left as it is when not given.
 * @param {string} [details.year] - The year to choose. Left as it is when not given.
 */
async function makeCard(page, { name, title, year }) {
	await openSection(page, 'Make a card');
	await makerField(page, 'Title').fill(title);

	if (name !== undefined) {
		await makerField(page, 'Name or nickname').fill(name);
	}

	if (year !== undefined) {
		await makerField(page, 'Year').selectOption(year);
	}

	await press(page.getByRole('button', { name: 'Make card' }));
}
