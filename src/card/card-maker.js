/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-maker.js
 * Description: Connects the Make a card form to card generation: offers the years, checks the details, then saves and shows the new card.
 *
 * This file is part of Hobby Bingo.
 */

import { askDialog } from '../shared/ask-dialog.js';
import { SAVE_ERRORS } from '../strings/en.js';
import { readWatermark } from '../watermark/watermark-reader.js';
import { cardYearChoices, defaultCardYear } from './card-details.js';
import { readDetailFields, showDetailErrors, startDetailFields } from './card-details-form.js';
import { withWatermark } from './card-format.js';
import { generateCard } from './card-generator.js';
import { saveNewCard } from './card-saver.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name', 'watermark'];
// The value of the dialog's Replace card button, which the dialog reports when it closes.
const REPLACE_ANSWER = 'replace';

/**
 * Asks before the card on show is replaced, such as by a new or imported card.
 * @param {HTMLDialogElement} replaceDialogEl - The dialog that asks before a card is replaced.
 * @returns {Promise<boolean>} True when the user chose Replace card.
 */
export async function askToReplace(replaceDialogEl) {
	return await askDialog(replaceDialogEl) === REPLACE_ANSWER;
}

/**
 * Makes a card, saves it and shows it. When a card is already on show, it asks before replacing it.
 * @param {import('./card-details.js').CardDetails} details - The new card's details.
 * @param {import('../photo/photo-format.js').Photo|null} watermark - Its watermark image, or null.
 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card.
 * @param {HTMLDialogElement} replaceDialogEl - The dialog that asks before a card is replaced.
 * @returns {Promise<string|null>} A code from SAVE_ERRORS, or null when the card was made or the user kept the old one.
 */
async function makeCard(details, watermark, cardPanel, replaceDialogEl) {
	if (cardPanel.cardId && !await askToReplace(replaceDialogEl)) {
		return null;
	}

	const newCard = withWatermark(generateCard(details), watermark?.id ?? null);
	const { card, errorCode } = await saveNewCard(newCard, watermark, cardPanel.cardId);

	if (errorCode) {
		return errorCode;
	}

	const showing = cardPanel.show(card);

	// The title is there at once, so focus does not wait for the watermark to load.
	cardPanel.focusTitle();
	await showing;

	return null;
}

/**
 * Starts the Make a card form: offers this year and next, starting on next year in December, and on Make card
 * either shows what needs fixing or makes a new card and shows it in place of any card shown before.
 * @param {object} elements - The page elements the card maker uses.
 * @param {HTMLFormElement} elements.formEl - The Make a card form.
 * @param {HTMLDialogElement} elements.replaceDialogEl - The dialog that asks before a card is replaced.
 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card.
 * @param {Promise<void>} opening - Settles once any saved card is on show, so it is never replaced without asking. It
 *     must not reject.
 * @param {Date} [now] - The current time, which sets the years on offer and the one chosen first. Defaults to now.
 */
export function startCardMaker({ formEl, replaceDialogEl }, cardPanel, opening, now = new Date()) {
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

		const saveErrorCode = await makeCard(details, photo, cardPanel, replaceDialogEl);

		isMaking = false;
		saveErrorEl.textContent = saveErrorCode ? SAVE_ERRORS[saveErrorCode] : '';
		saveErrorEl.hidden = !saveErrorCode;
	});
}
