/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-squares.js
 * Description: Shared browser test helper that finds the squares of the card on show.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Finds the squares of the card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The squares, in reading order.
 */
export function cardSquares(page) {
	return page.getByRole('list', { name: 'Card squares' }).getByRole('listitem');
}
