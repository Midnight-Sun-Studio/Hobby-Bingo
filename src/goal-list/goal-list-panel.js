/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-panel.js
 * Description: The user's own goal lists in the Make a card form: offers them for a card, and makes, changes, deletes, exports and imports them.
 *
 * This file is part of Hobby Bingo.
 */

import { DEFAULT_GRID_SIZE } from '../card/grid-size.js';
import { askDialog } from '../shared/ask-dialog.js';
import { showFieldError } from '../shared/field-error.js';
import { openDialogFrom } from '../shared/open-dialog.js';
import { changeGoalLists, loadGoalLists } from '../storage/goal-list-storage.js';
import { askToKeepData } from '../storage/persistent-storage.js';
import { GOAL_LIST_ERRORS, GOAL_LIST_SAVE_ERRORS, GOAL_LIST_TEXT } from '../strings/en.js';
import { startGoalListExport } from './goal-list-export.js';
import { createGoalList, LIST_NAME_MAX_LENGTH, readGoalListFields, withGoalList, withoutGoalList } from './goal-list-format.js';
import { startGoalListImport } from './goal-list-import.js';
import { showGoalListMessages } from './goal-list-messages.js';
import { BUILT_IN_LISTS, findShortage, toGoalList } from './goal-lists.js';

// The value of the dialog's Delete list button, which the dialog reports when it closes.
const DELETE_ANSWER = 'delete';
// The dialog's fields in the order they appear, so focus goes to the first one with a problem.
const FIELD_NAMES = ['name', 'goals'];

/**
 * The user's own goal lists (FR-8). Every change is saved before it is shown.
 */
export class GoalListPanel {
	#deleteDialogEl;
	#dialogEl;
	#editedId = null;
	#formEl;
	#itemTemplateEl;
	#itemsEl;
	#lists = [];
	#newEl;
	#onListsChanged;
	#sectionEl;
	#setExportLists;
	#viewer;

	/**
	 * Connects the controls and lists the saved goal lists.
	 * @param {object} elements - The page elements the lists use.
	 * @param {HTMLDialogElement} elements.deleteDialogEl - The dialog that asks before a list is deleted.
	 * @param {HTMLDialogElement} elements.dialogEl - The dialog that makes or changes a list.
	 * @param {HTMLDialogElement} elements.exportDialogEl - The dialog that asks which lists to export.
	 * @param {HTMLTemplateElement} elements.itemTemplateEl - The template holding one empty list item.
	 * @param {HTMLDialogElement} elements.replaceDialogEl - The dialog that asks before an imported list replaces one.
	 * @param {HTMLElement} elements.sectionEl - The part of the form that holds the lists.
	 * @param {import('./goal-list-viewer.js').GoalListViewer} viewer - Shows the goals in a list.
	 * @param {function(import('./goal-list-format.js').CustomGoalList[]): void} onListsChanged - Called with the user's
	 *     lists now, and each time they change.
	 */
	constructor({ deleteDialogEl, dialogEl, exportDialogEl, itemTemplateEl, replaceDialogEl, sectionEl }, viewer, onListsChanged) {
		this.#deleteDialogEl = deleteDialogEl;
		this.#dialogEl = dialogEl;
		this.#formEl = dialogEl.querySelector('.goal-list-form');
		this.#itemTemplateEl = itemTemplateEl;
		this.#itemsEl = sectionEl.querySelector('.goal-list-items');
		this.#newEl = sectionEl.querySelector('.goal-list-new');
		this.#onListsChanged = onListsChanged;
		this.#sectionEl = sectionEl;
		this.#setExportLists = startGoalListExport(sectionEl, exportDialogEl, () => this.#setLists(loadGoalLists()));
		this.#viewer = viewer;

		this.#formEl.elements.name.maxLength = LIST_NAME_MAX_LENGTH;
		this.#newEl.addEventListener('click', () => this.#openDialog(this.#newEl, null));
		dialogEl.querySelector('.goal-list-cancel').addEventListener('click', () => dialogEl.close());
		this.#formEl.addEventListener('submit', (event) => {
			event.preventDefault();
			this.#save();
		});
		startGoalListImport(sectionEl, replaceDialogEl, (lists) => this.#setLists(lists));
		this.#setLists(loadGoalLists());
	}

	/**
	 * Builds the list item for a goal list.
	 * @param {import('./goal-list-format.js').CustomGoalList} list - The goal list.
	 * @param {boolean} isChosen - True when it is ticked for the card.
	 * @returns {HTMLElement} The item, with its buttons connected.
	 */
	#buildItem(list, isChosen) {
		const itemEl = this.#itemTemplateEl.content.cloneNode(true).firstElementChild;
		const changeEl = itemEl.querySelector('.goal-list-change');
		const countEl = itemEl.querySelector('.goal-list-count');
		const deleteEl = itemEl.querySelector('.goal-list-delete');
		const inputEl = itemEl.querySelector('input');
		const goalList = toGoalList(list);
		const isTooShort = Boolean(findShortage(goalList.goals, DEFAULT_GRID_SIZE, goalList.centreGoals[0]));

		inputEl.value = list.id;
		inputEl.checked = isChosen;
		countEl.id = `goal-list-count-${list.id}`;
		inputEl.setAttribute('aria-describedby', countEl.id);
		this.#viewer.connect(itemEl, goalList);
		countEl.textContent = GOAL_LIST_TEXT.goalCount(list.goals.length, isTooShort);
		changeEl.setAttribute('aria-label', GOAL_LIST_TEXT.changeButton(list.name));
		deleteEl.setAttribute('aria-label', GOAL_LIST_TEXT.deleteButton(list.name));
		changeEl.addEventListener('click', () => this.#openDialog(changeEl, list));
		deleteEl.addEventListener('click', () => this.#delete(list, deleteEl));

		return itemEl;
	}

	/**
	 * Deletes a goal list once the user agrees. Cards made from it keep their goals.
	 * @param {import('./goal-list-format.js').CustomGoalList} list - The goal list.
	 * @param {HTMLButtonElement} deleteEl - The button that was pressed.
	 */
	async #delete(list, deleteEl) {
		this.#deleteDialogEl.querySelector('.delete-goal-list-text').textContent = GOAL_LIST_TEXT.deleteQuestion(list.name);
		// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to.
		deleteEl.focus();

		if (await askDialog(this.#deleteDialogEl) !== DELETE_ANSWER) {
			return;
		}

		const { errorCode, lists } = changeGoalLists((record) => withoutGoalList(record, list.id));

		showGoalListMessages(this.#sectionEl, { errorCode });

		if (!errorCode) {
			this.#setLists(lists);
			// The Delete button is gone.
			this.#newEl.focus();
		}
	}

	/**
	 * Opens the dialog to make a goal list or change one.
	 * @param {HTMLButtonElement} buttonEl - The button that was pressed.
	 * @param {import('./goal-list-format.js').CustomGoalList|null} list - The goal list to change, or null for a new one.
	 */
	#openDialog(buttonEl, list) {
		const { goals: goalsEl, name: nameEl } = this.#formEl.elements;

		this.#editedId = list?.id ?? null;
		this.#dialogEl.querySelector('.goal-list-dialog-heading').textContent = list ? GOAL_LIST_TEXT.changeHeading : GOAL_LIST_TEXT.newHeading;
		nameEl.value = list?.name ?? '';
		goalsEl.value = list?.goals.join('\n') ?? '';
		this.#showFieldErrors({});
		this.#showSaveError(null);
		openDialogFrom(buttonEl, this.#dialogEl);
	}

	/**
	 * Saves the goal list in the dialog and closes it, or says what needs fixing.
	 */
	#save() {
		const { goals: goalsEl, name: nameEl } = this.#formEl.elements;
		const id = this.#editedId ?? undefined;
		const otherNames = [...BUILT_IN_LISTS, ...this.#lists.filter((list) => list.id !== id)].map(({ name }) => name);
		const { details, errors } = readGoalListFields({ goals: goalsEl.value, name: nameEl.value }, otherNames);

		this.#showFieldErrors(errors);

		if (!details) {
			this.#formEl.elements[FIELD_NAMES.find((fieldName) => errors[fieldName])].focus();
			return;
		}

		const { errorCode, lists } = changeGoalLists((record) => withGoalList(record, createGoalList(details, { id })));

		this.#showSaveError(errorCode);

		if (errorCode) {
			return;
		}

		// Not awaited, because Firefox waits for the user to answer. It never rejects.
		askToKeepData();
		showGoalListMessages(this.#sectionEl);
		this.#dialogEl.close();
		this.#setLists(lists);

		if (id) {
			// The button that opened the dialog has been replaced by a new one.
			[...this.#itemsEl.children].find((itemEl) => itemEl.querySelector('input').value === id).querySelector('.goal-list-change').focus();
		}
	}

	/**
	 * Shows the goal lists and passes them on. Lists that are ticked stay ticked.
	 * @param {import('./goal-list-format.js').CustomGoalList[]} lists - The user's lists.
	 */
	#setLists(lists) {
		const chosenIds = new Set([...this.#itemsEl.querySelectorAll('input:checked')].map(({ value }) => value));

		this.#lists = lists;
		this.#itemsEl.replaceChildren(...lists.map((list) => this.#buildItem(list, chosenIds.has(list.id))));
		this.#itemsEl.hidden = lists.length === 0;
		this.#setExportLists(lists);
		this.#onListsChanged(lists);
	}

	/**
	 * Shows the problem with each of the dialog's fields under it, and clears the others.
	 * @param {Object<string, import('./goal-list-format.js').GoalListError>} errors - The problems, by field.
	 */
	#showFieldErrors(errors) {
		FIELD_NAMES.forEach((fieldName) => {
			const error = errors[fieldName];

			showFieldError(this.#formEl.elements[fieldName], error ? GOAL_LIST_ERRORS[fieldName][error.code](error) : null);
		});
	}

	/**
	 * Shows in the dialog why its goal list could not be saved, or clears the message.
	 * @param {string|null} errorCode - A code from GOAL_LIST_SAVE_ERRORS, or null.
	 */
	#showSaveError(errorCode) {
		const errorEl = this.#dialogEl.querySelector('.goal-list-save-error');

		errorEl.textContent = errorCode ? GOAL_LIST_SAVE_ERRORS[errorCode] : '';
		errorEl.hidden = !errorCode;
	}
}
