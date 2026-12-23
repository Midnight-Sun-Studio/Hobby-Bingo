/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        save-error.test.js
 * Description: Unit tests for telling apart the reasons a save can fail.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { saveErrorCode } from '../../../src/storage/save-error.js';

describe('saveErrorCode', () => {
	test('saveErrorCode tells when the device has no room left', () => {
		assert.equal(saveErrorCode(new DOMException('No room', 'QuotaExceededError')), 'full');
	});

	test('saveErrorCode tells when the card is no longer there', () => {
		assert.equal(saveErrorCode(new DOMException('Gone', 'NotFoundError')), 'missing');
	});

	test('saveErrorCode tells when the square was changed in another tab', () => {
		assert.equal(saveErrorCode(new DOMException('Changed', 'SquareChangedError')), 'changed');
	});

	test('saveErrorCode gives a general code for anything else', () => {
		assert.equal(saveErrorCode(new DOMException('Blocked', 'SecurityError')), 'failed');
		assert.equal(saveErrorCode(undefined), 'failed');
	});
});
