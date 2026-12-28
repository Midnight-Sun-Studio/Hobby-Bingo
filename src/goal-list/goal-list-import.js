/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-import.js
 * Description: Connects the Import lists button, which adds the goal lists in a file to the user's own.
 *
 * This file is part of Hobby Bingo.
 */

import { askDialog } from '../shared/ask-dialog.js';
import { changeGoalLists, loadGoalLists } from '../storage/goal-list-storage.js';
import { askToKeepData } from '../storage/persistent-storage.js';
import { GOAL_LIST_TEXT } from '../strings/en.js';
import { GoalListFileError, readGoalListFile } from './goal-list-file.js';
import { findChangedLists, mergeGoalLists } from './goal-list-merge.js';
import { showGoalListMessages } from './goal-list-messages.js';

// The value of the dialog's Replace list button, which the dialog reports when it closes.
const REPLACE_ANSWER = 'replace';

/**
 * Asks about each list in a file that differs from the one in the app.
 * @param {import('./goal-list-merge.js').ChangedList[]} changedLists - The lists that differ.
 * @param {HTMLDialogElement} replaceDialogEl - The dialog that asks.
 * @returns {Promise<Set<string>>} The IDs of the lists the user chose to replace.
 */
async function askWhichToReplace(changedLists, replaceDialogEl) {
	const replacedIds = new Set();

	for (const { imported, saved } of changedLists) {
		replaceDialogEl.querySelector('.replace-goal-list-text').textContent = GOAL_LIST_TEXT.replaceQuestion(saved.name, imported.name);

		if (await askDialog(replaceDialogEl) === REPLACE_ANSWER) {
			replacedIds.add(saved.id);
		}
	}

	return replacedIds;
}

/**
 * Imports a goal lists file: checks all of it, asks about lists that differ from those in the app, then saves everything
 * in one write, so a failed save leaves the user's lists as they were.
 * @param {File} file - The file the user picked.
 * @param {HTMLDialogElement} replaceDialogEl - The dialog that asks before a list is replaced.
 * @returns {Promise<{errorCode: string|null, merged: import('./goal-list-merge.js').MergedLists|null}>} What the import
 *     did, or a code from GOAL_LIST_FILE_ERRORS when nothing was changed. It never rejects.
 */
async function importGoalListFile(file, replaceDialogEl) {
	const { errorCode: readErrorCode, lists: importedLists } = await readFile(file);

	if (readErrorCode) {
		return { errorCode: readErrorCode, merged: null };
	}

	const replacedIds = await askWhichToReplace(findChangedLists(loadGoalLists(), importedLists), replaceDialogEl);
	let merged = null;
	const { errorCode } = changeGoalLists((record) => {
		merged = mergeGoalLists(record.lists, importedLists, replacedIds);

		return { ...record, lists: merged.lists };
	});

	return errorCode ? { errorCode, merged: null } : { errorCode: null, merged };
}

/**
 * Reads the goal lists from a file.
 * @param {File} file - The file the user picked.
 * @returns {Promise<{errorCode: string|null, lists: import('./goal-list-format.js').CustomGoalList[]}>} The lists, or a
 *     code from GOAL_LIST_FILE_ERRORS when the file cannot be used.
 */
async function readFile(file) {
	try {
		return { errorCode: null, lists: readGoalListFile(await file.text()) };
	}
	catch (error) {
		return { errorCode: error instanceof GoalListFileError ? error.reason : 'unreadable', lists: [] };
	}
}

/**
 * Starts the Import lists button, which is offered even before there is a list, so lists can be brought to a new device
 * or opened from someone else (FR-61).
 * @param {HTMLElement} sectionEl - The part of the form that holds the button and its messages.
 * @param {HTMLDialogElement} replaceDialogEl - The dialog that asks before a list is replaced.
 * @param {function(import('./goal-list-format.js').CustomGoalList[]): void} onImport - Called with the user's lists once
 *     a file has been imported.
 */
export function startGoalListImport(sectionEl, replaceDialogEl, onImport) {
	const buttonEl = sectionEl.querySelector('.goal-list-import');
	const fileInputEl = sectionEl.querySelector('.goal-list-file-input');
	// True while a file is being imported, so a second file cannot be imported over it.
	let isImporting = false;

	buttonEl.addEventListener('click', () => fileInputEl.click());
	fileInputEl.addEventListener('change', async () => {
		const [file] = fileInputEl.files;

		// Forgets the choice, so choosing the same file again still counts as a change.
		fileInputEl.value = '';

		if (!file || isImporting) {
			return;
		}

		isImporting = true;
		showGoalListMessages(sectionEl);
		// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to after a question.
		buttonEl.focus();

		const { errorCode, merged } = await importGoalListFile(file, replaceDialogEl);

		isImporting = false;

		if (errorCode) {
			showGoalListMessages(sectionEl, { errorCode });
			return;
		}

		// Not awaited, because Firefox waits for the user to answer. It never rejects.
		askToKeepData();
		onImport(merged.lists);
		showGoalListMessages(sectionEl, { status: GOAL_LIST_TEXT.imported(merged) });
	});
}
