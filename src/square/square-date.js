/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-date.js
 * Description: Writes a completion date into a date banner, on the card and in the preview a photo is cropped in.
 *
 * This file is part of Hobby Bingo.
 */

import { splitAtYear } from '../settings/date-format.js';

/**
 * Writes a completion date into a date banner. square.css sizes it to fit one line, and where a square is too narrow
 * for that, a date in numbers only wraps between its year and the rest.
 * @param {HTMLElement} dateEl - The element in the banner that holds the date.
 * @param {string} text - The date, in the format chosen in the settings.
 */
export function showSquareDate(dateEl, text) {
	const parts = splitAtYear(text);
	const isNumeric = parts.length > 1;

	dateEl.toggleAttribute('data-numeric', isNumeric);

	// A date in words is left to wrap between its words like any other text.
	if (!isNumeric) {
		dateEl.textContent = text;
		return;
	}

	const partEls = parts.map((part) => {
		const partEl = document.createElement('span');

		partEl.className = 'square-date-part';
		partEl.textContent = part;

		return partEl;
	});

	// Each part stays on one line, and a wbr element lets a narrow square wrap the date between them.
	dateEl.replaceChildren(...partEls.flatMap((partEl, index) => (index === 0 ? [partEl] : [document.createElement('wbr'), partEl])));
}
