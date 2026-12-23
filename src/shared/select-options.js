/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        select-options.js
 * Description: Fills a drop-down list with choices.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Fills a drop-down list, replacing any choices it had.
 * @param {HTMLSelectElement} selectEl - The list.
 * @param {{text: string, value: string}[]} options - The choices: the text shown, and the value the list then has.
 * @param {string} chosenValue - The value of the choice to start on.
 */
export function showOptions(selectEl, options, chosenValue) {
	const optionEls = options.map(({ text, value }) => {
		const optionEl = document.createElement('option');

		optionEl.value = value;
		optionEl.textContent = text;

		return optionEl;
	});

	selectEl.replaceChildren(...optionEls);
	selectEl.value = chosenValue;
}
