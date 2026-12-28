/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-edits.js
 * Description: The steps of the square dialog that change a square: its goal, its date, moving its photo and undoing it.
 *
 * This file is part of Hobby Bingo.
 */

import { offeredLists } from '../goal-list/goal-lists.js';
import { calendarDateOf } from '../shared/calendar-date.js';
import { showFieldError } from '../shared/field-error.js';
import { showOptions } from '../shared/select-options.js';
import { loadGoalLists } from '../storage/goal-list-storage.js';
import { loadSettings } from '../storage/settings-storage.js';
import { DATE_ERRORS, GOAL_ERRORS, SQUARE_TEXT } from '../strings/en.js';
import { withCompletionDate, withGoal, withMovedPhoto, withoutCompletion } from './square-changes.js';
import { EARLIEST_DATE, GOAL_MAX_LENGTH, listMoveTargets, readCompletionDate, readGoal } from './square-fields.js';

// The value of the goal list's last choice, which shows the box for typing a goal. No goal is empty text.
const OWN_GOAL = '';

/**
 * What the edit steps need from the square dialog.
 * @typedef {object} SquareDialogControls
 * @property {function(): import('../card/card-format.js').Square} getSquare - Gives the square the dialog is open for.
 * @property {function(): import('../card/card-format.js').Square[]} getSquares - Gives the squares of its card.
 * @property {function(function(import('../card/card-format.js').Card): import('../card/card-format.js').Card): void} save -
 *     Saves a change to the card and closes the dialog, or says why it could not be saved.
 * @property {function(string): void} showStep - Shows one step and moves focus to its first control.
 */

/**
 * Starts the step that corrects a completed square's date (FR-33).
 * @param {HTMLDialogElement} dialogEl - The square dialog.
 * @param {SquareDialogControls} controls - What the step needs from the dialog.
 */
function startDateStep(dialogEl, { getSquare, save, showStep }) {
	const formEl = dialogEl.querySelector('.square-date-form');
	const dateEl = formEl.elements.date;

	dialogEl.querySelector('.square-edit-date').addEventListener('click', () => {
		dateEl.min = EARLIEST_DATE;
		dateEl.max = calendarDateOf(new Date());
		dateEl.value = getSquare().completedOn;
		showFieldError(dateEl, null);
		showStep('date');
	});

	formEl.addEventListener('submit', (event) => {
		event.preventDefault();

		const square = getSquare();
		const { completedOn, error } = readCompletionDate(dateEl.value, calendarDateOf(new Date()));

		showFieldError(dateEl, error ? DATE_ERRORS[error] : null);

		if (error) {
			dateEl.focus();
			return;
		}

		save((card) => withCompletionDate(card, square, completedOn));
	});
}

/**
 * Starts the step that changes the goal of a square still to do (FR-20): one from any of the goal lists,
 * or the user's own.
 * @param {HTMLDialogElement} dialogEl - The square dialog.
 * @param {SquareDialogControls} controls - What the step needs from the dialog.
 */
function startGoalStep(dialogEl, { getSquare, save, showStep }) {
	const formEl = dialogEl.querySelector('.square-goal-form');
	const { choice: choiceEl, goal: goalEl } = formEl.elements;
	const ownGoalEl = formEl.querySelector('.square-own-goal');
	const showOwnGoal = () => {
		ownGoalEl.hidden = choiceEl.value !== OWN_GOAL;
		showFieldError(goalEl, null);
	};

	goalEl.maxLength = GOAL_MAX_LENGTH;
	choiceEl.addEventListener('change', showOwnGoal);

	dialogEl.querySelector('.square-edit-goal').addEventListener('click', () => {
		const { goal } = getSquare();
		// Read each time, because the lists and the setting can change while the page is open.
		const lists = offeredLists(loadGoalLists(), loadSettings().shouldUseCustomLists);
		const groups = lists.map(({ goals, name }) => ({ options: goals.map(({ text }) => ({ text, value: text })), text: name }));
		const isListedGoal = lists.some(({ goals }) => goals.some(({ text }) => text === goal));

		showOptions(choiceEl, [...groups, { text: SQUARE_TEXT.ownGoal, value: OWN_GOAL }], isListedGoal ? goal : OWN_GOAL);
		goalEl.value = isListedGoal ? '' : goal;
		showOwnGoal();
		showStep('goal');
	});

	formEl.addEventListener('submit', (event) => {
		event.preventDefault();

		const square = getSquare();
		const { error, goal } = readGoal(choiceEl.value === OWN_GOAL ? goalEl.value : choiceEl.value);

		showFieldError(goalEl, error ? GOAL_ERRORS[error] : null);

		if (error) {
			goalEl.focus();
			return;
		}

		save((card) => withGoal(card, square, goal));
	});
}

/**
 * Starts the steps that move a photo to another square (FR-34). Moving it to a square that is already complete swaps
 * the two, and asks first.
 * @param {HTMLDialogElement} dialogEl - The square dialog.
 * @param {SquareDialogControls} controls - What the steps need from the dialog.
 */
function startMoveSteps(dialogEl, { getSquare, getSquares, save, showStep }) {
	const formEl = dialogEl.querySelector('.square-move-form');
	const targetEl = formEl.elements.target;
	const movePhoto = () => {
		const square = getSquare();
		const target = getSquares().find(({ id }) => id === targetEl.value);

		save((card) => withMovedPhoto(card, square, target));
	};

	dialogEl.querySelector('.square-move-photo').addEventListener('click', () => {
		const targets = listMoveTargets(getSquares(), getSquare().id);
		const options = targets.map(({ column, row, square: { completedOn, goal, id } }) =>
			({ text: SQUARE_TEXT.moveTarget({ column, goal, isComplete: Boolean(completedOn), row }), value: id }));

		showOptions(targetEl, options, options[0].value);
		showStep('move');
	});

	formEl.addEventListener('submit', (event) => {
		event.preventDefault();

		const target = getSquares().find(({ id }) => id === targetEl.value);

		if (!target.completedOn) {
			movePhoto();
			return;
		}

		dialogEl.querySelector('.square-swap-text').textContent = SQUARE_TEXT.swap(target.goal, Boolean(target.photoId));
		showStep('swap');
	});

	dialogEl.querySelector('.square-swap').addEventListener('click', movePhoto);
}

/**
 * Starts the steps that change a square. The dialog's other steps, for adding a photo, are its own.
 * @param {HTMLDialogElement} dialogEl - The square dialog.
 * @param {SquareDialogControls} controls - What the steps need from the dialog.
 */
export function startSquareEdits(dialogEl, controls) {
	startDateStep(dialogEl, controls);
	startGoalStep(dialogEl, controls);
	startMoveSteps(dialogEl, controls);
	startUndoStep(dialogEl, controls);
}

/**
 * Starts the step that makes a completed square to do again, once the user has confirmed it (FR-34).
 * @param {HTMLDialogElement} dialogEl - The square dialog.
 * @param {SquareDialogControls} controls - What the step needs from the dialog.
 */
function startUndoStep(dialogEl, { getSquare, save, showStep }) {
	dialogEl.querySelector('.square-undo').addEventListener('click', () => {
		dialogEl.querySelector('.square-undo-text').textContent = SQUARE_TEXT.undo(Boolean(getSquare().photoId));
		showStep('undo');
	});

	dialogEl.querySelector('.square-undo-confirm').addEventListener('click', () => {
		const square = getSquare();

		save((card) => withoutCompletion(card, square));
	});
}
