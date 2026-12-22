/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        home-screen.test.js
 * Description: Unit tests for deciding when to suggest adding the app to an iPhone or iPad Home Screen.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { shouldOfferHomeScreen } from '../../../src/install/home-screen.js';

const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const IPAD_SAFARI_OLD = 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1';
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const IPOD_SAFARI = 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1';
// iPads ask for desktop sites by default, so their Safari names a Mac. Only the touch screen tells them apart.
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const WINDOWS_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

describe('shouldOfferHomeScreen', () => {
	test('shouldOfferHomeScreen offers it on an iPhone', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: IPHONE_SAFARI })), true);
	});

	test('shouldOfferHomeScreen offers it in another browser on an iPhone', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: IPHONE_CHROME })), true);
	});

	test('shouldOfferHomeScreen offers it on an iPod touch', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: IPOD_SAFARI })), true);
	});

	test('shouldOfferHomeScreen offers it on an iPad that names itself', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: IPAD_SAFARI_OLD })), true);
	});

	test('shouldOfferHomeScreen offers it on an iPad that names a Mac but has a touch screen', () => {
		assert.equal(shouldOfferHomeScreen(browser({ maxTouchPoints: 5, userAgent: MAC_SAFARI })), true);
	});

	test('shouldOfferHomeScreen does not offer it on a Mac', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: MAC_SAFARI })), false);
	});

	test('shouldOfferHomeScreen does not offer it on Android', () => {
		assert.equal(shouldOfferHomeScreen(browser({ maxTouchPoints: 5, userAgent: ANDROID_CHROME })), false);
	});

	test('shouldOfferHomeScreen does not offer it on Windows', () => {
		assert.equal(shouldOfferHomeScreen(browser({ userAgent: WINDOWS_EDGE })), false);
	});

	test('shouldOfferHomeScreen does not offer it when the app is already open from the Home Screen', () => {
		assert.equal(shouldOfferHomeScreen(browser({ isStandalone: true, userAgent: IPHONE_SAFARI })), false);
	});

	test('shouldOfferHomeScreen does not offer it once the user has hidden it', () => {
		assert.equal(shouldOfferHomeScreen(browser({ isHidden: true, userAgent: IPHONE_SAFARI })), false);
	});
});

/**
 * Describes a browser, with a desktop's defaults for anything not given.
 * @param {object} details - The details that differ from a desktop that has not hidden the suggestion.
 * @returns {import('../../../src/install/home-screen.js').BrowserDetails} The browser.
 */
function browser(details) {
	return { isHidden: false, isStandalone: false, maxTouchPoints: 0, ...details };
}
