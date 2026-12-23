/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-notes.js
 * Description: Splits a release's notes into the items of a list.
 *
 * This file is part of Hobby Bingo.
 */

const LIST_MARK = '- ';

/**
 * Reads release notes that are a plain list, as the deploy writes them, so they can be shown as one.
 * @param {string} notes - The notes. Blank lines are ignored.
 * @returns {string[]|null} The text of each item, or null when any line is not a list item or there are none. Such
 *     notes, for example ones rewritten by hand on GitHub, are best shown as they are.
 */
export function readListItems(notes) {
	const lines = notes.split(/\r?\n/).filter((line) => line.trim() !== '');

	if (lines.length === 0 || !lines.every((line) => line.startsWith(LIST_MARK))) {
		return null;
	}

	return lines.map((line) => line.slice(LIST_MARK.length));
}
