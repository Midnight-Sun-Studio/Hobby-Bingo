/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-storage.js
 * Description: Saves and loads the user's own goal lists in this browser's local storage.
 *
 * This file is part of Hobby Bingo.
 */

import { parseGoalLists, serialiseGoalLists } from '../goal-list/goal-list-format.js';
import { saveErrorCode } from './save-error.js';

/**
 * The local storage key the goal lists are saved under.
 * @type {string}
 */
export const GOAL_LIST_STORAGE_KEY = 'hobby-bingo-goal-lists';

/**
 * Changes the saved goal lists. The change is made to what is in storage, not to what is on screen, so a list saved in
 * another tab is kept.
 * @param {function(import('../goal-list/goal-list-format.js').GoalListRecord):
 *     import('../goal-list/goal-list-format.js').GoalListRecord} change - Gives the changed record.
 * @param {Storage} [storage] - Where to read and write. Defaults to the browser's localStorage.
 * @returns {{errorCode: string|null, lists: import('../goal-list/goal-list-format.js').CustomGoalList[]}} The lists as
 *     saved, or no lists and why nothing was saved: 'newerVersion' when a newer version of the app saved them, or a code
 *     from saveErrorCode.
 */
export function changeGoalLists(change, storage) {
	try {
		const store = storage ?? globalThis.localStorage;
		const record = parseGoalLists(store.getItem(GOAL_LIST_STORAGE_KEY));

		if (record.isNewer) {
			return { errorCode: 'newerVersion', lists: [] };
		}

		const changed = change(record);

		store.setItem(GOAL_LIST_STORAGE_KEY, serialiseGoalLists(changed));

		return { errorCode: null, lists: changed.lists };
	}
	catch (error) {
		return { errorCode: saveErrorCode(error), lists: [] };
	}
}

/**
 * Loads the user's goal lists.
 * @param {Storage} [storage] - Where to read from. Defaults to the browser's localStorage.
 * @returns {import('../goal-list/goal-list-format.js').CustomGoalList[]} The lists, or none when nothing is saved or the
 *     browser blocks storage.
 */
export function loadGoalLists(storage) {
	try {
		return parseGoalLists((storage ?? globalThis.localStorage).getItem(GOAL_LIST_STORAGE_KEY)).lists;
	}
	catch {
		// Browsers throw when site data is blocked. The built-in lists still work.
		return [];
	}
}
