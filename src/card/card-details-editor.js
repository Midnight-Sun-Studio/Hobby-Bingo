/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-details-editor.js
 * Description: Connects the dialog that edits a card's title, year and name after it is made.
 *
 * This file is part of Hobby Bingo.
 */

import { openDialogFrom } from '../shared/open-dialog.js';
import { SAVE_ERRORS } from '../strings/en.js';
import { editYearChoices } from './card-details.js';
import { readDetailFields, showDetailErrors, startDetailFields } from './card-details-form.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name'];

/**
 * Starts the button that edits the title, year and name of the card on show (FR-20).
 * @param {object} elements - The page elements the editor uses.
 * @param {HTMLButtonElement} elements.buttonEl - The button that opens the dialog. It must only show with a card.
 * @param {HTMLDialogElement} elements.dialogEl - The dialog.
 * @param {function(): import('./card-format.js').Card} getCard - Gives the card on show.
 * @param {function(import('./card-details.js').CardDetails): Promise<string|null>} saveDetails - Saves the card's new
 *     details. It gives a code from SAVE_ERRORS, or null once they are saved and showing.
 */
export function startDetailsEditor({ buttonEl, dialogEl }, getCard, saveDetails) {
	const formEl = dialogEl.querySelector('form');
	const saveErrorEl = dialogEl.querySelector('.card-details-save-error');
	let isSaving = false;
	let years = [];

	const showSaveError = (errorCode) => {
		saveErrorEl.textContent = errorCode ? SAVE_ERRORS[errorCode] : '';
		saveErrorEl.hidden = !errorCode;
	};

	buttonEl.addEventListener('click', () => {
		const card = getCard();

		years = editYearChoices(card.year, new Date());
		startDetailFields(formEl, years, card.year);
		formEl.elements.title.value = card.title ?? '';
		formEl.elements.name.value = card.name ?? '';
		showDetailErrors(formEl, FIELD_NAMES, {});
		showSaveError(null);
		openDialogFrom(buttonEl, dialogEl);
	});

	dialogEl.querySelector('.card-details-cancel').addEventListener('click', () => dialogEl.close());

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();

		const { details, errors } = readDetailFields(formEl, years);

		if (showDetailErrors(formEl, FIELD_NAMES, errors) || isSaving) {
			return;
		}

		isSaving = true;

		const errorCode = await saveDetails(details);

		isSaving = false;
		showSaveError(errorCode);

		if (!errorCode) {
			dialogEl.close();
		}
	});
}
