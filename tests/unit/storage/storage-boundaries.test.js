/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        storage-boundaries.test.js
 * Description: Checks that only the storage modules touch the browser's storage, and that no code can send data off the device.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

// The third-party library that opens HEIC photos. It holds code to download its other half, which never runs because this
// build has both halves in one file. tests/e2e/mark-square.spec.js checks that opening a HEIC photo sends nothing.
const HEIC_LIBRARY = join('photo', 'libheif', 'libheif.js');
// Browser features that send data to a server or another site.
const NETWORK_APIS = /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection)\b/;
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src');
// The service worker downloads the app's own files, so it is the one script that may use the network. These are the only
// two ways it may name fetch: to hear about a download the page asked for, and to pass that same request on unchanged.
const SERVICE_WORKER = 'service-worker.js';
const SERVICE_WORKER_FETCHES = /addEventListener\('fetch'|\bfetch\(event\.request\)/g;
// Browser storage features, including the storage manager that asks to keep data. The storage/ modules are the only place allowed to use them.
const STORAGE_APIS = /\b(?:indexedDB|localStorage|sessionStorage|caches|IDBKeyRange|document\.cookie|navigator\??\.storage)\b/;
const STORAGE_DIR = `storage${sep}`;

describe('storage boundaries', () => {
	test('only the storage modules use the browser storage features', () => {
		const offenders = listScripts(SOURCE_DIR)
			.filter((file) => !relative(SOURCE_DIR, file).startsWith(STORAGE_DIR))
			.filter((file) => STORAGE_APIS.test(codeWithoutComments(file)))
			.map((file) => relative(SOURCE_DIR, file));

		assert.deepEqual(offenders, []);
	});

	test('no app code uses a feature that sends data to a server', () => {
		const offenders = listScripts(SOURCE_DIR)
			.filter((file) => NETWORK_APIS.test(codeWithoutComments(file)))
			.map((file) => relative(SOURCE_DIR, file))
			.filter((file) => file !== HEIC_LIBRARY && file !== SERVICE_WORKER);

		assert.deepEqual(offenders, []);
	});

	test('the service worker only passes on requests the page made', () => {
		const code = codeWithoutComments(join(SOURCE_DIR, SERVICE_WORKER)).replace(SERVICE_WORKER_FETCHES, '');

		assert.doesNotMatch(code, NETWORK_APIS);
	});
});

/**
 * Reads a script with its comments removed, so a comment that names a feature is not mistaken for using it.
 * @param {string} file - The script's path.
 * @returns {string} The code alone.
 */
function codeWithoutComments(file) {
	return readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Lists the JavaScript files under a folder, including subfolders.
 * @param {string} dir - The folder to search.
 * @returns {string[]} Absolute file paths.
 */
function listScripts(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);

		if (entry.isDirectory()) {
			return listScripts(path);
		}

		return entry.name.endsWith('.js') ? [path] : [];
	});
}
