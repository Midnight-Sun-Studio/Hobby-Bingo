/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-viewer.js
 * Description: Shows what is in a goal list before a card is made: a tooltip on the list's name, and a button that opens its goals.
 *
 * This file is part of Hobby Bingo.
 */

import { openDialogFrom } from '../shared/open-dialog.js';
import { GOAL_LIST_TEXT } from '../strings/en.js';
import { listGoalNames } from './goal-lists.js';

/**
 * Opens the goals of any goal list in one dialog (FR-60). A tooltip needs a mouse, so touch and keyboard users need this.
 */
export class GoalListViewer {
	#dialogEl;

	/**
	 * Connects the dialog, which closes with its Close button or a press outside it.
	 * @param {HTMLDialogElement} dialogEl - The dialog.
	 */
	constructor(dialogEl) {
		this.#dialogEl = dialogEl;
		dialogEl.querySelector('.goal-list-view-close').addEventListener('click', () => dialogEl.close());
		dialogEl.addEventListener('click', (event) => {
			// The content covers the whole dialog, so only a press on the backdrop has the dialog itself as its target.
			if (event.target === dialogEl) {
				dialogEl.close();
			}
		});
	}

	/**
	 * Fills in a goal list's name, with a tooltip of its goals, and connects the button that shows them.
	 * @param {HTMLElement} rowEl - The element that holds the list's name and button.
	 * @param {import('./goal-lists.js').GoalList} list - The list.
	 */
	connect(rowEl, list) {
		const buttonEl = rowEl.querySelector('.goal-list-view');
		const nameEl = rowEl.querySelector('.goal-list-choice-name');

		nameEl.textContent = list.name;
		nameEl.title = listGoalNames(list);
		buttonEl.setAttribute('aria-label', GOAL_LIST_TEXT.viewButton(list.name));
		buttonEl.addEventListener('click', () => this.#open(buttonEl, list));
	}

	/**
	 * Shows the goals in a list.
	 * @param {HTMLButtonElement} buttonEl - The button that was pressed.
	 * @param {import('./goal-lists.js').GoalList} list - The list.
	 */
	#open(buttonEl, { goals, name }) {
		this.#dialogEl.querySelector('.goal-list-view-heading').textContent = name;
		this.#dialogEl.querySelector('.goal-list-view-goals').replaceChildren(...goals.map(({ text }) => {
			const goalEl = document.createElement('li');

			goalEl.textContent = text;

			return goalEl;
		}));
		openDialogFrom(buttonEl, this.#dialogEl);
	}
}
