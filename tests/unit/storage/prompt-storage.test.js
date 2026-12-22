/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        prompt-storage.test.js
 * Description: Unit tests for remembering which of the app's suggestions the user has hidden on this device.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { hasHiddenPrompt, hidePrompt, PROMPT_STORAGE_KEY } from '../../../src/storage/prompt-storage.js';

describe('hasHiddenPrompt', () => {
	test('hasHiddenPrompt gives false when nothing has been hidden', () => {
		assert.equal(hasHiddenPrompt('home-screen', createFakeStorage()), false);
	});

	test('hasHiddenPrompt gives true for a prompt that was hidden', () => {
		const storage = createFakeStorage();

		hidePrompt('home-screen', storage);

		assert.equal(hasHiddenPrompt('home-screen', storage), true);
	});

	test('hasHiddenPrompt gives false for a prompt other than the one hidden', () => {
		const storage = createFakeStorage();

		hidePrompt('home-screen', storage);

		assert.equal(hasHiddenPrompt('another-prompt', storage), false);
	});

	test('hasHiddenPrompt gives false when the saved record cannot be read', () => {
		assert.equal(hasHiddenPrompt('home-screen', createFakeStorage({ [PROMPT_STORAGE_KEY]: 'not json' })), false);
	});

	test('hasHiddenPrompt gives false when the saved record has no list of hidden prompts', () => {
		assert.equal(hasHiddenPrompt('home-screen', createFakeStorage({ [PROMPT_STORAGE_KEY]: '{"formatVersion":1}' })), false);
	});

	test('hasHiddenPrompt gives false when the browser blocks storage', () => {
		assert.equal(hasHiddenPrompt('home-screen', createBlockedStorage()), false);
	});
});

describe('hidePrompt', () => {
	test('hidePrompt saves the record with its format version', () => {
		const storage = createFakeStorage();

		hidePrompt('home-screen', storage);

		assert.deepEqual(JSON.parse(storage.getItem(PROMPT_STORAGE_KEY)), { formatVersion: 1, hidden: ['home-screen'] });
	});

	test('hidePrompt keeps the prompts hidden before', () => {
		const storage = createFakeStorage();

		hidePrompt('another-prompt', storage);
		hidePrompt('home-screen', storage);

		assert.equal(hasHiddenPrompt('another-prompt', storage), true);
	});

	test('hidePrompt lists a prompt hidden twice only once', () => {
		const storage = createFakeStorage();

		hidePrompt('home-screen', storage);
		hidePrompt('home-screen', storage);

		assert.deepEqual(JSON.parse(storage.getItem(PROMPT_STORAGE_KEY)).hidden, ['home-screen']);
	});

	test('hidePrompt reports success', () => {
		assert.equal(hidePrompt('home-screen', createFakeStorage()), true);
	});

	test('hidePrompt reports failure instead of throwing when the browser blocks storage', () => {
		assert.equal(hidePrompt('home-screen', createBlockedStorage()), false);
	});
});

/**
 * Makes a stand-in for local storage that throws on every call, as browsers do when site data is blocked.
 * @returns {Storage} The stand-in.
 */
function createBlockedStorage() {
	const blocked = () => {
		throw new Error('SecurityError');
	};

	return { getItem: blocked, setItem: blocked };
}

/**
 * Makes an in-memory stand-in for local storage.
 * @param {Object<string, string>} [items] - What it holds to begin with.
 * @returns {Storage} The stand-in.
 */
function createFakeStorage(items = {}) {
	const store = new Map(Object.entries(items));

	return {
		getItem: (key) => (store.has(key) ? store.get(key) : null),
		setItem: (key, value) => store.set(key, String(value)),
	};
}
