/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-format.test.js
 * Description: Unit tests for the versioned card record: creating cards, checking them and stamping changed squares.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CARD_FORMAT_VERSION, createCard, isValidCard, latestCard, listPhotoIds, stampChangedDetails, stampChangedSquares, withCompletedSquare, withDetails, withoutMarks, withWatermark, withWatermarkLook } from '../../../src/card/card-format.js';

const EARLIER = '2027-01-02T10:00:00.000Z';
const NOW = new Date('2027-03-04T05:06:07.000Z');

describe('card format version', () => {
	test('the card format starts at version 1', () => {
		assert.equal(CARD_FORMAT_VERSION, 1);
	});
});

describe('createCard', () => {
	test('createCard gives the card the current format version', () => {
		assert.equal(createCard({ goals: ['Terrain Piece'] }, createCountingId()).formatVersion, CARD_FORMAT_VERSION);
	});

	test('createCard gives the card its own ID', () => {
		assert.equal(createCard({ goals: [] }, createCountingId()).id, 'id-1');
	});

	test('createCard makes one square per goal, in order', () => {
		const card = createCard({ goals: ['Terrain Piece', 'Any Model'] }, createCountingId());

		assert.deepEqual(card.squares.map((square) => square.goal), ['Terrain Piece', 'Any Model']);
	});

	test('createCard gives every square its own ID', () => {
		const card = createCard({ goals: ['Terrain Piece', 'Terrain Piece'] }, createCountingId());

		assert.deepEqual(card.squares.map((square) => square.id), ['id-2', 'id-3']);
	});

	test('createCard starts every square with no photo and no change time', () => {
		const [square] = createCard({ goals: ['Terrain Piece'] }, createCountingId()).squares;

		assert.equal(square.photoId, null);
		assert.equal(square.updatedAt, null);
	});

	test('createCard starts every square incomplete', () => {
		const [square] = createCard({ goals: ['Terrain Piece'] }, createCountingId()).squares;

		assert.equal(square.completedOn, null);
	});

	test('createCard keeps the other details, such as the title and year', () => {
		const card = createCard({ goals: [], name: 'Sam', title: 'My Models 2027', year: 2027 }, createCountingId());

		assert.equal(card.name, 'Sam');
		assert.equal(card.title, 'My Models 2027');
		assert.equal(card.year, 2027);
	});

	test('createCard does not store the goal list as a field of its own', () => {
		assert.equal('goals' in createCard({ goals: ['Terrain Piece'] }, createCountingId()), false);
	});

	test('createCard uses random UUIDs when no ID maker is given', () => {
		const card = createCard({ goals: ['Terrain Piece'] });

		assert.match(card.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		assert.notEqual(card.squares[0].id, card.id);
	});
});

describe('isValidCard', () => {
	test('isValidCard accepts a newly created card', () => {
		assert.equal(isValidCard(createCard({ goals: ['Terrain Piece'] }, createCountingId())), true);
	});

	for (const value of [null, undefined, 'card', 7, []]) {
		test(`isValidCard rejects ${JSON.stringify(value) ?? 'undefined'}, which is not an object`, () => {
			assert.equal(isValidCard(value), false);
		});
	}

	test('isValidCard rejects a card without a format version', () => {
		assert.equal(isValidCard(validCard({ formatVersion: undefined })), false);
	});

	test('isValidCard rejects a card from a newer version of the app, which this version cannot read safely', () => {
		assert.equal(isValidCard(validCard({ formatVersion: CARD_FORMAT_VERSION + 1 })), false);
	});

	test('isValidCard rejects a format version that is not a whole number', () => {
		assert.equal(isValidCard(validCard({ formatVersion: 0.5 })), false);
	});

	test('isValidCard rejects a card without an ID', () => {
		assert.equal(isValidCard(validCard({ id: '' })), false);
	});

	test('isValidCard rejects a card whose squares are not a list', () => {
		assert.equal(isValidCard(validCard({ squares: {} })), false);
	});

	test('isValidCard rejects a square that is not an object', () => {
		assert.equal(isValidCard(validCard({ squares: [null] })), false);
	});

	test('isValidCard rejects a square without an ID', () => {
		assert.equal(isValidCard(validCard({ squares: [{ goal: 'Terrain Piece' }] })), false);
	});

	test('isValidCard rejects two squares with the same ID', () => {
		const square = { goal: 'Terrain Piece', id: 'square-1' };

		assert.equal(isValidCard(validCard({ squares: [square, { ...square }] })), false);
	});
});

describe('isValidCard completion dates', () => {
	for (const completedOn of ['2027-03-04', null, undefined]) {
		test(`isValidCard accepts a square completed on ${completedOn}`, () => {
			assert.equal(isValidCard(cardWithSquare({ completedOn })), true);
		});
	}

	for (const completedOn of ['yesterday', '2027-02-30', '', 20270304]) {
		test(`isValidCard rejects a square completed on ${JSON.stringify(completedOn)}`, () => {
			assert.equal(isValidCard(cardWithSquare({ completedOn })), false);
		});
	}
});

describe('latestCard', () => {
	test('latestCard gives null when there are no cards', () => {
		assert.equal(latestCard([]), null);
	});

	test('latestCard picks the card with the most recently changed square', () => {
		const older = cardWithSquare({ updatedAt: EARLIER });
		const newer = cardWithSquare({ updatedAt: NOW.toISOString() });

		assert.equal(latestCard([older, newer]), newer);
		assert.equal(latestCard([newer, older]), newer);
	});

	test('latestCard still gives a card whose squares have no change times', () => {
		const card = cardWithSquare({ updatedAt: null });

		assert.equal(latestCard([card]), card);
	});
});

describe('withCompletedSquare', () => {
	test('withCompletedSquare crosses off a square on the day given', () => {
		const card = createCard({ goals: ['Terrain Piece', 'Any Model'] }, createCountingId());
		const [first, second] = withCompletedSquare(card, 'id-3', { completedOn: '2027-03-04' }).squares;

		assert.deepEqual(first, card.squares[0]);
		assert.equal(second.completedOn, '2027-03-04');
		assert.equal(second.photoId, null);
	});

	test('withCompletedSquare puts a photo on the square', () => {
		const card = createCard({ goals: ['Terrain Piece'] }, createCountingId());
		const [square] = withCompletedSquare(card, 'id-2', { completedOn: '2027-03-04', photoId: 'photo-1' }).squares;

		assert.equal(square.photoId, 'photo-1');
	});

	test('withCompletedSquare leaves a square that is already complete as it was', () => {
		const card = cardWithSquare({ completedOn: '2027-01-01', photoId: 'photo-1' });

		assert.deepEqual(withCompletedSquare(card, card.squares[0].id, { completedOn: '2027-03-04' }), card);
	});

	test('withCompletedSquare leaves the card it was given unchanged', () => {
		const card = createCard({ goals: ['Terrain Piece'] }, createCountingId());
		const before = structuredClone(card);

		withCompletedSquare(card, 'id-2', { completedOn: '2027-03-04' });

		assert.deepEqual(card, before);
	});
});

describe('listPhotoIds', () => {
	test('listPhotoIds lists the photo on each square', () => {
		const card = validCard({ squares: [{ id: 's1', photoId: 'p1' }, { id: 's2', photoId: null }, { id: 's3', photoId: 'p2' }] });

		assert.deepEqual(listPhotoIds(card), ['p1', 'p2']);
	});

	test('listPhotoIds includes the watermark image', () => {
		assert.deepEqual(listPhotoIds(validCard({ watermarkPhotoId: 'w1' })), ['w1']);
	});

	test('listPhotoIds lists a photo used twice only once', () => {
		const card = validCard({ squares: [{ id: 's1', photoId: 'p1' }], watermarkPhotoId: 'p1' });

		assert.deepEqual(listPhotoIds(card), ['p1']);
	});

	test('listPhotoIds gives an empty list when there is no card', () => {
		assert.deepEqual(listPhotoIds(null), []);
	});
});

describe('stampChangedDetails', () => {
	const saved = validCard({ detailsUpdatedAt: EARLIER, name: 'Pile of shame', title: 'My Models', watermarkPhotoId: 'w1', watermarkSize: 80, watermarkTransparency: 75, year: 2027 });

	test('stampChangedDetails stamps a card that has not been saved before', () => {
		assert.equal(stampChangedDetails(validCard({ title: 'My Models' }), null, NOW).detailsUpdatedAt, NOW.toISOString());
	});

	for (const [field, value] of Object.entries({ name: 'Tanks', title: 'Tanks', watermarkPhotoId: 'w2', watermarkSize: 50, watermarkTransparency: 90, year: 2028 })) {
		test(`stampChangedDetails stamps a card whose ${field} changed`, () => {
			assert.equal(stampChangedDetails({ ...saved, [field]: value }, saved, NOW).detailsUpdatedAt, NOW.toISOString());
		});
	}

	test('stampChangedDetails stamps a card whose name was taken off', () => {
		const { name, ...unnamed } = saved;

		assert.equal(name, 'Pile of shame');
		assert.equal(stampChangedDetails(unnamed, saved, NOW).detailsUpdatedAt, NOW.toISOString());
	});

	test('stampChangedDetails keeps the time when only a square changed', () => {
		const card = { ...saved, squares: [{ goal: 'Terrain Piece', id: 's1' }] };

		assert.equal(stampChangedDetails(card, saved, NOW).detailsUpdatedAt, EARLIER);
	});

	test('stampChangedDetails gives no time to an older card whose details have not changed', () => {
		const older = validCard({ title: 'My Models', year: 2027 });

		assert.deepEqual(stampChangedDetails({ ...older, watermarkPhotoId: null }, older, NOW), { ...older, watermarkPhotoId: null });
	});

	test('stampChangedDetails leaves the card it was given unchanged', () => {
		const card = { ...saved, title: 'Tanks' };

		stampChangedDetails(card, saved, NOW);

		assert.equal(card.detailsUpdatedAt, EARLIER);
	});
});

describe('stampChangedSquares', () => {
	test('stampChangedSquares stamps every square of a card that has not been saved before', () => {
		const card = validCard({ squares: [{ id: 's1', updatedAt: null }, { id: 's2', updatedAt: null }] });

		const stamped = stampChangedSquares(card, null, NOW);

		assert.deepEqual(stamped.squares.map((square) => square.updatedAt), [NOW.toISOString(), NOW.toISOString()]);
	});

	test('stampChangedSquares keeps the time on a square that has not changed', () => {
		const previous = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', photoId: null, updatedAt: EARLIER }] });

		const stamped = stampChangedSquares(structuredClone(previous), previous, NOW);

		assert.equal(stamped.squares[0].updatedAt, EARLIER);
	});

	test('stampChangedSquares stamps a square whose details changed', () => {
		const previous = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', photoId: null, updatedAt: EARLIER }] });
		const card = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', photoId: 'p1', updatedAt: EARLIER }] });

		assert.equal(stampChangedSquares(card, previous, NOW).squares[0].updatedAt, NOW.toISOString());
	});

	test('stampChangedSquares treats the same details in a different order as unchanged', () => {
		const previous = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', photoId: null, updatedAt: EARLIER }] });
		const card = validCard({ squares: [{ updatedAt: EARLIER, photoId: null, id: 's1', goal: 'Terrain Piece' }] });

		assert.equal(stampChangedSquares(card, previous, NOW).squares[0].updatedAt, EARLIER);
	});

	test('stampChangedSquares stamps a square the saved card did not have', () => {
		const previous = validCard({ squares: [] });
		const card = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', updatedAt: null }] });

		assert.equal(stampChangedSquares(card, previous, NOW).squares[0].updatedAt, NOW.toISOString());
	});

	test('stampChangedSquares leaves the card it was given unchanged', () => {
		const card = validCard({ squares: [{ id: 's1', updatedAt: null }] });

		stampChangedSquares(card, null, NOW);

		assert.equal(card.squares[0].updatedAt, null);
	});
});

describe('withoutMarks', () => {
	test('withoutMarks gives a card with no square complete, crossed off or with a photo', () => {
		const card = validCard({ squares: [
			{ completedOn: '2027-03-10', goal: 'Terrain Piece', id: 's1', photoId: 'p1' },
			{ completedOn: '2027-03-11', goal: 'Any Model', id: 's2', photoId: null },
		] });

		assert.deepEqual(withoutMarks(card).squares, [
			{ completedOn: null, goal: 'Terrain Piece', id: 's1', photoId: null },
			{ completedOn: null, goal: 'Any Model', id: 's2', photoId: null },
		]);
	});

	test('withoutMarks keeps the watermark and other details, which are part of the original card', () => {
		const card = validCard({ name: 'Pile of shame', watermarkPhotoId: 'w1' });

		assert.deepEqual(withoutMarks(card), card);
	});

	test('withoutMarks leaves the card it was given unchanged', () => {
		const card = validCard({ squares: [{ completedOn: '2027-03-10', id: 's1', photoId: 'p1' }] });

		withoutMarks(card);

		assert.equal(card.squares[0].completedOn, '2027-03-10');
	});
});

describe('withDetails', () => {
	test('withDetails changes the title, year and name, and leaves the rest of the card as it was', () => {
		const card = validCard({ name: 'Old name', squares: [{ goal: 'Terrain Piece', id: 's1' }], title: 'Old title', watermarkPhotoId: 'w1', year: 2026 });

		assert.deepEqual(withDetails(card, { name: 'New name', title: 'New title', year: 2027 }), { ...card, name: 'New name', title: 'New title', year: 2027 });
	});

	test('withDetails takes the name off a card when none is given', () => {
		assert.equal('name' in withDetails(validCard({ name: 'Old name' }), { title: 'New title', year: 2027 }), false);
	});

	test('withDetails leaves the card it was given unchanged', () => {
		const card = validCard({ title: 'Old title' });

		withDetails(card, { title: 'New title', year: 2027 });

		assert.equal(card.title, 'Old title');
	});
});

describe('withWatermark', () => {
	test('withWatermark puts the watermark image on the card', () => {
		assert.equal(withWatermark(validCard(), 'w1').watermarkPhotoId, 'w1');
	});

	test('withWatermark replaces the watermark the card had', () => {
		assert.equal(withWatermark(validCard({ watermarkPhotoId: 'w1' }), 'w2').watermarkPhotoId, 'w2');
	});

	test('withWatermark with null takes the watermark off the card', () => {
		assert.equal(withWatermark(validCard({ watermarkPhotoId: 'w1' }), null).watermarkPhotoId, null);
	});

	test('withWatermark keeps the size and transparency when the image is replaced', () => {
		const card = validCard({ watermarkPhotoId: 'w1', watermarkSize: 50, watermarkTransparency: 90 });

		assert.deepEqual(withWatermark(card, 'w2'), { ...card, watermarkPhotoId: 'w2' });
	});

	test('withWatermark with null also takes off the size and transparency, so the next watermark starts with the standard look', () => {
		const card = validCard({ watermarkPhotoId: 'w1', watermarkSize: 50, watermarkTransparency: 90 });

		assert.deepEqual(withWatermark(card, null), validCard({ watermarkPhotoId: null }));
	});

	test('withWatermark leaves the squares and other details as they were', () => {
		const card = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1', photoId: 'p1', updatedAt: EARLIER }], title: 'My Models' });

		assert.deepEqual(withWatermark(card, 'w1'), { ...card, watermarkPhotoId: 'w1' });
	});

	test('withWatermark leaves the card it was given unchanged', () => {
		const card = validCard({ watermarkPhotoId: 'w1' });

		withWatermark(card, null);

		assert.equal(card.watermarkPhotoId, 'w1');
	});
});

describe('withWatermarkLook', () => {
	test('withWatermarkLook changes the size and transparency, and leaves the rest of the card as it was', () => {
		const card = validCard({ squares: [{ goal: 'Terrain Piece', id: 's1' }], title: 'My Models', watermarkPhotoId: 'w1' });

		assert.deepEqual(withWatermarkLook(card, { size: 50, transparency: 90 }), { ...card, watermarkSize: 50, watermarkTransparency: 90 });
	});

	test('withWatermarkLook gives no look to a card with no watermark, so the next one starts with the standard look', () => {
		const card = validCard({ watermarkPhotoId: null });

		assert.deepEqual(withWatermarkLook(card, { size: 50, transparency: 90 }), card);
	});

	test('withWatermarkLook leaves the card it was given unchanged', () => {
		const card = validCard({ watermarkPhotoId: 'w1', watermarkSize: 60 });

		withWatermarkLook(card, { size: 50, transparency: 90 });

		assert.equal(card.watermarkSize, 60);
	});
});

/**
 * Makes a card with one square holding the given fields.
 * @param {object} fields - The square's fields to set.
 * @returns {object} The card.
 */
function cardWithSquare(fields) {
	const card = createCard({ goals: ['Terrain Piece'] }, createCountingId());

	return { ...card, squares: [{ ...card.squares[0], ...fields }] };
}

/**
 * Builds an ID maker that gives id-1, id-2 and so on, so tests know which ID each item gets.
 * @returns {function(): string} The ID maker.
 */
function createCountingId() {
	let count = 0;

	return () => {
		count += 1;
		return `id-${count}`;
	};
}

/**
 * Builds a valid card, with any fields replaced.
 * @param {object} [fields] - Fields to set on the card.
 * @returns {object} The card.
 */
function validCard(fields = {}) {
	return { formatVersion: CARD_FORMAT_VERSION, id: 'card-1', squares: [], ...fields };
}
