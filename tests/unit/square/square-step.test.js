/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-step.test.js
 * Description: Unit tests for choosing the step a square's dialog opens on and the edits it offers.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { offeredEdits, openingStep } from '../../../src/square/square-step.js';

const COMPLETED = { completedOn: '2026-06-15', photoId: null };
const PHOTO = { completedOn: '2026-06-15', photoId: 'p1' };
const TO_DO = { completedOn: null };

describe('offeredEdits', () => {
	test('offeredEdits offers every edit for a square with a photo', () => {
		assert.deepEqual(offeredEdits(PHOTO, true), ['date', 'move', 'photo', 'undo']);
	});

	test('offeredEdits does not offer to move a photo that a crossed-off square does not have', () => {
		assert.deepEqual(offeredEdits(COMPLETED, true), ['date', 'photo', 'undo']);
	});

	test('offeredEdits only offers to change the goal of a square still to do', () => {
		assert.deepEqual(offeredEdits(TO_DO, true), ['goal']);
	});

	test('offeredEdits offers nothing when the card cannot be edited, because it is locked or Edit Mode is off', () => {
		assert.deepEqual([PHOTO, COMPLETED, TO_DO].map((square) => offeredEdits(square, false)), [[], [], []]);
	});
});

describe('openingStep', () => {
	test('openingStep offers the ways to mark a square still to do', () => {
		assert.equal(openingStep(TO_DO, false), 'choose');
	});

	test('openingStep says a square still to do on a locked card cannot be marked', () => {
		assert.equal(openingStep(TO_DO, true), 'locked');
	});

	test('openingStep shows how a completed square was completed', () => {
		assert.equal(openingStep(COMPLETED, false), 'done');
	});

	test('openingStep still shows a completed square on a locked card, because looking changes nothing', () => {
		assert.equal(openingStep(COMPLETED, true), 'done');
	});
});
