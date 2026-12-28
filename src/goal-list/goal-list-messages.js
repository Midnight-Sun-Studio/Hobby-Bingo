/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-messages.js
 * Description: Shows the messages under the user's own goal lists.
 *
 * This file is part of Hobby Bingo.
 */

import { GOAL_LIST_FILE_ERRORS } from '../strings/en.js';

/**
 * Shows what happened to the user's goal lists, replacing any message shown before.
 * @param {HTMLElement} sectionEl - The part of the form that holds the lists and their messages.
 * @param {object} [messages] - What to show. Leave it out to clear both messages.
 * @param {string|null} [messages.errorCode] - A code from GOAL_LIST_FILE_ERRORS, or null when nothing went wrong.
 * @param {string} [messages.status] - A line saying what was done, or empty text.
 */
export function showGoalListMessages(sectionEl, { errorCode = null, status = '' } = {}) {
	const errorEl = sectionEl.querySelector('.goal-list-error');

	errorEl.textContent = errorCode ? GOAL_LIST_FILE_ERRORS[errorCode] : '';
	errorEl.hidden = !errorCode;
	sectionEl.querySelector('.goal-list-status').textContent = status;
}
