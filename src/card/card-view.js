/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-view.js
 * Description: Shows a card on the page: its title with the year, its name, and its grid of squares with their marks and dates.
 *
 * This file is part of Hobby Bingo.
 */

import { placePhoto, setImagePhoto } from '../photo/photo-image.js';
import { formatCalendarDate } from '../shared/calendar-date.js';
import { SQUARE_TEXT } from '../strings/en.js';
import { formatCardTitle } from './card-details.js';

/**
 * Fills in one square from the square template. The free centre square is filled the same way: what makes it free
 * is only that it holds an easy goal, so it looks like every other square.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 * @param {import('./card-format.js').Square} square - The square.
 * @returns {HTMLElement} The filled-in square, ready to add to the grid.
 */
function buildSquare(squareTemplateEl, square) {
	const squareEl = squareTemplateEl.content.cloneNode(true).querySelector('.card-square');
	const photoEl = squareEl.querySelector('.square-photo');

	// A photo's size is only known once it has loaded.
	photoEl.addEventListener('load', () => placePhoto(photoEl, { height: photoEl.naturalHeight, width: photoEl.naturalWidth }));

	squareEl.querySelector('.card-square-goal').textContent = square.goal;
	showSquare(squareEl, square);

	return squareEl;
}

/**
 * Shows a card in the card section, replacing any card shown before, and reveals the section.
 * @param {HTMLElement} cardEl - The card section, holding the title, name line and grid.
 * @param {import('./card-format.js').Card} card - The card to show.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 */
export function showCard(cardEl, card, squareTemplateEl) {
	const nameEl = cardEl.querySelector('.bingo-card-name');
	const gridEl = cardEl.querySelector('.bingo-card-grid');

	cardEl.querySelector('.bingo-card-title').textContent = formatCardTitle(card);
	nameEl.textContent = card.name ?? '';
	nameEl.hidden = !card.name;
	gridEl.querySelectorAll('.square-photo').forEach((imageEl) => setImagePhoto(imageEl, null));
	gridEl.replaceChildren(...card.squares.map((square) => buildSquare(squareTemplateEl, square)));
	cardEl.hidden = false;
}

/**
 * Shows whether a square is complete: its cross or photo, and the banner with its completion date (FR-14).
 * @param {HTMLElement} squareEl - The square's list item.
 * @param {import('./card-format.js').Square} square - The square.
 * @param {import('../photo/photo-format.js').Photo|null} [photo] - The square's photo, once it has loaded.
 */
export function showSquare(squareEl, square, photo = null) {
	const bannerEl = squareEl.querySelector('.square-date-banner');
	const buttonEl = squareEl.querySelector('.square-button');

	setImagePhoto(squareEl.querySelector('.square-photo'), photo);
	bannerEl.hidden = !square.completedOn;

	if (!square.completedOn) {
		return;
	}

	buttonEl.dataset.mark = square.photoId ? 'photo' : 'cross';
	bannerEl.querySelector('.square-date-label').textContent = SQUARE_TEXT.completedLabel;
	bannerEl.querySelector('.square-date').textContent = formatCalendarDate(square.completedOn);
	bannerEl.querySelector('.square-date').dateTime = square.completedOn;
}
