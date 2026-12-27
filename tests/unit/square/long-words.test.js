/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        long-words.test.js
 * Description: Unit tests for finding goals with a word too long for a phone's squares.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { hasLongWord } from '../../../src/square/long-words.js';

describe('hasLongWord', () => {
	test('a goal with a word of 10 letters or more has a long word', () => {
		for (const goal of ['Event or Tournament Game', 'Multiplayer Game', 'Psykers, Sorcerers and the Supernatural', 'Army Centrepiece Model']) {
			assert.equal(hasLongWord(goal), true, goal);
		}
	});

	test('a long goal made of shorter words has no long word', () => {
		for (const goal of ['Un-named Hero or Character', 'Lord of War or Behemoth', 'A Game You\'ve Never Played Before', '']) {
			assert.equal(hasLongWord(goal), false, goal);
		}
	});

	test('a hyphen splits a word, because the line can wrap there', () => {
		assert.equal(hasLongWord('Scratch-built'), false);
	});
});
