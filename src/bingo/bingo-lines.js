/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        bingo-lines.js
 * Description: Finds the rows, columns and diagonals of a card that a change has completed.
 *
 * This file is part of Hobby Bingo.
 */

import { gridSizeOf } from '../card/grid-size.js';

/**
 * A row, column or diagonal of a card.
 * @typedef {object} BingoLine
 * @property {'column'|'diagonal'|'row'} kind - Which way the line runs.
 * @property {number} number - Its place among the lines of its kind, counting from 1: rows from the top, columns from the
 *     left, and the diagonal from the top left before the one from the top right.
 */

/**
 * What a change to a card completed.
 * @typedef {object} Bingo
 * @property {number} gridSize - The number of squares along each side of the card.
 * @property {boolean} isFullCard - True when every square of the card counts, not just the ones in the lines.
 * @property {BingoLine[]} lines - The lines the change completed: rows, then columns, then diagonals. There are none when
 *     it completed no line.
 */

/**
 * Finds the lines a change to a card completed (FR-35). A square counts once it is complete, unless it was completed after
 * the card's year ended (FR-49), so a line with a late square in it is never a bingo.
 * @param {import('../card/card-format.js').Card} savedCard - The card before the change.
 * @param {import('../card/card-format.js').Card} card - The card after the change.
 * @returns {Bingo} What was completed.
 */
export function findNewBingos(savedCard, card) {
	// Both are judged by the new year, so correcting a card's year never sets off a celebration by itself.
	const [before, after] = [savedCard, card].map(({ squares }) => squares.map((square) => isInTime(square, card.year)));
	const gridSize = gridSizeOf(card.squares);
	const lines = listLines(gridSize)
		.filter(({ places }) => places.every((place) => after[place]) && !places.every((place) => before[place]))
		.map(({ kind, number }) => ({ kind, number }));

	return { gridSize, isFullCard: after.every(Boolean), lines };
}

/**
 * Tells whether a square is complete, and was completed before its card's year ended.
 * @param {import('../card/card-format.js').Square} square - The square.
 * @param {number|undefined} year - The card's year. Without one, no square is late.
 * @returns {boolean} True when the square counts towards a bingo.
 */
function isInTime({ completedOn }, year) {
	return Boolean(completedOn) && (!Number.isInteger(year) || Number(completedOn.slice(0, 4)) <= year);
}

/**
 * Lists every line of a card.
 * @param {number} size - The number of squares along each side.
 * @returns {(BingoLine & {places: number[]})[]} The lines, each with its squares' places, counting from 0 in reading order.
 */
export function listLines(size) {
	const steps = Array.from({ length: size }, (_, index) => index);

	return [
		...steps.map((row) => ({ kind: 'row', number: row + 1, places: steps.map((step) => (row * size) + step) })),
		...steps.map((column) => ({ kind: 'column', number: column + 1, places: steps.map((step) => (step * size) + column) })),
		{ kind: 'diagonal', number: 1, places: steps.map((step) => step * (size + 1)) },
		{ kind: 'diagonal', number: 2, places: steps.map((step) => (step + 1) * (size - 1)) },
	];
}
