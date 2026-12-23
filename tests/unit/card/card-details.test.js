/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-details.test.js
 * Description: Unit tests for a new card's title, year and name: the years on offer, checking the form and the shown title.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	cardYearChoices,
	defaultCardYear,
	editYearChoices,
	formatCardTitle,
	NAME_MAX_LENGTH,
	readCardDetails,
	TITLE_MAX_LENGTH,
} from '../../../src/card/card-details.js';

const YEARS = [2026, 2027];

describe('cardYearChoices', () => {
	test('cardYearChoices offers this year and next year', () => {
		assert.deepEqual(cardYearChoices(new Date(2026, 5, 15)), [2026, 2027]);
	});

	test('cardYearChoices uses the local year on New Year\'s Eve', () => {
		assert.deepEqual(cardYearChoices(new Date(2026, 11, 31, 23, 59)), [2026, 2027]);
	});
});

describe('defaultCardYear', () => {
	test('defaultCardYear chooses next year in December, when people make next year\'s card', () => {
		assert.equal(defaultCardYear(new Date(2026, 11, 1)), 2027);
	});

	test('defaultCardYear chooses this year in November', () => {
		assert.equal(defaultCardYear(new Date(2026, 10, 30, 23, 59)), 2026);
	});

	test('defaultCardYear chooses this year in January', () => {
		assert.equal(defaultCardYear(new Date(2027, 0, 1)), 2027);
	});

	test('defaultCardYear always chooses one of the years on offer', () => {
		for (let month = 0; month < 12; month += 1) {
			const now = new Date(2026, month, 15);

			assert.ok(cardYearChoices(now).includes(defaultCardYear(now)), `month ${month + 1}`);
		}
	});
});

describe('editYearChoices', () => {
	test('editYearChoices offers this year and next year', () => {
		assert.deepEqual(editYearChoices(2026, new Date(2026, 5, 15)), [2026, 2027]);
	});

	test('editYearChoices also offers the card\'s own year once it has ended, so the card can keep it', () => {
		assert.deepEqual(editYearChoices(2025, new Date(2027, 0, 1)), [2025, 2027, 2028]);
	});

	test('editYearChoices offers the usual years for a card that has none', () => {
		assert.deepEqual(editYearChoices(undefined, new Date(2026, 5, 15)), [2026, 2027]);
	});
});

describe('formatCardTitle', () => {
	test('formatCardTitle adds the year after the title', () => {
		assert.equal(formatCardTitle({ title: 'My Models', year: 2027 }), 'My Models 2027');
	});

	test('formatCardTitle does not repeat a year the title already has', () => {
		assert.equal(formatCardTitle({ title: 'Hobby goals 2027', year: 2027 }), 'Hobby goals 2027');
	});

	test('formatCardTitle still adds the year when the title holds the number inside another word', () => {
		assert.equal(formatCardTitle({ title: 'Squad 20270', year: 2027 }), 'Squad 20270 2027');
	});

	test('formatCardTitle adds the year when the title has a different year', () => {
		assert.equal(formatCardTitle({ title: 'Plans from 2026', year: 2027 }), 'Plans from 2026 2027');
	});
});

describe('readCardDetails', () => {
	test('readCardDetails gives the title, year and name from the form', () => {
		const result = readCardDetails({ name: 'Sam', title: 'My Models', year: '2027' }, YEARS);

		assert.deepEqual(result, { details: { name: 'Sam', title: 'My Models', year: 2027 }, errors: {} });
	});

	test('readCardDetails trims spaces from the title and name', () => {
		const { details } = readCardDetails({ name: '  Sam ', title: '  My Models  ', year: '2027' }, YEARS);

		assert.equal(details.title, 'My Models');
		assert.equal(details.name, 'Sam');
	});

	test('readCardDetails leaves the name out when it is blank', () => {
		const { details } = readCardDetails({ name: '   ', title: 'My Models', year: '2026' }, YEARS);

		assert.equal('name' in details, false);
	});

	test('readCardDetails reports a missing title', () => {
		const result = readCardDetails({ name: '', title: '   ', year: '2027' }, YEARS);

		assert.deepEqual(result, { details: null, errors: { title: 'missing' } });
	});

	test('readCardDetails reports a title that is too long', () => {
		const { errors } = readCardDetails({ name: '', title: 'x'.repeat(TITLE_MAX_LENGTH + 1), year: '2027' }, YEARS);

		assert.equal(errors.title, 'tooLong');
	});

	test('readCardDetails accepts a title of the longest allowed length', () => {
		const { errors } = readCardDetails({ name: '', title: 'x'.repeat(TITLE_MAX_LENGTH), year: '2027' }, YEARS);

		assert.deepEqual(errors, {});
	});

	test('readCardDetails reports a name that is too long', () => {
		const { errors } = readCardDetails({ name: 'x'.repeat(NAME_MAX_LENGTH + 1), title: 'My Models', year: '2027' }, YEARS);

		assert.equal(errors.name, 'tooLong');
	});

	test('readCardDetails reports a year that is not on offer', () => {
		const { errors } = readCardDetails({ name: '', title: 'My Models', year: '1999' }, YEARS);

		assert.equal(errors.year, 'notOffered');
	});

	test('readCardDetails reports a year that is not a number', () => {
		const { errors } = readCardDetails({ name: '', title: 'My Models', year: 'soon' }, YEARS);

		assert.equal(errors.year, 'notOffered');
	});

	test('readCardDetails reports every problem at once', () => {
		const { errors } = readCardDetails({ name: 'x'.repeat(NAME_MAX_LENGTH + 1), title: '', year: '' }, YEARS);

		assert.deepEqual(errors, { name: 'tooLong', title: 'missing', year: 'notOffered' });
	});
});
