/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        year-end-lock.test.js
 * Description: Unit tests for the year-end setting and the rule that locks a card once its year has ended.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_YEAR_END, isCardLocked, normaliseYearEnd, YEAR_END_CHOICES } from '../../../src/settings/year-end-lock.js';

describe('year-end choices', () => {
	test('the choices are to lock the card or keep it editable', () => {
		assert.deepEqual([...YEAR_END_CHOICES], ['lock', 'editable']);
	});

	test('the default is to lock the card', () => {
		assert.equal(DEFAULT_YEAR_END, 'lock');
	});
});

describe('normaliseYearEnd', () => {
	test('normaliseYearEnd keeps every choice', () => {
		YEAR_END_CHOICES.forEach((choice) => assert.equal(normaliseYearEnd(choice), choice));
	});

	test('normaliseYearEnd replaces an unknown value with lock', () => {
		assert.equal(normaliseYearEnd('archive'), 'lock');
	});

	test('normaliseYearEnd replaces a missing value with lock', () => {
		assert.equal(normaliseYearEnd(undefined), 'lock');
	});
});

describe('isCardLocked', () => {
	test('isCardLocked leaves a card open during its own year', () => {
		assert.equal(isCardLocked({ year: 2027 }, 'lock', new Date(2027, 11, 31, 23, 59)), false);
	});

	test('isCardLocked leaves a card for next year open', () => {
		assert.equal(isCardLocked({ year: 2028 }, 'lock', new Date(2027, 11, 20)), false);
	});

	test('isCardLocked locks a card from the first moment of the next year', () => {
		assert.equal(isCardLocked({ year: 2027 }, 'lock', new Date(2028, 0, 1, 0, 0)), true);
	});

	test('isCardLocked locks a card from several years ago', () => {
		assert.equal(isCardLocked({ year: 2027 }, 'lock', new Date(2031, 5, 1)), true);
	});

	test('isCardLocked leaves an ended card open when the setting keeps it editable', () => {
		assert.equal(isCardLocked({ year: 2027 }, 'editable', new Date(2028, 0, 1)), false);
	});

	test('isCardLocked locks an ended card when the setting is unknown, because locking is the default', () => {
		assert.equal(isCardLocked({ year: 2027 }, 'archive', new Date(2028, 0, 1)), true);
	});

	test('isCardLocked leaves a card with no year open, because it has no year to end', () => {
		assert.equal(isCardLocked({}, 'lock', new Date(2028, 0, 1)), false);
	});
});
