/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-cache.test.js
 * Description: Unit tests for keeping the app's own files on the device, against a stand-in for the browser's cache storage.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { deleteOtherCaches, findFile, saveFiles } from '../../../src/storage/file-cache.js';

const FILE_URL = 'https://example.org/app.js';

describe('saveFiles', () => {
	test('saveFiles keeps every file in the named cache', async () => {
		const cacheStorage = createCacheStorage();

		await saveFiles('files-2', [FILE_URL, 'https://example.org/'], cacheStorage);

		assert.deepEqual([...cacheStorage.contents.get('files-2').keys()], [FILE_URL, 'https://example.org/']);
	});

	test('saveFiles skips the browser\'s own short-term copies, which can be from the version before', async () => {
		const cacheStorage = createCacheStorage();

		await saveFiles('files-2', [FILE_URL], cacheStorage);

		assert.equal(cacheStorage.contents.get('files-2').get(FILE_URL).cache, 'reload');
	});

	test('saveFiles rejects when a file cannot be downloaded', async () => {
		const cacheStorage = createCacheStorage({ failingUrl: FILE_URL });

		await assert.rejects(saveFiles('files-2', [FILE_URL], cacheStorage), TypeError);
	});
});

describe('findFile', () => {
	test('findFile gives a file that was kept', async () => {
		const cacheStorage = createCacheStorage();
		await saveFiles('files-2', [FILE_URL], cacheStorage);

		assert.equal((await findFile('files-2', FILE_URL, cacheStorage)).url, FILE_URL);
	});

	test('findFile gives null for a file that is not there', async () => {
		assert.equal(await findFile('files-2', FILE_URL, createCacheStorage()), null);
	});

	test('findFile does not give a file from another version\'s cache', async () => {
		const cacheStorage = createCacheStorage();
		await saveFiles('files-1', [FILE_URL], cacheStorage);

		assert.equal(await findFile('files-2', FILE_URL, cacheStorage), null);
	});

	test('findFile gives null when the browser cannot read its caches, so the file can be downloaded instead', async () => {
		const cacheStorage = { match: () => Promise.reject(new Error('Blocked')) };

		assert.equal(await findFile('files-2', FILE_URL, cacheStorage), null);
	});
});

describe('deleteOtherCaches', () => {
	test('deleteOtherCaches deletes the caches of other versions and keeps the current one', async () => {
		const cacheStorage = createCacheStorage();
		await saveFiles('files-1', [FILE_URL], cacheStorage);
		await saveFiles('files-2', [FILE_URL], cacheStorage);

		await deleteOtherCaches('files-', 'files-2', cacheStorage);

		assert.deepEqual([...cacheStorage.contents.keys()], ['files-2']);
	});

	test('deleteOtherCaches leaves caches that are not the app\'s', async () => {
		const cacheStorage = createCacheStorage();
		await saveFiles('another-app', [FILE_URL], cacheStorage);

		await deleteOtherCaches('files-', 'files-2', cacheStorage);

		assert.deepEqual([...cacheStorage.contents.keys()], ['another-app']);
	});
});

/**
 * Makes a stand-in for the browser's cache storage that keeps each request in place of its response.
 * @param {object} [options] - How it behaves.
 * @param {string} [options.failingUrl] - A file that cannot be downloaded.
 * @returns {object} The stand-in, with a contents map of cache names to requests by address.
 */
function createCacheStorage({ failingUrl } = {}) {
	const contents = new Map();

	return {
		contents,
		delete: async (name) => contents.delete(name),
		keys: async () => [...contents.keys()],
		match: async (url, { cacheName }) => contents.get(cacheName)?.get(url),
		open: async (name) => {
			const files = contents.get(name) ?? new Map();
			contents.set(name, files);

			return {
				addAll: async (requests) => {
					if (requests.some(({ url }) => url === failingUrl)) {
						throw new TypeError('Failed to download');
					}

					requests.forEach((request) => files.set(request.url, request));
				},
			};
		},
	};
}
