/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        save-error.js
 * Description: Tells apart the reasons a save can fail, so the app can say what to do about each.
 *
 * This file is part of Hobby Bingo.
 */

// The names of the errors that have a message of their own.
const ERROR_CODES = new Map([
	['NotFoundError', 'missing'],
	['QuotaExceededError', 'full'],
	['SquareChangedError', 'changed'],
]);

/**
 * Gives a code for why a save failed, which SAVE_ERRORS in the strings module turns into a message.
 * @param {*} error - What the save threw.
 * @returns {'changed'|'failed'|'full'|'missing'} 'full' when the device has no room left, 'missing' when the card being
 *     changed is no longer saved, 'changed' when a square was changed in another tab first, or 'failed' for anything
 *     else, such as a browser that blocks storage.
 */
export function saveErrorCode(error) {
	return ERROR_CODES.get(error?.name) ?? 'failed';
}
