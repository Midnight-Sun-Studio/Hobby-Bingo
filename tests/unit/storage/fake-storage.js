/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        fake-storage.js
 * Description: Shared unit test helpers that stand in for the browser's local storage.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Makes a stand-in for local storage that throws on every call, as browsers do when site data is blocked.
 * @returns {Storage} The stand-in.
 */
export function createBlockedStorage() {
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
export function createFakeStorage(items = {}) {
	const store = new Map(Object.entries(items));

	return {
		getItem: (key) => (store.has(key) ? store.get(key) : null),
		setItem: (key, value) => store.set(key, String(value)),
	};
}
