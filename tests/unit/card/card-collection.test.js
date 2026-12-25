/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-collection.test.js
 * Description: Unit tests for the user's set of cards: its order, how each card is described, and which one opens.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { cardLabel, cardToOpen, sortCards, withCard } from '../../../src/card/card-collection.js';

const NEWER = { id: 'newer', squares: [{ id: 'b', updatedAt: '2027-02-02T00:00:00.000Z' }], title: 'Newer', year: 2027 };
const OLDER = { id: 'older', squares: [{ id: 'a', updatedAt: '2027-01-01T00:00:00.000Z' }], title: 'Older', year: 2027 };

describe('cardLabel', () => {
	test('cardLabel gives the title with its year when the card has no name', () => {
		assert.equal(cardLabel({ title: 'My Models', year: 2027 }), 'My Models 2027');
	});

	test('cardLabel adds the name when the card has one', () => {
		assert.equal(cardLabel({ name: 'Pile of shame', title: 'My Models', year: 2027 }), 'My Models 2027, Pile of shame');
	});
});

describe('cardToOpen', () => {
	test('cardToOpen gives null when there are no cards', () => {
		assert.equal(cardToOpen([], 'older'), null);
	});

	test('cardToOpen gives the card that was open last, even when another changed later', () => {
		assert.equal(cardToOpen([OLDER, NEWER], 'older'), OLDER);
	});

	test('cardToOpen gives the card changed last when none is remembered, as after an update from version 1', () => {
		assert.equal(cardToOpen([OLDER, NEWER], null), NEWER);
	});

	test('cardToOpen gives the card changed last when the remembered one is gone', () => {
		assert.equal(cardToOpen([OLDER, NEWER], 'deleted'), NEWER);
	});
});

describe('sortCards', () => {
	test('sortCards puts the latest year first', () => {
		assert.deepEqual(sortedIds([{ id: '2026', title: 'A', year: 2026 }, { id: '2027', title: 'B', year: 2027 }]), ['2027', '2026']);
	});

	test('sortCards puts cards for the same year in order of title, ignoring capitals', () => {
		assert.deepEqual(sortedIds([{ id: 'z', title: 'Zebra', year: 2027 }, { id: 'a', title: 'apple', year: 2027 }]), ['a', 'z']);
	});

	test('sortCards puts cards with the same title in order of name, with no name first', () => {
		const cards = [{ id: 'sam', name: 'Sam' }, { id: 'alex', name: 'Alex' }, { id: 'none' }].map((card) => ({ ...card, title: 'Models', year: 2027 }));

		assert.deepEqual(sortedIds(cards), ['none', 'alex', 'sam']);
	});

	test('sortCards keeps cards that look alike in the same order, however they were loaded', () => {
		const cards = ['1', '2'].map((id) => ({ id, title: 'Models', year: 2027 }));

		assert.deepEqual(sortedIds(cards), ['1', '2']);
		assert.deepEqual(sortedIds(cards.toReversed()), ['1', '2']);
	});

	test('sortCards puts a card with no title or year last, instead of failing', () => {
		assert.deepEqual(sortedIds([{ id: 'bare' }, { id: 'full', title: 'Models', year: 2027 }]), ['full', 'bare']);
	});

	test('sortCards leaves the list it was given unchanged', () => {
		const cards = [{ id: '2026', title: 'A', year: 2026 }, { id: '2027', title: 'B', year: 2027 }];

		sortCards(cards);

		assert.deepEqual(cards.map(({ id }) => id), ['2026', '2027']);
	});
});

describe('withCard', () => {
	test('withCard adds a card that is not in the list, leaving the original unchanged', () => {
		const cards = [OLDER];

		assert.deepEqual(withCard(cards, NEWER), [OLDER, NEWER]);
		assert.deepEqual(cards, [OLDER]);
	});

	test('withCard puts a changed card in place of the copy in the list', () => {
		const changed = { ...OLDER, title: 'Changed' };

		assert.deepEqual(withCard([OLDER, NEWER], changed), [NEWER, changed]);
	});
});

/**
 * Sorts some cards and lists their IDs.
 * @param {object[]} cards - The cards.
 * @returns {string[]} The IDs, in the order sortCards gives.
 */
function sortedIds(cards) {
	return sortCards(cards).map(({ id }) => id);
}
