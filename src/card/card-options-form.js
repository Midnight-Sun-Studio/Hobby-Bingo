/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-options-form.js
 * Description: The Make a card form's lists of years, grid sizes, preset cards and centre goals, and how choosing a preset changes them.
 *
 * This file is part of Hobby Bingo.
 */

import { showFieldError } from '../shared/field-error.js';
import { showOptions } from '../shared/select-options.js';
import { CARD_OPTION_TEXT } from '../strings/en.js';
import { showYears } from './card-details-form.js';
import { CHALLENGING_GOALS, FREE_GOAL } from './default-goals.js';
import { DEFAULT_GRID_SIZE, GRID_SIZES } from './grid-size.js';
import { findPresetCard, formValuesFor, PRESET_CARDS } from './preset-cards.js';

/**
 * Reads what is chosen in the form's Grid size and Centre square lists.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {number[]} years - The years on offer for an ordinary card.
 * @returns {{centreGoal: string, preset: import('./preset-cards.js').PresetCard|null, size: number|null, years: number[]}}
 *     The centre goal, the preset or null, the number of squares along each side or null for a preset, and the years the
 *     card can be for.
 */
export function readCardOptions({ elements }, years) {
	const { centreGoal: { value: centreGoal }, gridSize: { value: gridSize } } = elements;
	const preset = findPresetCard(gridSize);

	return preset ? { centreGoal, preset, size: null, years: [preset.year] } : { centreGoal, preset, size: Number(gridSize), years };
}

/**
 * Shows the years and centre goals that go with the choice in the Grid size list. A preset has only its own, so those
 * lists cannot be changed while it is chosen.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {number[]} years - The years on offer for an ordinary card.
 * @param {{centreGoal: string, year: string}} chosen - The centre goal and year to choose.
 */
function showChoices(formEl, years, { centreGoal, year }) {
	const { centreGoal: centreGoalEl, gridSize: gridSizeEl, year: yearEl } = formEl.elements;
	const { preset, years: yearsOnOffer } = readCardOptions(formEl, years);
	const centreGoals = preset ? [centreGoal] : [FREE_GOAL, ...CHALLENGING_GOALS];
	const hints = preset ? CARD_OPTION_TEXT.presetHints : CARD_OPTION_TEXT.gridHints;

	showYears(yearEl, yearsOnOffer, year);
	showOptions(centreGoalEl, centreGoals.map((text) => ({ text, value: text })), centreGoal);
	// Set each time, as Firefox can keep a field disabled when the page is reloaded.
	yearEl.disabled = Boolean(preset);
	centreGoalEl.disabled = Boolean(preset);
	document.getElementById(`${gridSizeEl.id}-hint`).textContent = hints.gridSize;
	document.getElementById(`${centreGoalEl.id}-hint`).textContent = hints.centreGoal;
}

/**
 * Fills the form's lists, starting on a 5x5 card with the free square, and changes the title, year and centre square
 * when a preset is chosen (FR-57).
 * @param {HTMLFormElement} formEl - The Make a card form, with a year already chosen.
 * @param {number[]} years - The years on offer for an ordinary card.
 */
export function startCardOptions(formEl, years) {
	const { centreGoal: centreGoalEl, gridSize: gridSizeEl, title: titleEl, year: yearEl } = formEl.elements;
	const sizes = GRID_SIZES.map((size) => ({ text: CARD_OPTION_TEXT.gridSize(size), value: String(size) }));
	const presets = PRESET_CARDS.map(({ id, title }) => ({ text: title, value: id }));
	// What the form showed before a preset was chosen, or null while an ordinary grid size is chosen.
	let remembered = null;

	showOptions(gridSizeEl, [...sizes, ...presets], String(DEFAULT_GRID_SIZE));
	showChoices(formEl, years, { centreGoal: FREE_GOAL, year: yearEl.value });

	gridSizeEl.addEventListener('change', () => {
		const shown = { centreGoal: centreGoalEl.value, title: titleEl.value, year: yearEl.value };
		const next = formValuesFor(findPresetCard(gridSizeEl.value), shown, remembered);

		if (next.shown.title !== shown.title) {
			titleEl.value = next.shown.title;
			showFieldError(titleEl, null);
		}

		remembered = next.remembered;
		showChoices(formEl, years, next.shown);
	});
}
