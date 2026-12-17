/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        backup-messages.js
 * Description: Shows the messages under the Export card and Import card buttons.
 *
 * This file is part of Hobby Bingo.
 */

import { CARD_FILE_ERRORS } from '../strings/en.js';

/**
 * Shows what happened to the last export or import, replacing any message shown before.
 * @param {HTMLElement} sectionEl - The section that holds the buttons and their messages.
 * @param {object} [messages] - What to show. Leave it out to clear both messages.
 * @param {string|null} [messages.errorCode] - A code from CARD_FILE_ERRORS, or null when nothing went wrong.
 * @param {string} [messages.status] - A line saying what was done, or empty text.
 */
export function showBackupMessages(sectionEl, { errorCode = null, status = '' } = {}) {
	const errorEl = sectionEl.querySelector('.backup-error');

	errorEl.textContent = errorCode ? CARD_FILE_ERRORS[errorCode] : '';
	errorEl.hidden = !errorCode;
	sectionEl.querySelector('.backup-status').textContent = status;
}
