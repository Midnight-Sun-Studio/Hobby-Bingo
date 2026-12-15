/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-maker.js
 * Description: Connects the Make a card form to card generation: offers the years, checks the details and shows the new card.
 *
 * This file is part of Hobby Bingo.
 */

import { CARD_DETAIL_ERRORS } from '../strings/en.js';
import { cardYearChoices, defaultCardYear, NAME_MAX_LENGTH, readCardDetails, TITLE_MAX_LENGTH } from './card-details.js';
import { generateCard } from './card-generator.js';
import { showCard } from './card-view.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name'];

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
 * Shows each field's problem under it, or clears it, and marks the field as invalid for screen readers.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {import('./card-details.js').CardDetailErrors} errors - The problem code for each field that has one.
 */
function showErrors(formEl, errors) {
	for (const fieldName of FIELD_NAMES) {
		const fieldEl = formEl.elements[fieldName];
		const errorEl = document.getElementById(fieldEl.getAttribute('aria-describedby'));
		const errorCode = errors[fieldName];

		errorEl.textContent = errorCode ? CARD_DETAIL_ERRORS[fieldName][errorCode] : '';
		errorEl.hidden = !errorCode;

		if (errorCode) {
			fieldEl.setAttribute('aria-invalid', 'true');
		}
		else {
			fieldEl.removeAttribute('aria-invalid');
		}
	}
}

/**
 * Starts the Make a card form: offers this year and next, starting on next year in December, and on Make card
 * either shows what needs fixing or makes a new card and shows it in place of any card shown before.
 * @param {object} elements - The page elements the card maker uses.
 * @param {HTMLElement} elements.cardEl - The section that shows the card.
 * @param {HTMLFormElement} elements.formEl - The Make a card form.
 * @param {HTMLTemplateElement} elements.squareTemplateEl - The template holding one empty square.
 * @param {Date} [now] - The current time, which sets the years on offer and the one chosen first. Defaults to now.
 */
export function startCardMaker({ cardEl, formEl, squareTemplateEl }, now = new Date()) {
	const years = cardYearChoices(now);

	offerYears(formEl.elements.year, years, defaultCardYear(now));
	// The limits live in card-details.js, so the boxes stop at the same lengths the checks allow.
	formEl.elements.title.maxLength = TITLE_MAX_LENGTH;
	formEl.elements.name.maxLength = NAME_MAX_LENGTH;

	formEl.addEventListener('submit', (event) => {
		event.preventDefault();

		const entered = { name: formEl.elements.name.value, title: formEl.elements.title.value, year: formEl.elements.year.value };
		const { details, errors } = readCardDetails(entered, years);

		showErrors(formEl, errors);

		if (!details) {
			const firstProblem = FIELD_NAMES.find((fieldName) => errors[fieldName]);

			formEl.elements[firstProblem].focus();
			return;
		}

		showCard(cardEl, generateCard(details), squareTemplateEl);
		cardEl.querySelector('.bingo-card-title').focus();
	});
}
