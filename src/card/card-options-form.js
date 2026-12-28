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
import { FREE_GOAL } from './default-goals.js';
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
 * Shows the goals on offer for the centre square.
 * @param {HTMLSelectElement} centreGoalEl - The Centre square list.
 * @param {string[]} goals - The goals.
 * @param {string} chosenGoal - The goal to choose. The first is chosen when this one is not on offer.
 * @param {string} hint - The hint under the list.
 */
function showCentreGoals(centreGoalEl, goals, chosenGoal, hint) {
	showOptions(centreGoalEl, goals.map((text) => ({ text, value: text })), goals.includes(chosenGoal) ? chosenGoal : goals[0]);
	document.getElementById(`${centreGoalEl.id}-hint`).textContent = hint;
}

/**
 * Shows the years that go with the choice in the Grid size list. A preset has its own year and goals, so the year, goal
 * lists and centre square cannot be changed while it is chosen.
 * @param {HTMLFormElement} formEl - The Make a card form.
 * @param {number[]} years - The years on offer for an ordinary card.
 * @param {string} year - The year to choose.
 */
function showChoices(formEl, years, year) {
	const { centreGoal: centreGoalEl, goalLists: goalListsEl, gridSize: gridSizeEl, year: yearEl } = formEl.elements;
	const { preset, years: yearsOnOffer } = readCardOptions(formEl, years);
	const hints = preset ? CARD_OPTION_TEXT.presetHints : CARD_OPTION_TEXT.gridHints;

	showYears(yearEl, yearsOnOffer, year);
	// Set each time, as Firefox can keep a field disabled when the page is reloaded.
	yearEl.disabled = Boolean(preset);
	centreGoalEl.disabled = Boolean(preset);
	goalListsEl.disabled = Boolean(preset);
	document.getElementById(`${gridSizeEl.id}-hint`).textContent = hints.gridSize;
	document.getElementById(`${goalListsEl.id}-hint`).textContent = hints.goalLists;
}

/**
 * Fills the form's lists, starting on a 5x5 card with the free square. Choosing a preset changes the title, year and
 * centre square (FR-57), and the goal lists set which goals it can hold (FR-59).
 * @param {HTMLFormElement} formEl - The Make a card form, with a year already chosen.
 * @param {number[]} years - The years on offer for an ordinary card.
 * @param {import('../goal-list/goal-list-picker.js').GoalListPicker} goalListPicker - The form's choice of goal lists.
 */
export function startCardOptions(formEl, years, goalListPicker) {
	const { centreGoal: centreGoalEl, gridSize: gridSizeEl, title: titleEl, year: yearEl } = formEl.elements;
	const sizes = GRID_SIZES.map((size) => ({ text: CARD_OPTION_TEXT.gridSize(size), value: String(size) }));
	const presets = PRESET_CARDS.map(({ id, title }) => ({ text: title, value: id }));
	// What the user last chose for the centre square. It comes back whenever it is on offer.
	let chosenGoal = FREE_GOAL;
	// What the form showed before a preset was chosen, or null while an ordinary grid size is chosen.
	let remembered = null;

	const showListCentreGoals = () => {
		const { centreGoals } = goalListPicker;
		const hint = centreGoals.includes(FREE_GOAL) ? CARD_OPTION_TEXT.gridHints.centreGoal : CARD_OPTION_TEXT.listCentreGoalHint;

		showCentreGoals(centreGoalEl, centreGoals, chosenGoal, hint);
	};

	showOptions(gridSizeEl, [...sizes, ...presets], String(DEFAULT_GRID_SIZE));
	showChoices(formEl, years, yearEl.value);
	showListCentreGoals();

	centreGoalEl.addEventListener('change', () => {
		chosenGoal = centreGoalEl.value;
	});
	goalListPicker.watch(() => {
		// A preset has its own centre square, whatever the lists are.
		if (!remembered) {
			showListCentreGoals();
		}
	});

	gridSizeEl.addEventListener('change', () => {
		const preset = findPresetCard(gridSizeEl.value);
		const shown = { centreGoal: chosenGoal, title: titleEl.value, year: yearEl.value };
		const next = formValuesFor(preset, shown, remembered);

		if (next.shown.title !== shown.title) {
			titleEl.value = next.shown.title;
			showFieldError(titleEl, null);
		}

		remembered = next.remembered;
		showChoices(formEl, years, next.shown.year);

		if (preset) {
			showCentreGoals(centreGoalEl, [next.shown.centreGoal], next.shown.centreGoal, CARD_OPTION_TEXT.presetHints.centreGoal);
		}
		else {
			showListCentreGoals();
		}
	});
}
