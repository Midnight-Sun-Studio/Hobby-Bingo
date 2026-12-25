/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-maker.js
 * Description: Connects the Make a card form to card generation: offers the years, checks the details, then saves and shows the new card.
 *
 * This file is part of Hobby Bingo.
 */

import { SAVE_ERRORS } from '../strings/en.js';
import { readWatermark } from '../watermark/watermark-reader.js';
import { cardYearChoices, defaultCardYear } from './card-details.js';
import { readDetailFields, showDetailErrors, startDetailFields } from './card-details-form.js';
import { withWatermark } from './card-format.js';
import { generateCard } from './card-generator.js';
import { saveNewCard } from './card-saver.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name', 'watermark'];

/**
 * Makes a card, saves it and shows it. Any cards already made are kept.
 * @param {import('./card-details.js').CardDetails} details - The new card's details.
 * @param {import('../photo/photo-format.js').Photo|null} watermark - Its watermark image, or null.
 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card.
 * @returns {Promise<string|null>} A code from SAVE_ERRORS, or null when the card was made.
 */
async function makeCard(details, watermark, cardPanel) {
	const newCard = withWatermark(generateCard(details), watermark?.id ?? null);
	const { card, errorCode } = await saveNewCard(newCard, watermark);

	if (errorCode) {
		return errorCode;
	}

	await cardPanel.showNew(card);

	return null;
}

/**
 * Starts the Make a card form: offers this year and next, starting on next year in December, and on Make card
 * either shows what needs fixing or makes a new card and shows it in place of any card shown before.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card.
 * @param {Promise<void>} opening - Settles once any saved card is on show, so it cannot take the new card's place. It must
 *     not reject.
 * @param {Date} [now] - The current time, which sets the years on offer and the one chosen first. Defaults to now.
 */
export function startCardMaker(formEl, cardPanel, opening, now = new Date()) {
	const saveErrorEl = formEl.querySelector('.card-save-error');
	const years = cardYearChoices(now);
	// True while a new card is being saved, so a second press cannot make two.
	let isMaking = false;
	// Counts the presses of Make card, so only the latest makes a card if an image is slow to open.
	let pressCount = 0;

	startDetailFields(formEl, years, defaultCardYear(now));

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();

		if (isMaking) {
			return;
		}

		pressCount += 1;
		saveErrorEl.hidden = true;

		const thisPress = pressCount;
		const { details, errors: detailErrors } = readDetailFields(formEl, years);
		const [{ errorCode, photo }] = await Promise.all([readWatermark(formEl.elements.watermark.files[0]), opening]);

		if (thisPress !== pressCount) {
			return;
		}

		const errors = errorCode ? { ...detailErrors, watermark: errorCode } : detailErrors;

		if (showDetailErrors(formEl, FIELD_NAMES, errors)) {
			return;
		}

		isMaking = true;

		const saveErrorCode = await makeCard(details, photo, cardPanel);

		isMaking = false;
		saveErrorEl.textContent = saveErrorCode ? SAVE_ERRORS[saveErrorCode] : '';
		saveErrorEl.hidden = !saveErrorCode;
	});
}
