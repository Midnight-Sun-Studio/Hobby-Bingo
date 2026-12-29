/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-view.js
 * Description: Shows a card on the page: its title with the year, its name, and its grid of squares with their marks and dates.
 *
 * This file is part of Hobby Bingo.
 */

import { placePhoto, setImagePhoto } from '../photo/photo-image.js';
import { displayDate } from '../settings/date-display.js';
import { splitAtYear } from '../settings/date-format.js';
import { hasLongWord } from '../square/long-words.js';
import { SQUARE_TEXT } from '../strings/en.js';
import { formatCardTitle } from './card-details.js';
import { gridSizeOf } from './grid-size.js';

/**
 * Fills in one square from the square template. The centre square is filled the same way: what makes it free
 * or challenging is only the goal it holds, so it looks like every other square.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 * @param {import('./card-format.js').Square} square - The square.
 * @returns {HTMLElement} The filled-in square, ready to add to the grid.
 */
function buildSquare(squareTemplateEl, square) {
	const squareEl = squareTemplateEl.content.cloneNode(true).querySelector('.card-square');
	const photoEl = squareEl.querySelector('.square-photo');

	// A photo's size is only known once it has loaded.
	photoEl.addEventListener('load', () => placePhoto(photoEl, { height: photoEl.naturalHeight, width: photoEl.naturalWidth }));

	showSquare(squareEl, square);

	return squareEl;
}

/**
 * Copies a card's grid and watermark as they look with no square complete, so that nothing covers the watermark.
 * @param {HTMLElement} boardEl - The element that holds the card's grid and watermark. It is left as it is.
 * @returns {HTMLElement} The copy, to look at but not to use: its squares do nothing when they are pressed.
 */
export function copyUnmarkedBoard(boardEl) {
	const copyEl = boardEl.cloneNode(true);

	copyEl.querySelectorAll('.square-button').forEach((buttonEl) => {
		delete buttonEl.dataset.mark;
		buttonEl.querySelector('.square-date-banner').hidden = true;
		// Not setImagePhoto, which would also give up the photo's address while the card is still using it.
		buttonEl.querySelector('.square-photo').hidden = true;
	});

	return copyEl;
}

/**
 * Writes a completion date into a square's date banner, in the date format chosen in the settings, so that it only
 * wraps between its year and the rest.
 * @param {HTMLElement} bannerEl - The square's date banner.
 * @param {string} completedOn - The completion date, as YYYY-MM-DD.
 */
function showBannerDate(bannerEl, completedOn) {
	const dateEl = bannerEl.querySelector('.square-date');
	const parts = splitAtYear(displayDate(completedOn));

	dateEl.dateTime = completedOn;

	// A date in words is left to wrap between its words like any other text.
	if (parts.length === 1) {
		dateEl.textContent = parts[0];
		return;
	}

	const partEls = parts.map((part) => {
		const partEl = document.createElement('span');

		partEl.className = 'square-date-part';
		partEl.textContent = part;

		return partEl;
	});

	// Each part stays on one line, and <wbr> lets a narrow square wrap the date between them.
	dateEl.replaceChildren(...partEls.flatMap((partEl, index) => (index === 0 ? [partEl] : [document.createElement('wbr'), partEl])));
}

/**
 * Shows a card in the card section, replacing any card shown before, and reveals the section.
 * @param {HTMLElement} cardEl - The card section, holding the title, name line and grid.
 * @param {import('./card-format.js').Card} card - The card to show.
 * @param {HTMLTemplateElement} squareTemplateEl - The template holding one empty square.
 */
export function showCard(cardEl, card, squareTemplateEl) {
	const gridEl = cardEl.querySelector('.bingo-card-grid');

	showCardDetails(cardEl, card);
	// card.css and square.css set the columns, width and text size from this.
	cardEl.querySelector('.bingo-card-board').dataset.gridSize = String(gridSizeOf(card.squares));
	gridEl.querySelectorAll('.square-photo').forEach((imageEl) => setImagePhoto(imageEl, null));
	gridEl.replaceChildren(...card.squares.map((square) => buildSquare(squareTemplateEl, square)));
	cardEl.hidden = false;
}

/**
 * Writes every completed square's date again, such as after the date format has changed, leaving the rest as it is.
 * @param {HTMLElement} gridEl - The card's grid, holding one list item per square in reading order.
 * @param {import('./card-format.js').Square[]} squares - The card's squares, in the same order.
 */
export function showCardDates(gridEl, squares) {
	squares.forEach((square, index) => {
		if (square.completedOn) {
			showBannerDate(gridEl.children[index].querySelector('.square-date-banner'), square.completedOn);
		}
	});
}

/**
 * Shows a card's title, with its year, and its name if it has one.
 * @param {HTMLElement} cardEl - The card section, holding the title and name line.
 * @param {import('./card-format.js').Card} card - The card.
 */
export function showCardDetails(cardEl, card) {
	const nameEl = cardEl.querySelector('.bingo-card-name');

	cardEl.querySelector('.bingo-card-title').textContent = formatCardTitle(card);
	nameEl.textContent = card.name ?? '';
	nameEl.hidden = !card.name;
}

/**
 * Shows a square's goal and whether it is complete: its cross or photo, and the banner with its completion date (FR-14).
 * @param {HTMLElement} squareEl - The square's list item.
 * @param {import('./card-format.js').Square} square - The square.
 * @param {import('../photo/photo-format.js').Photo|null} [photo] - The square's photo, once it has loaded.
 */
export function showSquare(squareEl, square, photo = null) {
	const bannerEl = squareEl.querySelector('.square-date-banner');
	const buttonEl = squareEl.querySelector('.square-button');

	squareEl.querySelector('.card-square-goal').textContent = square.goal;
	buttonEl.toggleAttribute('data-long-word', hasLongWord(square.goal));
	setImagePhoto(squareEl.querySelector('.square-photo'), photo);
	bannerEl.hidden = !square.completedOn;

	if (!square.completedOn) {
		delete buttonEl.dataset.mark;
		return;
	}

	buttonEl.dataset.mark = square.photoId ? 'photo' : 'cross';
	bannerEl.querySelector('.square-date-label').textContent = SQUARE_TEXT.completedLabel;
	showBannerDate(bannerEl, square.completedOn);
}
