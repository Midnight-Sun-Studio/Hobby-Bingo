/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        bingo-message.test.js
 * Description: Unit tests for the message that says which lines have been completed.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { bingoMessage } from '../../../src/bingo/bingo-message.js';

const COLUMN = { kind: 'column', number: 2 };
const DIAGONALS = [{ kind: 'diagonal', number: 1 }, { kind: 'diagonal', number: 2 }];
const ROW = { kind: 'row', number: 3 };

describe('bingoMessage', () => {
	test('bingoMessage names a completed row by its number', () => {
		assert.equal(messageFor([ROW]), 'Bingo! You have completed row 3.');
	});

	test('bingoMessage names a completed column by its number', () => {
		assert.equal(messageFor([COLUMN]), 'Bingo! You have completed column 2.');
	});

	test('bingoMessage names one completed diagonal', () => {
		assert.equal(messageFor([DIAGONALS[1]]), 'Bingo! You have completed a diagonal.');
	});

	test('bingoMessage joins the names of two lines', () => {
		assert.equal(messageFor([ROW, COLUMN]), 'Bingo! You have completed row 3 and column 2.');
	});

	test('bingoMessage names two diagonals together, after the other lines', () => {
		assert.equal(messageFor([ROW, COLUMN, ...DIAGONALS]), 'Bingo! You have completed row 3, column 2 and both diagonals.');
	});

	test('bingoMessage says the card is full in place of naming its lines', () => {
		assert.equal(bingoMessage({ isFullCard: true, lines: [ROW, COLUMN] }), 'Full card! You have completed every square.');
	});
});

/**
 * Gives the message for some lines on a card that is not full.
 * @param {object[]} lines - The completed lines.
 * @returns {string} The message.
 */
function messageFor(lines) {
	return bingoMessage({ isFullCard: false, lines });
}
