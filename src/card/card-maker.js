/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-maker.js
 * Description: Connects the Make a card form to card generation: offers the years, checks the details and shows the new card.
 *
 * This file is part of Hobby Bingo.
 */

import { CARD_DETAIL_ERRORS } from '../strings/en.js';
import { startWatermarkControls } from '../watermark/watermark-controls.js';
import { WATERMARK_TYPES } from '../watermark/watermark-file.js';
import { readWatermark } from '../watermark/watermark-reader.js';
import { cardYearChoices, defaultCardYear, NAME_MAX_LENGTH, readCardDetails, TITLE_MAX_LENGTH } from './card-details.js';
import { generateCard } from './card-generator.js';
import { showCard } from './card-view.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name', 'watermark'];

/**
 * Fills the year list with the years a card can be for, and chooses one.
 * @param {HTMLSelectElement} yearEl - The year list.
 * @param {number[]} years - The years on offer.
 * @param {number} chosenYear - The year to choose, one of years.
 */
function offerYears(yearEl, years, chosenYear) {
	const optionEls = years.map((year) => {
		const optionEl = document.createElement('option');

		optionEl.value = String(year);
		optionEl.textContent = String(year);
		return optionEl;
	});

	yearEl.replaceChildren(...optionEls);
	yearEl.value = String(chosenYear);
}

/**
 * Shows a field's problem under it, or clears it, and marks the field as invalid for screen readers.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {string} fieldName - One of FIELD_NAMES.
 * @param {string} [errorCode] - The problem code, left out when the field has no problem.
 */
function showError(formEl, fieldName, errorCode) {
	const fieldEl = formEl.elements[fieldName];
	const errorEl = document.getElementById(`card-${fieldName}-error`);

	errorEl.textContent = errorCode ? CARD_DETAIL_ERRORS[fieldName][errorCode] : '';
	errorEl.hidden = !errorCode;

	if (errorCode) {
		fieldEl.setAttribute('aria-invalid', 'true');
	}
	else {
		fieldEl.removeAttribute('aria-invalid');
	}
}

/**
 * Starts the Make a card form: offers this year and next, starting on next year in December, and on Make card
 * either shows what needs fixing or makes a new card and shows it in place of any card shown before.
 * @param {object} elements - The page elements the card maker uses.
 * @param {HTMLElement} elements.cardEl - The section that shows the card.
 * @param {HTMLFormElement} elements.formEl - The Make a card form.
 * @param {HTMLTemplateElement} elements.squareTemplateEl - The template holding one empty square.
 * @param {HTMLDialogElement} elements.watermarkDialogEl - The dialog that asks before a watermark is removed.
 * @param {Date} [now] - The current time, which sets the years on offer and the one chosen first. Defaults to now.
 */
export function startCardMaker({ cardEl, formEl, squareTemplateEl, watermarkDialogEl }, now = new Date()) {
	const years = cardYearChoices(now);
	const setWatermark = startWatermarkControls(cardEl, watermarkDialogEl);
	// Counts the presses of Make card, so only the latest makes a card if an image is slow to open.
	let pressCount = 0;

	startWatermarkField(formEl.elements.watermark, formEl.querySelector('.card-watermark-clear'), () => showError(formEl, 'watermark'));
	offerYears(formEl.elements.year, years, defaultCardYear(now));
	// The limits live in card-details.js, so the boxes stop at the same lengths the checks allow.
	formEl.elements.title.maxLength = TITLE_MAX_LENGTH;
	formEl.elements.name.maxLength = NAME_MAX_LENGTH;

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();
		pressCount += 1;

		const thisPress = pressCount;
		const entered = { name: formEl.elements.name.value, title: formEl.elements.title.value, year: formEl.elements.year.value };
		const { details, errors: detailErrors } = readCardDetails(entered, years);
		const { errorCode, photo } = await readWatermark(formEl.elements.watermark.files[0]);

		if (thisPress !== pressCount) {
			return;
		}

		const errors = errorCode ? { ...detailErrors, watermark: errorCode } : detailErrors;
		const firstProblem = FIELD_NAMES.find((fieldName) => errors[fieldName]);

		FIELD_NAMES.forEach((fieldName) => showError(formEl, fieldName, errors[fieldName]));

		if (firstProblem) {
			formEl.elements[firstProblem].focus();
			return;
		}

		const card = generateCard(details);

		showCard(cardEl, card, squareTemplateEl);
		setWatermark(card, photo);
		cardEl.querySelector('.bingo-card-title').focus();
	});
}

/**
 * Starts the form's watermark box: limits the file picker to images that can be used, and offers Clear image while
 * one is chosen, because not every browser lets a chosen file be taken back.
 * @param {HTMLInputElement} inputEl - The file box.
 * @param {HTMLButtonElement} clearEl - The Clear image button.
 * @param {function(): void} onClear - Called once the image has been cleared, to clear its error.
 */
function startWatermarkField(inputEl, clearEl, onClear) {
	const updateClear = () => {
		clearEl.hidden = inputEl.files.length === 0;
	};

	inputEl.accept = WATERMARK_TYPES.join(',');
	inputEl.addEventListener('change', updateClear);
	clearEl.addEventListener('click', () => {
		inputEl.value = '';
		updateClear();
		onClear();
		inputEl.focus();
	});
}
