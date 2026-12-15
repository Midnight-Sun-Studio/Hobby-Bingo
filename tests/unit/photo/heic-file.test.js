/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        heic-file.test.js
 * Description: Unit tests for telling a HEIC photo from other files by how the file starts.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { isHeicFile } from '../../../src/photo/heic-file.js';

describe('isHeicFile', () => {
	for (const brand of ['heic', 'heix', 'mif1']) {
		test(`isHeicFile recognises a file marked ${brand}, as phones write them`, () => {
			assert.equal(isHeicFile(fileStarting(`\0\0\0\x18ftyp${brand}\0\0\0\0`)), true);
		});
	}

	test('isHeicFile rejects a video, which starts the same way but has another mark', () => {
		assert.equal(isHeicFile(fileStarting('\0\0\0\x18ftypmp42\0\0\0\0')), false);
	});

	test('isHeicFile rejects a file that only holds the mark somewhere else', () => {
		assert.equal(isHeicFile(fileStarting('a story about ftypheic files')), false);
	});

	test('isHeicFile rejects an empty file and one cut off before the mark', () => {
		assert.equal(isHeicFile(fileStarting('')), false);
		assert.equal(isHeicFile(fileStarting('\0\0\0\x18ftyp')), false);
	});
});

/**
 * Makes a file from text.
 * @param {string} text - The file's bytes, as one character each.
 * @returns {ArrayBuffer} The file.
 */
function fileStarting(text) {
	return Uint8Array.from(text, (character) => character.charCodeAt(0)).buffer;
}
