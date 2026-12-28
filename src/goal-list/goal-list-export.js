/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-export.js
 * Description: Connects the Export lists button and its dialog, which save the user's own goal lists to a file.
 *
 * This file is part of Hobby Bingo.
 */

import { showFieldError } from '../shared/field-error.js';
import { openDialogFrom } from '../shared/open-dialog.js';
import { saveFile } from '../shared/save-file.js';
import { GOAL_LIST_ERRORS, GOAL_LIST_TEXT } from '../strings/en.js';
import { createGoalListFile, GOAL_LIST_FILE_NAME } from './goal-list-file.js';
import { showGoalListMessages } from './goal-list-messages.js';

/**
 * Starts the Export lists button, which stays hidden until there is a list (FR-61). Its dialog starts with every list
 * ticked, so the user can save them all or share one.
 * @param {HTMLElement} sectionEl - The part of the form that holds the button and its messages.
 * @param {HTMLDialogElement} dialogEl - The dialog that asks which lists to export.
 * @param {function(): void} refreshLists - Reads the saved lists again and passes them to the function returned here.
 * @returns {function(import('./goal-list-format.js').CustomGoalList[]): void} Call this with the user's lists each time
 *     they change.
 */
export function startGoalListExport(sectionEl, dialogEl, refreshLists) {
	const buttonEl = sectionEl.querySelector('.goal-list-export');
	const choiceTemplateEl = dialogEl.querySelector('.export-lists-choice-template');
	const choicesEl = dialogEl.querySelector('.export-lists-choices');
	const groupEl = dialogEl.querySelector('.export-lists-group');
	let lists = [];

	buttonEl.addEventListener('click', () => {
		// Another tab may have changed the lists since they were shown, and the file should hold them as they are now.
		refreshLists();

		if (lists.length === 0) {
			// This button is gone.
			sectionEl.querySelector('.goal-list-new').focus();
			return;
		}

		choicesEl.replaceChildren(...lists.map((list) => {
			const choiceEl = choiceTemplateEl.content.cloneNode(true).firstElementChild;

			choiceEl.querySelector('input').value = list.id;
			choiceEl.querySelector('.export-lists-name').textContent = list.name;

			return choiceEl;
		}));
		showFieldError(groupEl, null);
		openDialogFrom(buttonEl, dialogEl);
	});

	groupEl.addEventListener('change', () => showFieldError(groupEl, null));
	dialogEl.querySelector('.export-lists-cancel').addEventListener('click', () => dialogEl.close());
	dialogEl.querySelector('.export-lists-form').addEventListener('submit', (event) => {
		const chosenIds = new Set([...choicesEl.querySelectorAll('input:checked')].map(({ value }) => value));

		event.preventDefault();

		if (chosenIds.size === 0) {
			showFieldError(groupEl, GOAL_LIST_ERRORS.exported.none());
			groupEl.focus();
			return;
		}

		const text = createGoalListFile(lists.filter(({ id }) => chosenIds.has(id)), new Date());

		dialogEl.close();
		saveFile(new Blob([text], { type: 'application/json' }), GOAL_LIST_FILE_NAME);
		showGoalListMessages(sectionEl, { status: GOAL_LIST_TEXT.exported(GOAL_LIST_FILE_NAME) });
	});

	return (newLists) => {
		lists = newLists;
		buttonEl.hidden = newLists.length === 0;
	};
}
