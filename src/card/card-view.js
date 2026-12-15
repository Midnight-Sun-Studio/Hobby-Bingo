/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-view.js
 * Description: Shows a card on the page: its title with the year, its name and its grid of squares.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle } from './card-details.js';

/**
 * Fills in one square from the square template. The free centre square is filled the same way: what makes it free
 * is only that it holds an easy goal, so it looks like every other square.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 * @param {import('./card-format.js').Square} square - The square.
 * @returns {DocumentFragment} The filled-in square, ready to add to the grid.
 */
function buildSquare(squareTemplateEl, square) {
	const squareFragment = squareTemplateEl.content.cloneNode(true);

	squareFragment.querySelector('.card-square-goal').textContent = square.goal;

	return squareFragment;
}

/**
 * Shows a card in the card section, replacing any card shown before, and reveals the section.
 * @param {HTMLElement} cardEl - The card section, holding the title, name line and grid.
 * @param {import('./card-format.js').Card} card - The card to show.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 */
export function showCard(cardEl, card, squareTemplateEl) {
	const nameEl = cardEl.querySelector('.bingo-card-name');
	const squareFragments = card.squares.map((square) => buildSquare(squareTemplateEl, square));

	cardEl.querySelector('.bingo-card-title').textContent = formatCardTitle(card);
	nameEl.textContent = card.name ?? '';
	nameEl.hidden = !card.name;
	cardEl.querySelector('.bingo-card-grid').replaceChildren(...squareFragments);
	cardEl.hidden = false;
}
