/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app-files.test.js
 * Description: Checks that the list of files kept for offline use matches the files in src/, and how addresses are matched to it.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { APP_FILES, appFileFor, cacheNameFor } from '../../../src/offline/app-files.js';

// Files in src/ that the app never loads. The browser keeps the service worker itself, outside the app's cache.
const NOT_KEPT = ['photo/libheif/LICENSE', 'photo/libheif/README.md', 'service-worker.js'];
const SCOPE = 'https://example.org/bingo/';
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src');

describe('APP_FILES', () => {
	test('every file the app needs is kept for offline use, and no file that does not exist', () => {
		const expected = listFiles(SOURCE_DIR)
			.filter((path) => !NOT_KEPT.includes(path))
			// The page is kept under the address people open, not its file name.
			.map((path) => (path === 'index.html' ? './' : path));

		assert.deepEqual([...APP_FILES].sort(), expected.sort());
	});

	test('no file is listed twice', () => {
		assert.equal(new Set(APP_FILES).size, APP_FILES.length);
	});

	test('the list cannot be changed', () => {
		assert.ok(Object.isFrozen(APP_FILES));
	});
});

describe('appFileFor', () => {
	test('appFileFor finds a file in the app\'s folder', () => {
		assert.equal(appFileFor(`${SCOPE}card/card.css`, SCOPE), 'card/card.css');
	});

	test('appFileFor gives the page for the app\'s own address', () => {
		assert.equal(appFileFor(SCOPE, SCOPE), './');
	});

	test('appFileFor gives the page for index.html', () => {
		assert.equal(appFileFor(`${SCOPE}index.html`, SCOPE), './');
	});

	test('appFileFor ignores a query and a fragment, such as those a shared link can carry', () => {
		assert.equal(appFileFor(`${SCOPE}?from=friend#top`, SCOPE), './');
	});

	test('appFileFor gives null for a file the app does not have', () => {
		assert.equal(appFileFor(`${SCOPE}missing.js`, SCOPE), null);
	});

	test('appFileFor gives null for an address outside the app\'s folder', () => {
		assert.equal(appFileFor('https://example.org/card/card.css', SCOPE), null);
	});

	test('appFileFor gives null for the same path on another site', () => {
		assert.equal(appFileFor('https://example.com/bingo/card/card.css', SCOPE), null);
	});
});

describe('cacheNameFor', () => {
	test('cacheNameFor gives each version of the app its own cache', () => {
		assert.notEqual(cacheNameFor('1.4.83'), cacheNameFor('1.5.44'));
	});

	test('cacheNameFor gives the same version the same cache', () => {
		assert.equal(cacheNameFor('1.4.83'), cacheNameFor('1.4.83'));
	});
});

/**
 * Lists the files under a folder, including subfolders.
 * @param {string} dir - The folder to search.
 * @returns {string[]} Paths from src/, with forward slashes.
 */
function listFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);

		return entry.isDirectory() ? listFiles(path) : [relative(SOURCE_DIR, path).split(sep).join('/')];
	});
}
