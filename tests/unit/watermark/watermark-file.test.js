/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-file.test.js
 * Description: Unit tests for which image files can be used as a card's watermark.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { isWatermarkType, WATERMARK_TYPES } from '../../../src/watermark/watermark-file.js';

describe('isWatermarkType', () => {
	for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
		test(`isWatermarkType accepts ${type}, which every supported browser can show`, () => {
			assert.equal(isWatermarkType(type), true);
		});
	}

	for (const type of ['', 'image/heic', 'image/svg+xml', 'application/pdf', 'text/plain']) {
		test(`isWatermarkType rejects ${type || 'a file of unknown type'}`, () => {
			assert.equal(isWatermarkType(type), false);
		});
	}

	test('the list of watermark types cannot be changed by mistake', () => {
		assert.ok(Object.isFrozen(WATERMARK_TYPES));
	});
});
