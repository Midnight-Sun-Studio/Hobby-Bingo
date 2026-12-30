/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        apple-mobile.test.js
 * Description: Unit tests for telling iPhones and iPads from other devices.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { isAppleMobile } from '../../../src/shared/apple-mobile.js';

const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const IPAD_SAFARI_OLD = 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1';
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';

describe('isAppleMobile', () => {
	test('isAppleMobile is true for an iPhone', () => {
		assert.equal(isAppleMobile({ maxTouchPoints: 5, userAgent: IPHONE_SAFARI }), true);
	});

	test('isAppleMobile is true for an iPad that names itself', () => {
		assert.equal(isAppleMobile({ maxTouchPoints: 5, userAgent: IPAD_SAFARI_OLD }), true);
	});

	test('isAppleMobile is true for an iPad that names a Mac but has a touch screen', () => {
		assert.equal(isAppleMobile({ maxTouchPoints: 5, userAgent: MAC_SAFARI }), true);
	});

	test('isAppleMobile is false for a Mac', () => {
		assert.equal(isAppleMobile({ maxTouchPoints: 0, userAgent: MAC_SAFARI }), false);
	});

	test('isAppleMobile is false for a Mac whose browser does not report touches', () => {
		assert.equal(isAppleMobile({ userAgent: MAC_SAFARI }), false);
	});

	test('isAppleMobile is false for an Android phone', () => {
		assert.equal(isAppleMobile({ maxTouchPoints: 5, userAgent: ANDROID_CHROME }), false);
	});
});
