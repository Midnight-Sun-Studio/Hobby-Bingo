/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        record-checks.test.js
 * Description: Unit tests for the checks shared by every versioned record: cards, photos and data files.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { hasId, isPlainObject, isReadableVersion } from '../../../src/shared/record-checks.js';

describe('hasId', () => {
	test('hasId accepts a record with a text ID', () => {
		assert.equal(hasId({ id: 'card-1' }), true);
	});

	test('hasId rejects an empty ID', () => {
		assert.equal(hasId({ id: '' }), false);
	});

	test('hasId rejects an ID that is not text', () => {
		assert.equal(hasId({ id: 7 }), false);
	});
});

describe('isPlainObject', () => {
	test('isPlainObject accepts an object', () => {
		assert.equal(isPlainObject({}), true);
	});

	for (const value of [null, undefined, 'text', 7, [], true]) {
		test(`isPlainObject rejects ${JSON.stringify(value) ?? 'undefined'}`, () => {
			assert.equal(isPlainObject(value), false);
		});
	}
});

describe('isReadableVersion', () => {
	test('isReadableVersion accepts the current version', () => {
		assert.equal(isReadableVersion(2, 2), true);
	});

	test('isReadableVersion accepts an older version', () => {
		assert.equal(isReadableVersion(1, 2), true);
	});

	test('isReadableVersion rejects a newer version', () => {
		assert.equal(isReadableVersion(3, 2), false);
	});

	for (const version of [0, -1, 1.5, '1', null, undefined]) {
		test(`isReadableVersion rejects ${JSON.stringify(version) ?? 'undefined'}, which is not a version number`, () => {
			assert.equal(isReadableVersion(version, 2), false);
		});
	}
});
