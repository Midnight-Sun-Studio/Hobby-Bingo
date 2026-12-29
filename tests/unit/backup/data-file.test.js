/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        data-file.test.js
 * Description: Unit tests for the Hobby Bingo data file, the one format used for backups, shared cards and later sync.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	cardFileName,
	cardToImport,
	createCardFileText,
	createDataFile,
	DATA_FILE_APP,
	DATA_FILE_FORMAT_VERSION,
	DataFileError,
	readDataFile,
} from '../../../src/backup/data-file.js';
import { NAME_MAX_LENGTH, TITLE_MAX_LENGTH } from '../../../src/card/card-details.js';
import { CARD_FORMAT_VERSION } from '../../../src/card/card-format.js';
import { PHOTO_FORMAT_VERSION } from '../../../src/photo/photo-format.js';

const CARD = makeCard({ id: 'card-1', photoId: 'p1', updatedAt: '2027-05-01T10:00:00.000Z' });
const EXPORTED_AT = new Date('2027-05-06T07:08:09.000Z');
// The first three bytes of every JPEG image, as Base64 text.
const JPEG_START = '/9j/';
const PHOTO = { data: JPEG_START, formatVersion: PHOTO_FORMAT_VERSION, id: 'p1', type: 'image/jpeg' };

describe('data file format version', () => {
	test('the data file format starts at version 1', () => {
		assert.equal(DATA_FILE_FORMAT_VERSION, 1);
	});
});

describe('createDataFile', () => {
	test('createDataFile names the app, so other files can be told apart', () => {
		assert.equal(createDataFile({ cards: [], exportedAt: EXPORTED_AT, photos: [] }).app, DATA_FILE_APP);
	});

	test('createDataFile records the data file format version', () => {
		assert.equal(createDataFile({ cards: [], exportedAt: EXPORTED_AT, photos: [] }).formatVersion, DATA_FILE_FORMAT_VERSION);
	});

	test('createDataFile records when the file was made', () => {
		assert.equal(createDataFile({ cards: [], exportedAt: EXPORTED_AT, photos: [] }).exportedAt, EXPORTED_AT.toISOString());
	});

	test('createDataFile holds the cards and photos', () => {
		const file = createDataFile({ cards: [CARD], exportedAt: EXPORTED_AT, photos: [PHOTO] });

		assert.deepEqual(file.cards, [CARD]);
		assert.deepEqual(file.photos, [PHOTO]);
	});
});

describe('readDataFile', () => {
	test('readDataFile reads back the cards and photos of a file createDataFile made', () => {
		const text = JSON.stringify(createDataFile({ cards: [CARD], exportedAt: EXPORTED_AT, photos: [PHOTO] }));

		assert.deepEqual(readDataFile(text), { cards: [CARD], photos: [PHOTO] });
	});

	test('readDataFile rejects text that is not JSON as not a Hobby Bingo file', () => {
		assertRejected('{not json', 'not-hobby-bingo');
	});

	test('readDataFile rejects JSON from another app as not a Hobby Bingo file', () => {
		assertRejected(JSON.stringify({ app: 'other-app', formatVersion: 1 }), 'not-hobby-bingo');
	});

	test('readDataFile rejects JSON null as not a Hobby Bingo file', () => {
		assertRejected('null', 'not-hobby-bingo');
	});

	test('readDataFile rejects a file from a newer version of the app', () => {
		assertRejected(fileText({ formatVersion: DATA_FILE_FORMAT_VERSION + 1 }), 'newer-version');
	});

	test('readDataFile rejects a file whose format version is not a whole number as damaged', () => {
		assertRejected(fileText({ formatVersion: 'one' }), 'damaged');
	});

	test('readDataFile rejects a file whose cards are not a list as damaged', () => {
		assertRejected(fileText({ cards: 'cards' }), 'damaged');
	});

	test('readDataFile rejects a file whose photos are not a list as damaged', () => {
		assertRejected(fileText({ photos: null }), 'damaged');
	});

	test('readDataFile rejects a file holding a card that is not valid as damaged', () => {
		assertRejected(fileText({ cards: [{ ...CARD, id: '' }] }), 'damaged');
	});

	test('readDataFile rejects a file holding a card from a newer version of the app', () => {
		assertRejected(fileText({ cards: [{ ...CARD, formatVersion: CARD_FORMAT_VERSION + 1 }] }), 'newer-version');
	});

	test('readDataFile rejects a file holding a photo without image data as damaged', () => {
		assertRejected(fileText({ photos: [{ ...PHOTO, data: null }] }), 'damaged');
	});

	test('readDataFile rejects a file holding a photo without an image type as damaged', () => {
		assertRejected(fileText({ photos: [{ ...PHOTO, type: '' }] }), 'damaged');
	});

	test('readDataFile rejects a file holding a photo without an ID as damaged', () => {
		assertRejected(fileText({ photos: [{ ...PHOTO, id: '' }] }), 'damaged');
	});

	test('readDataFile rejects a file holding a photo from a newer version of the app', () => {
		assertRejected(fileText({ photos: [{ ...PHOTO, formatVersion: PHOTO_FORMAT_VERSION + 1 }] }), 'newer-version');
	});

	test('readDataFile rejects a file holding something that is not a photo as damaged', () => {
		assertRejected(fileText({ photos: ['photo'] }), 'damaged');
	});

	test('readDataFile rejects a file holding a photo that is not a JPEG, PNG or WebP image as damaged', () => {
		assertRejected(fileText({ photos: [{ ...PHOTO, type: 'image/svg+xml' }] }), 'damaged');
	});

	test('readDataFile accepts a PNG or WebP photo', () => {
		const photos = [{ ...PHOTO, type: 'image/png' }, { ...PHOTO, id: 'p2', type: 'image/webp' }];

		assert.deepEqual(readDataFile(fileText({ photos })).photos, photos);
	});

	test('readDataFile reads a file holding a 7 by 7 or 9 by 9 card', () => {
		for (const squareCount of [49, 81]) {
			const card = makeCard({ id: 'card-1', squareCount, updatedAt: null });

			assert.deepEqual(readDataFile(fileText({ cards: [card] })).cards, [card]);
		}
	});

	test('readDataFile rejects a file missing a photo one of its cards uses as damaged', () => {
		assertRejected(fileText({ photos: [] }), 'damaged');
	});

	test('readDataFile rejects a file missing a card\'s watermark image as damaged', () => {
		assertRejected(fileText({ cards: [{ ...CARD, watermarkPhotoId: 'p2' }] }), 'damaged');
	});

	test('readDataFile accepts a card with its watermark image', () => {
		const photos = [PHOTO, { ...PHOTO, id: 'p2' }];

		assert.equal(readDataFile(fileText({ cards: [{ ...CARD, watermarkPhotoId: 'p2' }], photos })).cards[0].watermarkPhotoId, 'p2');
	});

	test('readDataFile accepts a file with no cards, so the app can say there is nothing to import', () => {
		assert.deepEqual(readDataFile(fileText({ cards: [], photos: [] })), { cards: [], photos: [] });
	});

	test('readDataFile accepts a card with no name', () => {
		assert.deepEqual(readDataFile(fileText({ cards: [{ ...CARD, name: undefined }] })).cards[0].title, CARD.title);
	});

	test('readDataFile keeps the size and transparency chosen for a card\'s watermark', () => {
		const [card] = readDataFile(fileText({ cards: [{ ...CARD, watermarkSize: 50, watermarkTransparency: 90 }] })).cards;

		assert.equal(card.watermarkSize, 50);
		assert.equal(card.watermarkTransparency, 90);
	});

	for (const [problem, card] of [
		['no title', { ...CARD, title: undefined }],
		['a title that is not text', { ...CARD, title: 2027 }],
		['a title that is too long', { ...CARD, title: 'T'.repeat(TITLE_MAX_LENGTH + 1) }],
		['a year that is not a whole number', { ...CARD, year: '2027' }],
		['a name that is not text', { ...CARD, name: ['Nick'] }],
		['a name that is too long', { ...CARD, name: 'N'.repeat(NAME_MAX_LENGTH + 1) }],
		['too few squares for a 5 by 5 card', { ...CARD, squares: CARD.squares.slice(1) }],
		['too many squares for a 5 by 5 card and too few for a 7 by 7 one', makeCard({ id: 'card-1', squareCount: 36, updatedAt: null })],
		['a square whose goal is not text', withSquare({ goal: null })],
		['a square whose photo ID is not text', withSquare({ photoId: 7 })],
		['a watermark ID that is not text', { ...CARD, watermarkPhotoId: 7 }],
		['a watermark size that is out of range', { ...CARD, watermarkSize: 500 }],
		['a watermark transparency that is not a number', { ...CARD, watermarkTransparency: '75' }],
	]) {
		test(`readDataFile rejects a file holding a card with ${problem} as damaged`, () => {
			assertRejected(fileText({ cards: [card] }), 'damaged');
		});
	}
});

describe('cardFileName', () => {
	test('cardFileName names the file after the card\'s title and year', () => {
		assert.equal(cardFileName(CARD), 'My Models 2027.json');
	});

	test('cardFileName leaves out characters a device may refuse', () => {
		assert.equal(cardFileName({ ...CARD, title: 'Paint/Build' }), 'PaintBuild 2027.json');
	});
});

describe('cardToImport', () => {
	test('cardToImport gives the card from a file holding one card', () => {
		assert.deepEqual(cardToImport({ cards: [CARD], photos: [PHOTO] }).card, CARD);
	});

	test('cardToImport turns the card\'s photos back into images of the same type', async () => {
		const [photo] = cardToImport({ cards: [CARD], photos: [PHOTO] }).photos;

		assert.equal(photo.blob.type, 'image/jpeg');
		assert.deepEqual(new Uint8Array(await photo.blob.arrayBuffer()), new Uint8Array([0xff, 0xd8, 0xff]));
	});

	test('cardToImport keeps each photo\'s ID and format version', () => {
		const [photo] = cardToImport({ cards: [CARD], photos: [PHOTO] }).photos;

		assert.equal(photo.id, 'p1');
		assert.equal(photo.formatVersion, PHOTO_FORMAT_VERSION);
	});

	test('cardToImport gives the most recently used card when a file holds more than one', () => {
		const olderCard = makeCard({ id: 'card-0', updatedAt: '2027-01-01T10:00:00.000Z' });

		assert.equal(cardToImport({ cards: [olderCard, CARD], photos: [PHOTO] }).card.id, 'card-1');
	});

	test('cardToImport leaves out the photos of the cards it does not give', () => {
		const newerCard = makeCard({ id: 'card-2', updatedAt: '2027-06-01T10:00:00.000Z' });

		assert.deepEqual(cardToImport({ cards: [CARD, newerCard], photos: [PHOTO] }).photos, []);
	});

	test('cardToImport throws a DataFileError when the file holds no card', () => {
		assert.throws(() => cardToImport({ cards: [], photos: [] }), (error) => error instanceof DataFileError && error.reason === 'no-card');
	});

	test('cardToImport throws a DataFileError when a photo\'s image is not Base64', () => {
		assert.throws(() => cardToImport({ cards: [CARD], photos: [{ ...PHOTO, data: '*not base64*' }] }),
			(error) => error instanceof DataFileError && error.reason === 'damaged');
	});
});

describe('createCardFileText', () => {
	test('createCardFileText writes a file that readDataFile reads back as the card and its photos', async () => {
		const photo = { blob: new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }), formatVersion: PHOTO_FORMAT_VERSION, id: 'p1' };
		const text = await createCardFileText({ card: CARD, exportedAt: EXPORTED_AT, photos: [photo] });

		assert.deepEqual(readDataFile(text), { cards: [CARD], photos: [PHOTO] });
	});

	test('createCardFileText records when the file was made', async () => {
		const photo = { blob: new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }), formatVersion: PHOTO_FORMAT_VERSION, id: 'p1' };
		const text = await createCardFileText({ card: CARD, exportedAt: EXPORTED_AT, photos: [photo] });

		assert.equal(JSON.parse(text).exportedAt, EXPORTED_AT.toISOString());
	});

	test('createCardFileText leaves out photos the card does not use', async () => {
		const card = makeCard({ id: 'card-1', photoId: null, updatedAt: null });
		const photo = { blob: new Blob(['x'], { type: 'image/jpeg' }), formatVersion: PHOTO_FORMAT_VERSION, id: 'p9' };

		assert.deepEqual(JSON.parse(await createCardFileText({ card, exportedAt: EXPORTED_AT, photos: [photo] })).photos, []);
	});

	test('createCardFileText throws a TypeError when a photo the card uses is missing, so no file is made without it', async () => {
		await assert.rejects(createCardFileText({ card: CARD, exportedAt: EXPORTED_AT, photos: [] }), TypeError);
	});
});

/**
 * Checks that readDataFile throws a DataFileError with the expected reason.
 * @param {string} text - The file text to read.
 * @param {string} reason - The reason the error should give.
 */
function assertRejected(text, reason) {
	assert.throws(() => readDataFile(text), (error) => error instanceof DataFileError && error.reason === reason);
}

/**
 * Writes a valid data file as text, with any fields replaced.
 * @param {object} fields - Fields to set on the file.
 * @returns {string} The file's JSON text.
 */
function fileText(fields) {
	return JSON.stringify({ ...createDataFile({ cards: [CARD], exportedAt: EXPORTED_AT, photos: [PHOTO] }), ...fields });
}

/**
 * Makes a card, 5 by 5 unless asked for another size, whose first square has a photo.
 * @param {object} details - The card's details.
 * @param {string} details.id - The card's ID.
 * @param {string|null} [details.photoId] - The first square's photo ID, or null for none.
 * @param {number} [details.squareCount] - How many squares it has.
 * @param {string|null} details.updatedAt - When the first square last changed, or null.
 * @returns {object} The card.
 */
function makeCard({ id, photoId = null, squareCount = 25, updatedAt }) {
	const squares = Array.from({ length: squareCount }, (_, index) => ({
		completedOn: index === 0 && photoId ? '2027-05-01' : null,
		goal: `Goal ${index}`,
		id: `${id}-s${index}`,
		photoId: index === 0 ? photoId : null,
		updatedAt: index === 0 ? updatedAt : null,
	}));

	return { formatVersion: CARD_FORMAT_VERSION, id, name: 'Nick', squares, title: 'My Models', watermarkPhotoId: null, year: 2027 };
}

/**
 * Makes a copy of CARD with its first square changed.
 * @param {object} fields - Fields to set on the first square.
 * @returns {object} The card.
 */
function withSquare(fields) {
	return { ...CARD, squares: CARD.squares.map((square, index) => (index === 0 ? { ...square, ...fields } : square)) };
}
