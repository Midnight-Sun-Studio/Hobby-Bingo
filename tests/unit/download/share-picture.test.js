/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        share-picture.test.js
 * Description: Unit tests for offering a card's picture to the share sheet on iPhones and iPads.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { canSharePicture, sharePicture, SHARE_RESULTS } from '../../../src/download/share-picture.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const PICTURE = new File(['picture'], 'My Models 2027.png', { type: 'image/png' });
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

describe('canSharePicture', () => {
	test('canSharePicture is true on an iPhone that can share the picture', () => {
		assert.equal(canSharePicture(PICTURE, { canShare: ({ files }) => files[0] === PICTURE, userAgent: IPHONE }), true);
	});

	test('canSharePicture is false on an iPhone that cannot share the picture', () => {
		assert.equal(canSharePicture(PICTURE, { canShare: () => false, userAgent: IPHONE }), false);
	});

	test('canSharePicture is false on an iPhone with no sharing, such as at an address that is not secure', () => {
		assert.equal(canSharePicture(PICTURE, { userAgent: IPHONE }), false);
	});

	test('canSharePicture is false on an Android phone that can share the picture', () => {
		assert.equal(canSharePicture(PICTURE, { canShare: () => true, userAgent: ANDROID }), false);
	});

	test('canSharePicture is false on a computer that can share the picture', () => {
		assert.equal(canSharePicture(PICTURE, { canShare: () => true, userAgent: WINDOWS }), false);
	});
});

describe('sharePicture', () => {
	test('sharePicture shares the picture alone, because any text with it can hide Save Image', async () => {
		const shared = [];

		await sharePicture(PICTURE, { share: async (data) => shared.push(data) });

		assert.deepEqual(shared, [{ files: [PICTURE] }]);
	});

	test('sharePicture is finished once the user has chosen something', async () => {
		assert.equal(await sharePicture(PICTURE, { share: async () => {} }), SHARE_RESULTS.finished);
	});

	test('sharePicture is finished when the user closes the share sheet', async () => {
		assert.equal(await sharePicture(PICTURE, refusing('AbortError')), SHARE_RESULTS.finished);
	});

	test('sharePicture needs a tap when the last one was too long ago', async () => {
		assert.equal(await sharePicture(PICTURE, refusing('NotAllowedError')), SHARE_RESULTS.needsTap);
	});

	test('sharePicture needs a tap when a share sheet is already open', async () => {
		assert.equal(await sharePicture(PICTURE, refusing('InvalidStateError')), SHARE_RESULTS.needsTap);
	});

	test('sharePicture is unavailable when the share sheet fails in any other way', async () => {
		assert.equal(await sharePicture(PICTURE, refusing('DataError')), SHARE_RESULTS.unavailable);
	});
});

/**
 * Makes a browser whose share sheet does not open, or is closed.
 * @param {string} errorName - The name of the error it gives.
 * @returns {{share: function(): Promise<void>}} The part of the browser's navigator that shares.
 */
function refusing(errorName) {
	return { share: () => Promise.reject(new DOMException('Not shared', errorName)) };
}
