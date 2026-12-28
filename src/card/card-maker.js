/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-maker.js
 * Description: Connects the Make a card form to card generation: offers the choices, checks the details, then saves and shows the new card.
 *
 * This file is part of Hobby Bingo.
 */

import { readChosenGoals } from '../goal-list/goal-lists.js';
import { SAVE_ERRORS } from '../strings/en.js';
import { readWatermark } from '../watermark/watermark-reader.js';
import { cardYearChoices, defaultCardYear } from './card-details.js';
import { readDetailFields, showDetailErrors, startDetailFields } from './card-details-form.js';
import { withWatermark } from './card-format.js';
import { generateCard } from './card-generator.js';
import { readCardOptions, startCardOptions } from './card-options-form.js';
import { saveNewCard } from './card-saver.js';
import { createPresetCard } from './preset-cards.js';

// The form's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['title', 'year', 'name', 'goalLists', 'watermark'];

/**
 * Makes a card, saves it and shows it. Any cards already made are kept.
 * @param {object} choices - What was entered in the form.
 * @param {string} choices.centreGoal - The goal for the centre square. A preset has its own.
 * @param {import('./card-details.js').CardDetails} choices.details - The new card's title, year and name.
 * @param {import('./default-goals.js').GoalRange[]} choices.goals - The goals to pick from. A preset has its own.
 * @param {import('./preset-cards.js').PresetCard|null} choices.preset - The preset to make the card from, or null to pick
 *     its goals at random.
 * @param {number|null} choices.size - The number of squares along each side, or null for a preset.
 * @param {import('../photo/photo-format.js').Photo|null} choices.watermark - Its watermark image, or null.
 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card.
 * @returns {Promise<string|null>} A code from SAVE_ERRORS, or null when the card was made.
 */
async function makeCard({ centreGoal, details, goals, preset, size, watermark }, cardPanel) {
	const plainCard = preset ? createPresetCard(details, preset) : generateCard(details, { centreGoal, goals, size });
	const newCard = withWatermark(plainCard, watermark?.id ?? null);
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
 * @param {object} options - What the form works with.
 * @param {import('./card-panel.js').CardPanel} options.cardPanel - Shows the card.
 * @param {import('../goal-list/goal-list-picker.js').GoalListPicker} options.goalListPicker - The form's choice of goal lists.
 * @param {Date} [options.now] - The current time, which sets the years on offer and the one chosen first. Defaults to now.
 * @param {Promise<void>} options.opening - Settles once any saved card is on show, so it cannot take the new card's place.
 *     It must not reject.
 */
export function startCardMaker(formEl, { cardPanel, goalListPicker, now = new Date(), opening }) {
	const saveErrorEl = formEl.querySelector('.card-save-error');
	const years = cardYearChoices(now);
	// True while a new card is being saved, so a second press cannot make two.
	let isMaking = false;
	// Counts the presses of Make card, so only the latest makes a card if an image is slow to open.
	let pressCount = 0;

	startDetailFields(formEl, years, defaultCardYear(now));
	startCardOptions(formEl, years, goalListPicker);

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();

		if (isMaking) {
			return;
		}

		pressCount += 1;
		saveErrorEl.hidden = true;

		const thisPress = pressCount;
		// Read before anything is awaited, so changing the form while an image opens does not change this card.
		const { centreGoal, preset, size, years: yearsOnOffer } = readCardOptions(formEl, years);
		const { details, errors: detailErrors } = readDetailFields(formEl, yearsOnOffer);
		const { error: goalListError, goals } = preset ? { error: null, goals: [] } : readChosenGoals(goalListPicker.chosenLists, { centreGoal, size });
		const [{ errorCode, photo }] = await Promise.all([readWatermark(formEl.elements.watermark.files[0]), opening]);

		if (thisPress !== pressCount) {
			return;
		}

		const errors = { ...detailErrors, goalLists: goalListError, watermark: errorCode };

		if (showDetailErrors(formEl, FIELD_NAMES, errors)) {
			return;
		}

		isMaking = true;

		const saveErrorCode = await makeCard({ centreGoal, details, goals, preset, size, watermark: photo }, cardPanel);

		isMaking = false;
		saveErrorEl.textContent = saveErrorCode ? SAVE_ERRORS[saveErrorCode] : '';
		saveErrorEl.hidden = !saveErrorCode;
	});
}
