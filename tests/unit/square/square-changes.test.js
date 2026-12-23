/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-changes.test.js
 * Description: Unit tests for the changes that can be made to a card's squares after it is made: goals, dates, undoing and photos.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { withCompletionDate, withGoal, withMovedPhoto, withoutCompletion, withSquarePhoto } from '../../../src/square/square-changes.js';

const CROSSED = { completedOn: '2027-02-01', goal: 'Terrain Piece', id: 'crossed', photoId: null, updatedAt: '2027-02-01T10:00:00.000Z' };
const OTHER_PHOTO = { completedOn: '2027-04-01', goal: 'Kitbashed Model', id: 'other-photo', photoId: 'p2', updatedAt: null };
const PHOTO = { completedOn: '2027-03-01', goal: 'Vehicle or Monster', id: 'photo', photoId: 'p1', updatedAt: null };
const TO_DO = { completedOn: null, goal: 'Any Model', id: 'to-do', photoId: null, updatedAt: null };
const CARD = { formatVersion: 1, id: 'card-1', squares: [CROSSED, PHOTO, TO_DO, OTHER_PHOTO], title: 'My Models', year: 2027 };

// Each change, made to a square that is not the one in storage any more.
const CHANGES = {
	withCompletionDate: (card, square) => withCompletionDate(card, square, '2027-01-01'),
	withGoal: (card, square) => withGoal(card, square, 'New goal'),
	withMovedPhoto: (card, square) => withMovedPhoto(card, square, TO_DO),
	withSquarePhoto: (card, square) => withSquarePhoto(card, square, 'p9'),
	withoutCompletion: (card, square) => withoutCompletion(card, square),
};

describe('withCompletionDate', () => {
	test('withCompletionDate changes the square\'s date and nothing else', () => {
		const changed = withCompletionDate(CARD, PHOTO, '2027-01-15');

		assert.deepEqual(changed, { ...CARD, squares: [CROSSED, { ...PHOTO, completedOn: '2027-01-15' }, TO_DO, OTHER_PHOTO] });
	});
});

describe('withGoal', () => {
	test('withGoal changes the square\'s goal and nothing else', () => {
		const changed = withGoal(CARD, TO_DO, 'Paint a dragon');

		assert.deepEqual(changed, { ...CARD, squares: [CROSSED, PHOTO, { ...TO_DO, goal: 'Paint a dragon' }, OTHER_PHOTO] });
	});
});

describe('withMovedPhoto', () => {
	test('withMovedPhoto takes the photo and its date to a square still to do, and leaves the first square to do', () => {
		const [, from, to] = withMovedPhoto(CARD, PHOTO, TO_DO).squares;

		assert.deepEqual(from, { ...PHOTO, completedOn: null, photoId: null });
		assert.deepEqual(to, { ...TO_DO, completedOn: '2027-03-01', photoId: 'p1' });
	});

	test('withMovedPhoto swaps two photos and their dates, so neither is lost', () => {
		const [, from, , to] = withMovedPhoto(CARD, PHOTO, OTHER_PHOTO).squares;

		assert.deepEqual(from, { ...PHOTO, completedOn: '2027-04-01', photoId: 'p2' });
		assert.deepEqual(to, { ...OTHER_PHOTO, completedOn: '2027-03-01', photoId: 'p1' });
	});

	test('withMovedPhoto swaps a photo with a cross, so the cross keeps its date', () => {
		const [to, from] = withMovedPhoto(CARD, PHOTO, CROSSED).squares;

		assert.deepEqual(from, { ...PHOTO, completedOn: '2027-02-01', photoId: null });
		assert.deepEqual(to, { ...CROSSED, completedOn: '2027-03-01', photoId: 'p1' });
	});

	test('withMovedPhoto refuses when the square moved to was completed in another tab', () => {
		const card = { ...CARD, squares: [CROSSED, PHOTO, { ...TO_DO, completedOn: '2027-05-01' }, OTHER_PHOTO] };

		assert.throws(() => withMovedPhoto(card, PHOTO, TO_DO), { name: 'SquareChangedError' });
	});
});

describe('withSquarePhoto', () => {
	test('withSquarePhoto replaces the photo and keeps the date', () => {
		assert.deepEqual(withSquarePhoto(CARD, PHOTO, 'p9').squares[1], { ...PHOTO, photoId: 'p9' });
	});

	test('withSquarePhoto puts a photo on a crossed-off square and keeps the date', () => {
		assert.deepEqual(withSquarePhoto(CARD, CROSSED, 'p9').squares[0], { ...CROSSED, photoId: 'p9' });
	});
});

describe('withoutCompletion', () => {
	test('withoutCompletion makes a photo square to do again, keeping its goal', () => {
		assert.deepEqual(withoutCompletion(CARD, PHOTO).squares[1], { ...PHOTO, completedOn: null, photoId: null });
	});

	test('withoutCompletion makes a crossed-off square to do again', () => {
		assert.deepEqual(withoutCompletion(CARD, CROSSED).squares[0], { ...CROSSED, completedOn: null });
	});
});

describe('changing a square that is not as it was on screen', () => {
	for (const [name, change] of Object.entries(CHANGES)) {
		test(`${name} leaves the card it was given unchanged`, () => {
			const card = structuredClone(CARD);

			change(card, PHOTO);

			assert.deepEqual(card, CARD);
		});

		test(`${name} refuses when the square was changed in another tab`, () => {
			for (const difference of [{ completedOn: '2027-06-01' }, { goal: 'Another goal' }, { photoId: 'p5' }]) {
				const card = { ...CARD, squares: [CROSSED, { ...PHOTO, ...difference }, TO_DO, OTHER_PHOTO] };

				assert.throws(() => change(card, PHOTO), { name: 'SquareChangedError' });
			}
		});

		test(`${name} refuses when the square is no longer on the card`, () => {
			assert.throws(() => change({ ...CARD, squares: [TO_DO] }, PHOTO), { name: 'SquareChangedError' });
		});
	}

	test('a square with no completion fields, as an older card may have, counts as still to do', () => {
		const square = { goal: 'Any Model', id: 'old' };

		assert.equal(withGoal({ ...CARD, squares: [square] }, { ...square, completedOn: null, photoId: null }, 'New goal').squares[0].goal, 'New goal');
	});
});
