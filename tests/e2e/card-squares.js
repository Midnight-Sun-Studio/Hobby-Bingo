/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-squares.js
 * Description: Shared browser test helpers that find the squares of the card on show, and what each one holds.
 *
 * This file is part of Hobby Bingo.
 */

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
