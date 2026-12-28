/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-details-form.js
 * Description: The title, year and name fields shared by the Make a card form and the dialog that edits a card.
 *
 * This file is part of Hobby Bingo.
 */

import { showFieldError } from '../shared/field-error.js';
import { showOptions } from '../shared/select-options.js';
import { CARD_DETAIL_ERRORS } from '../strings/en.js';
import { NAME_MAX_LENGTH, readCardDetails, TITLE_MAX_LENGTH } from './card-details.js';

/**
 * Checks what has been entered in a form's title, year and name fields.
 * @param {HTMLFormElement} formEl - The form.
 * @param {number[]} years - The years on offer.
 * @returns {{details: import('./card-details.js').CardDetails|null, errors: import('./card-details.js').CardDetailErrors}}
 *     The checked details and no errors, or null details and every problem found.
 */
export function readDetailFields({ elements }, years) {
	return readCardDetails({ name: elements.name.value, title: elements.title.value, year: elements.year.value }, years);
}

/**
 * Shows the problem with each field under it, clears the others, and moves focus to the first field with a problem.
 * @param {HTMLFormElement} formEl - The form.
 * @param {string[]} fieldNames - The fields to check, in the order they appear.
 * @param {Object<string, (string|{code: string})>} errors - For each field with a problem, a code from CARD_DETAIL_ERRORS, or
 *     an object with the code and the facts its message needs.
 * @returns {boolean} True when there is a problem to fix.
 */
export function showDetailErrors(formEl, fieldNames, errors) {
	const firstProblem = fieldNames.find((fieldName) => errors[fieldName]);

	fieldNames.forEach((fieldName) => {
		const error = errors[fieldName];
		const message = error ? CARD_DETAIL_ERRORS[fieldName][error.code ?? error] : null;

		showFieldError(formEl.elements[fieldName], typeof message === 'function' ? message(error) : message);
	});

	if (firstProblem) {
		formEl.elements[firstProblem].focus();
	}

	return Boolean(firstProblem);
}

/**
 * Fills a form's list of years.
 * @param {HTMLSelectElement} yearEl - The list.
 * @param {number[]} years - The years on offer.
 * @param {string} chosenYear - The year to choose. When it is not one of years, none is chosen.
 */
export function showYears(yearEl, years, chosenYear) {
	showOptions(yearEl, years.map((year) => ({ text: String(year), value: String(year) })), chosenYear);
}

/**
 * Gets a form's title, year and name fields ready: the years to choose from, and the longest title and name.
 * @param {HTMLFormElement} formEl - The form.
 * @param {number[]} years - The years on offer.
 * @param {number|undefined} chosenYear - The year to choose. When it is not one of years, none is chosen.
 */
export function startDetailFields({ elements }, years, chosenYear) {
	showYears(elements.year, years, String(chosenYear));
	// The limits live in card-details.js, so the boxes stop at the same lengths the checks allow.
	elements.title.maxLength = TITLE_MAX_LENGTH;
	elements.name.maxLength = NAME_MAX_LENGTH;
}
