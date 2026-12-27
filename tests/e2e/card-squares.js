/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-squares.js
 * Description: Shared browser test helpers that find the squares of the card on show and what each one holds, and check that goals fit.
 *
 * This file is part of Hobby Bingo.
 */

import { expect } from '@playwright/test';

/**
 * Finds the buttons in the Your cards list that show each card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The buttons, in the order the cards are listed.
 */
export function cardButtons(page) {
	return page.getByRole('list', { name: 'Your cards' }).locator('.card-list-open');
}

/**
 * Finds the squares of the card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The squares, in reading order.
 */
export function cardSquares(page) {
	return page.getByRole('list', { name: 'Card squares' }).getByRole('listitem');
}

/**
 * Finds a square's completion date banner.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The banner.
 */
export function dateBanner(page, index) {
	return cardSquares(page).nth(index).locator('.square-date-banner');
}

/**
 * Checks that the goal in every square fits inside the square and is big enough to read.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} smallestFontPx - The smallest text allowed, in pixels.
 */
export async function expectGoalsFit(page, smallestFontPx) {
	const squares = await cardSquares(page).evaluateAll((squareEls) => squareEls.map((squareEl) => ({
		fontPx: Number.parseFloat(getComputedStyle(squareEl.querySelector('.card-square-goal')).fontSize),
		overflowX: squareEl.scrollWidth - squareEl.clientWidth,
		overflowY: squareEl.scrollHeight - squareEl.clientHeight,
		text: squareEl.textContent,
	})));

	for (const square of squares) {
		expect(square.fontPx, square.text).toBeGreaterThanOrEqual(smallestFontPx);
		expect(square.overflowX, square.text).toBeLessThanOrEqual(0);
		expect(square.overflowY, square.text).toBeLessThanOrEqual(0);
	}
}

/**
 * Finds the button that fills a square.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The button.
 */
export function squareButton(page, index) {
	return cardSquares(page).nth(index).getByRole('button');
}

/**
 * Finds a square's photo.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The photo, which has no role because the square's button names it.
 */
export function squarePhoto(page, index) {
	return cardSquares(page).nth(index).locator('.square-photo');
}
