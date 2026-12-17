/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        base64.test.js
 * Description: Unit tests for turning bytes into Base64 text and back.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { base64ToBytes, bytesToBase64 } from '../../../src/shared/base64.js';

describe('bytesToBase64', () => {
	test('bytesToBase64 writes bytes as Base64 text', () => {
		assert.equal(bytesToBase64(new Uint8Array([0xff, 0xd8, 0xff])), '/9j/');
	});

	test('bytesToBase64 writes no bytes as empty text', () => {
		assert.equal(bytesToBase64(new Uint8Array([])), '');
	});

	test('bytesToBase64 writes every byte value correctly', () => {
		const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);

		assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString('base64'));
	});

	test('bytesToBase64 writes an image larger than one chunk without running out of stack', () => {
		const bytes = Uint8Array.from({ length: 300000 }, (_, index) => index % 251);

		assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString('base64'));
	});
});

describe('base64ToBytes', () => {
	test('base64ToBytes reads Base64 text back into bytes', () => {
		assert.deepEqual(base64ToBytes('/9j/'), new Uint8Array([0xff, 0xd8, 0xff]));
	});

	test('base64ToBytes reads back what bytesToBase64 wrote', () => {
		const bytes = Uint8Array.from({ length: 1000 }, (_, index) => (index * 7) % 256);

		assert.deepEqual(base64ToBytes(bytesToBase64(bytes)), bytes);
	});

	test('base64ToBytes throws a TypeError for text that is not Base64', () => {
		assert.throws(() => base64ToBytes('not base64!'), TypeError);
	});
});
