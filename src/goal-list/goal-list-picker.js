/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-picker.js
 * Description: The Make a card form's tick-boxes for the goal lists a new card is drawn from.
 *
 * This file is part of Hobby Bingo.
 */

import { showFieldError } from '../shared/field-error.js';
import { BUILT_IN_LISTS, centreGoalsOf, DEFAULT_LIST_ID, offeredLists } from './goal-lists.js';

/**
 * The choice of goal lists for a new card (FR-8, FR-26, FR-27). It starts on the default list by itself. GoalListPanel
 * shows the tick-boxes for the user's own lists, which are in the same group.
 */
export class GoalListPicker {
	#customLists = [];
	#groupEl;
	#onListsChanged = () => {};
	#ownListsEl;
	#shouldUseCustomLists = false;

	/**
	 * Offers the built-in lists, with the user's own lists hidden.
	 * @param {HTMLFormElement} formEl - The Make a card form.
	 * @param {HTMLTemplateElement} choiceTemplateEl - The template holding one empty tick-box.
	 * @param {import('./goal-list-viewer.js').GoalListViewer} viewer - Shows the goals in a list.
	 */
	constructor(formEl, choiceTemplateEl, viewer) {
		const { centreGoal: centreGoalEl, goalLists: groupEl, gridSize: gridSizeEl } = formEl.elements;

		this.#groupEl = groupEl;
		this.#ownListsEl = groupEl.querySelector('.own-goal-lists');
		groupEl.querySelector('.goal-list-choices').replaceChildren(...BUILT_IN_LISTS.map((list) => {
			const choiceEl = choiceTemplateEl.content.cloneNode(true).firstElementChild;
			const inputEl = choiceEl.querySelector('input');

			inputEl.value = list.id;
			inputEl.checked = list.id === DEFAULT_LIST_ID;
			viewer.connect(choiceEl, list);

			return choiceEl;
		}));

		groupEl.addEventListener('change', () => this.#listsChanged());
		// Whether the lists can fill the card depends on these too, so changing one can put the problem right.
		[gridSizeEl, centreGoalEl].forEach((fieldEl) => fieldEl.addEventListener('change', () => this.#clearError()));
	}

	/**
	 * Gives the goals the ticked lists offer for the centre square (FR-59).
	 * @returns {string[]} The goals. There is always at least one.
	 */
	get centreGoals() {
		return centreGoalsOf(this.chosenLists);
	}

	/**
	 * Gives the lists that are ticked. The user's own lists count only while they are shown.
	 * @returns {import('./goal-lists.js').GoalList[]} The lists, in the order shown.
	 */
	get chosenLists() {
		const chosenIds = new Set([...this.#groupEl.querySelectorAll('input:checked')].map(({ value }) => value));

		return offeredLists(this.#customLists, this.#shouldUseCustomLists).filter(({ id }) => chosenIds.has(id));
	}

	/**
	 * Takes the user's own lists, each time they change.
	 * @param {import('./goal-list-format.js').CustomGoalList[]} customLists - The user's lists.
	 */
	setCustomLists(customLists) {
		this.#customLists = customLists;
		this.#listsChanged();
	}

	/**
	 * Shows or hides everything to do with the user's own lists (FR-58). Hidden lists stay saved, and keep their ticks.
	 * @param {boolean} shouldUseCustomLists - True to show them.
	 */
	setUseCustomLists(shouldUseCustomLists) {
		this.#shouldUseCustomLists = shouldUseCustomLists;
		this.#ownListsEl.hidden = !shouldUseCustomLists;
		this.#listsChanged();
	}

	/**
	 * Sets what to do each time the lists for the card may have changed.
	 * @param {function(): void} onListsChanged - Called after each change.
	 */
	watch(onListsChanged) {
		this.#onListsChanged = onListsChanged;
	}

	/**
	 * Clears the message about the lists.
	 */
	#clearError() {
		showFieldError(this.#groupEl, null);
	}

	/**
	 * Clears the message about the lists, and passes on that they changed.
	 */
	#listsChanged() {
		this.#clearError();
		this.#onListsChanged();
	}
}
