/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        save-error.js
 * Description: Tells apart the reasons a save can fail, so the app can say what to do about each.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Gives a code for why a save failed, which SAVE_ERRORS in the strings module turns into a message.
 * @param {*} error - What the save threw.
 * @returns {'failed'|'full'|'missing'} 'full' when the device has no room left, 'missing' when the card being
 *     changed is no longer saved, or 'failed' for anything else, such as a browser that blocks storage.
 */
export function saveErrorCode(error) {
	if (error?.name === 'QuotaExceededError') {
		return 'full';
	}

	return error?.name === 'NotFoundError' ? 'missing' : 'failed';
}
