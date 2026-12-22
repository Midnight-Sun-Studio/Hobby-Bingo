/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        offline-rules.test.js
 * Description: Unit tests for when the app keeps its files for offline use.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { shouldWorkOffline } from '../../../src/offline/offline-rules.js';
import { APP_VERSION } from '../../../src/version.js';

describe('shouldWorkOffline', () => {
	test('a released version works offline', () => {
		assert.equal(shouldWorkOffline({ hasServiceWorkers: true, version: '1.4.83' }), true);
	});

	test('a browser without service workers does not', () => {
		assert.equal(shouldWorkOffline({ hasServiceWorkers: false, version: '1.4.83' }), false);
	});

	test('a local copy of the app does not, so an edited file always shows after a reload', () => {
		assert.equal(shouldWorkOffline({ hasServiceWorkers: true, version: APP_VERSION }), false);
	});

	test('a local copy built towards a later release does not either', () => {
		assert.equal(shouldWorkOffline({ hasServiceWorkers: true, version: '2.0.0' }), false);
	});
});
