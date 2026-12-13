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

import { createDataFile, DATA_FILE_APP, DATA_FILE_FORMAT_VERSION, DataFileError, readDataFile } from '../../../src/backup/data-file.js';
import { CARD_FORMAT_VERSION } from '../../../src/card/card-format.js';
import { PHOTO_FORMAT_VERSION } from '../../../src/photo/photo-format.js';

const CARD = { formatVersion: CARD_FORMAT_VERSION, id: 'card-1', squares: [{ goal: 'Terrain Piece', id: 's1', photoId: 'p1' }] };
const EXPORTED_AT = new Date('2027-05-06T07:08:09.000Z');
const PHOTO = { data: '/9j/', formatVersion: PHOTO_FORMAT_VERSION, id: 'p1', type: 'image/jpeg' };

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
