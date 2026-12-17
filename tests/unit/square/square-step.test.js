/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-step.test.js
 * Description: Unit tests for choosing the step a square's dialog opens on.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { openingStep } from '../../../src/square/square-step.js';

const COMPLETED = { completedOn: '2026-06-15' };
const TO_DO = { completedOn: null };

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
