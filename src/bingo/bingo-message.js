/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        bingo-message.js
 * Description: Words the message that says which lines have been completed.
 *
 * This file is part of Hobby Bingo.
 */

import { BINGO_TEXT } from '../strings/en.js';

/**
 * Says what has been completed.
 * @param {import('./bingo-lines.js').Bingo} bingo - The completed lines. There must be at least one.
 * @returns {string} The message to show.
 */
export function bingoMessage({ isFullCard, lines }) {
	if (isFullCard) {
		return BINGO_TEXT.fullCard;
	}

	const diagonals = lines.filter(({ kind }) => kind === 'diagonal');
	const names = lines.filter(({ kind }) => kind !== 'diagonal').map(({ kind, number }) => BINGO_TEXT[kind](number));

	return BINGO_TEXT.lines(diagonals.length > 0 ? [...names, BINGO_TEXT.diagonals(diagonals.length)] : names);
}
