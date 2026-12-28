/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        select-options.js
 * Description: Fills a drop-down list with choices.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * A choice in a drop-down list.
 * @typedef {object} ListOption
 * @property {string} text - The text shown.
 * @property {string} value - The value the list has when it is chosen.
 */

/**
 * A group of choices in a drop-down list.
 * @typedef {object} ListOptionGroup
 * @property {ListOption[]} options - The choices.
 * @property {string} text - The group's name, which cannot be chosen itself.
 */

/**
 * Builds a choice for a drop-down list, or a named group of them.
 * @param {ListOption|ListOptionGroup} option - The choice or group.
 * @returns {HTMLOptionElement|HTMLOptGroupElement} The element.
 */
function buildOption({ options, text, value }) {
	if (options) {
		const groupEl = document.createElement('optgroup');

		groupEl.label = text;
		groupEl.append(...options.map(buildOption));

		return groupEl;
	}

	const optionEl = document.createElement('option');

	optionEl.value = value;
	optionEl.textContent = text;

	return optionEl;
}

/**
 * Fills a drop-down list, replacing any choices it had.
 * @param {HTMLSelectElement} selectEl - The list.
 * @param {(ListOption|ListOptionGroup)[]} options - The choices, and any groups of them.
 * @param {string} chosenValue - The value of the choice to start on.
 */
export function showOptions(selectEl, options, chosenValue) {
	selectEl.replaceChildren(...options.map(buildOption));
	selectEl.value = chosenValue;
}
