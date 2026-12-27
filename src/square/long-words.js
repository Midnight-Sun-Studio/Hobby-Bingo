/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        long-words.js
 * Description: Finds goals with a word too long for a phone's squares, so that they can use smaller text.
 *
 * This file is part of Hobby Bingo.
 */

// Words of up to 9 letters, such as "Character", fit a 5x5 card's squares on a phone at the usual text size.
const LONG_WORD_LENGTH = 10;

/**
 * Tells whether a goal has a word that would be split across two lines on a phone at the usual text size.
 * @param {string} goal - The goal.
 * @returns {boolean} True when it has a long word. A hyphen ends a word, because the line can wrap there.
 */
export function hasLongWord(goal) {
	return goal.split(/[\s-]+/).some((word) => word.length >= LONG_WORD_LENGTH);
}
