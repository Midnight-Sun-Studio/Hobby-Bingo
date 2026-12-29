/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        bingo.spec.js
 * Description: Browser tests for celebrating a bingo: the fireworks, their colours, the message, and when neither shows.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { listLines } from '../../src/bingo/bingo-lines.js';
import { addPhoto, crossOff, deleteCard, makeFirstCard, openSection, openSquare, pressMakeCard, squareDialog, turnOnEditMode } from './card-actions.js';
import { cardButtons, cardSquares, dateBanner, squareButton } from './card-squares.js';
import { datedPhoto } from './image-files.js';
import { press } from './press.js';

const COLUMN_1 = [0, 5, 10, 15, 20];
const DIAGONAL_1 = [0, 6, 12, 18, 24];
const NOW = new Date('2027-03-10T12:00:00');
const ROW_1 = [0, 1, 2, 3, 4];
const ROW_2 = [5, 6, 7, 8, 9];

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
	await makeFirstCard(page);
});

test.describe('completing a line', () => {
	test('completing a row shows fireworks and names the row', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);

		await expect(message(page)).toHaveText('Bingo! You have completed row 1.');
		await expect(fireworks(page)).toBeVisible();
	});

	for (const [name, squares] of Object.entries({ 'column-1': COLUMN_1, 'diagonal-1': DIAGONAL_1, 'row-1': ROW_1, 'row-2': ROW_2 })) {
		test(`the fireworks for ${name} are in its own colour`, async ({ page }) => {
			await completeAllButLast(page, squares);
			await crossOff(page, squares.at(-1));

			await expect.poll(() => fireworkColours(page)).toEqual([name]);
		});
	}

	test('the fireworks for a full card are in the colours of all its lines', async ({ page }) => {
		const seen = new Set();

		await completeAllButLast(page, cardPlaces());
		await crossOff(page, 24);

		await expect(message(page)).toHaveText('Full card! You have completed every square.');
		await expect.poll(async () => {
			(await fireworkColours(page)).forEach((name) => seen.add(name));
			return [...seen].sort();
		}, { intervals: [100], timeout: 9000 }).toEqual(colourNames(5).sort());
	});

	test('a photo that completes a line is celebrated', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await addPhoto(page, 4, await datedPhoto(page));

		await expect(message(page)).toContainText('row 1');
	});

	test('a square that completes no line is not celebrated', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 5);

		await expect(dateBanner(page, 5)).toBeVisible();
		await expectNoCelebration(page);
	});

	test('a line is not celebrated again when another square is completed', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);
		await closeMessage(page);

		await crossOff(page, 7);

		await expect(dateBanner(page, 7)).toBeVisible();
		await expectNoCelebration(page);
	});

	test('opening a card that already has a bingo does not celebrate it again', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);

		await page.reload();

		await expect(dateBanner(page, 4)).toBeVisible();
		await expectNoCelebration(page);
	});

	test('undoing a square and completing it again celebrates the line again', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);
		await closeMessage(page);
		await turnOnEditMode(page);
		await openSquare(page, 4);
		await press(squareDialog(page).getByRole('button', { name: 'Undo square' }));
		await press(squareDialog(page).locator('.square-undo-confirm'));
		await expect(squareDialog(page)).toBeHidden();
		await expectNoCelebration(page);

		await crossOff(page, 4);

		await expect(message(page)).toContainText('row 1');
	});
});

test.describe('while the celebration shows', () => {
	test.beforeEach(async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);
		await expect(fireworks(page)).toBeVisible();
	});

	test('the message is at the top of the screen, however far down the page is', async ({ page }) => {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

		const { y } = await page.locator('.celebration-message').boundingBox();

		expect(y).toBeGreaterThanOrEqual(0);
		expect(y).toBeLessThanOrEqual(32);
	});

	test('closing the message ends the fireworks and puts focus back on the square', async ({ page }) => {
		await closeMessage(page);

		await expectNoCelebration(page);
		await expect(squareButton(page, 4)).toBeFocused();
	});

	test('the Escape key ends the celebration', async ({ page }) => {
		await page.keyboard.press('Escape');

		await expectNoCelebration(page);
	});

	test('another square can be opened under the fireworks', async ({ page }) => {
		await openSquare(page, 12);

		await expect(squareDialog(page)).toBeVisible();
	});

	test('the fireworks end by themselves, before the message goes', async ({ page }) => {
		await expect(fireworks(page)).toBeHidden({ timeout: 8000 });
		await expect(message(page)).toContainText('row 1');
		await expect(message(page)).toBeEmpty({ timeout: 12000 });
	});

	test('deleting the card ends its celebration', async ({ page }) => {
		await deleteCard(page, 'My Hobby Bingo');

		await expect(page.locator('.bingo-card')).toBeHidden();
		await expectNoCelebration(page);
	});

	test('making another card ends the celebration', async ({ page }) => {
		await pressMakeCard(page);

		await expect(dateBanner(page, 0)).toBeHidden();
		await expectNoCelebration(page);
	});

	test('the celebration does not make the page scroll sideways', async ({ page }) => {
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

		expect(overflow).toBeLessThanOrEqual(0);
	});
});

test.describe('with two cards', () => {
	test('switching to another card ends the celebration', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await pressMakeCard(page);
		await expect(cardButtons(page)).toHaveCount(2);
		await expect(dateBanner(page, 0)).toBeHidden();
		await openSection(page, 'Your cards');
		await press(otherCardButton(page));
		await expect(dateBanner(page, 0)).toBeVisible();
		await crossOff(page, 4);
		await expect(message(page)).toContainText('row 1');

		await press(otherCardButton(page));

		await expect(dateBanner(page, 0)).toBeHidden();
		await expectNoCelebration(page);
	});
});

test.describe('for people who ask for less motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });

	test('a bingo shows its message without fireworks', async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await crossOff(page, 4);

		await expect(message(page)).toContainText('row 1');
		await expect(fireworks(page)).toBeHidden();
	});
});

test.describe('after the card\'s year has ended', () => {
	test.beforeEach(async ({ page }) => {
		await completeAllButLast(page, ROW_1);
		await press(page.getByRole('button', { name: 'Settings' }));
		await press(page.getByLabel('Keep it editable'));
		await press(page.locator('.settings-close'));
		await page.clock.setFixedTime(new Date('2028-01-05T12:00:00'));
	});

	test('a line finished after the year is not celebrated', async ({ page }) => {
		await crossOff(page, 4);

		await expect(dateBanner(page, 4)).toBeVisible();
		await expectNoCelebration(page);
	});

	test('a line finished with a photo taken during the year is celebrated', async ({ page }) => {
		await addPhoto(page, 4, await datedPhoto(page));

		await expect(message(page)).toContainText('row 1');
	});
});

/**
 * Lists the place of every square on a 5x5 card.
 * @returns {number[]} The places, counting from 0 in reading order.
 */
function cardPlaces() {
	return Array.from({ length: 25 }, (_, index) => index);
}

/**
 * Closes the celebration's message.
 * @param {import('@playwright/test').Page} page - The app page, while the message shows.
 */
async function closeMessage(page) {
	await press(page.locator('.celebration').getByRole('button', { name: 'Close' }));
}

/**
 * Lists the names of the theme's firework colours for a card, one for each of its lines.
 * @param {number} size - The number of squares along each side.
 * @returns {string[]} The names.
 */
function colourNames(size) {
	return listLines(size).map(({ kind, number }) => `${kind}-${number}`);
}

/**
 * Completes every square of a line but its last, straight in the app's storage, and opens the card again. Crossing off
 * two dozen squares by hand would make the tests slow, and would celebrate the lines on the way.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number[]} places - The squares' places, counting from 0 in reading order.
 */
async function completeAllButLast(page, places) {
	await page.evaluate(async (completed) => {
		const { loadCards, updateCard } = await import('./storage/card-storage.js');
		const [{ id }] = await loadCards();

		await updateCard(id, (card) => ({
			...card, squares: card.squares.map((square, index) => (completed.includes(index) ? { ...square, completedOn: '2027-03-01' } : square)),
		}));
	}, places.slice(0, -1));
	await page.reload();
	await expect(cardSquares(page)).toHaveCount(25);
	await expect(dateBanner(page, places[0])).toBeVisible();
}

/**
 * Checks that no celebration is showing.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function expectNoCelebration(page) {
	await expect(message(page)).toBeEmpty();
	await expect(fireworks(page)).toBeHidden();
}

/**
 * Finds which of the theme's firework colours are on the screen now.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<string[]>} The names of the colours, in alphabetical order.
 */
function fireworkColours(page) {
	return fireworks(page).evaluate((canvasEl, names) => {
		if (canvasEl.width === 0 || canvasEl.hidden) {
			return [];
		}

		const probeEl = document.body.appendChild(document.createElement('span'));
		const colours = names.map((name) => {
			probeEl.style.color = `var(--colour-firework-${name})`;
			return { channels: getComputedStyle(probeEl).color.match(/\d+/g).map(Number), name };
		});
		const { data } = canvasEl.getContext('2d').getImageData(0, 0, canvasEl.width, canvasEl.height);
		const found = new Set();

		probeEl.remove();

		for (let index = 0; index < data.length; index += 4) {
			// Faint pixels at the edge of a streak are rounded too much to tell their colour.
			if (data[index + 3] > 250) {
				const match = colours.find(({ channels }) => channels.every((channel, offset) => Math.abs(channel - data[index + offset]) <= 3));

				found.add(match?.name ?? 'unknown');
			}
		}

		return [...found].filter((name) => name !== 'unknown').sort();
	}, colourNames(9));
}

/**
 * Finds the canvas the fireworks are drawn on.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The canvas, which has no role because the message says the same thing.
 */
function fireworks(page) {
	return page.locator('.celebration-fireworks');
}

/**
 * Finds the message that says what was completed.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The message, which is empty while there is nothing to celebrate.
 */
function message(page) {
	return page.locator('.celebration').getByRole('status');
}

/**
 * Finds the button that shows the card that is not on show, when there are two.
 * @param {import('@playwright/test').Page} page - The app page, with the Your cards section open.
 * @returns {import('@playwright/test').Locator} The button.
 */
function otherCardButton(page) {
	return cardButtons(page).and(page.locator(':not([aria-current])'));
}
