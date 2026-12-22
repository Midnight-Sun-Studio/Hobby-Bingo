/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        service-worker.js
 * Description: Keeps the app's files on the device and answers the page from them, so the app works offline. It stays in the top folder because it only covers files at or below its own.
 *
 * This file is part of Hobby Bingo.
 */

import { APP_FILES, appFileFor, CACHE_PREFIX, cacheNameFor } from './offline/app-files.js';
import { deleteOtherCaches, findFile, saveFiles } from './storage/file-cache.js';

// Repeats version.js, and the deploy stamps both. Browsers look for an update by comparing this file and the ones it
// imports, but Chrome can fail to update ("ServiceWorker cannot be started") when only an imported file has changed.
const APP_VERSION = '1.0.0';
const CACHE_NAME = cacheNameFor(APP_VERSION);
const { scope } = globalThis.registration;

globalThis.addEventListener('install', (event) => {
	event.waitUntil(install());
});

globalThis.addEventListener('activate', (event) => {
	event.waitUntil(activate());
});

globalThis.addEventListener('fetch', (event) => {
	const file = event.request.method === 'GET' ? appFileFor(event.request.url, scope) : null;

	// The browser handles anything else as usual.
	if (file !== null) {
		event.respondWith(answer(event, file));
	}
});

/**
 * Tidies up after the version before, and starts answering the pages that are open already. Without that, a page on
 * its first visit could not load the HEIC library if the connection dropped.
 * @returns {Promise<void>} Settles once this version is in charge.
 */
async function activate() {
	await deleteOtherCaches(CACHE_PREFIX, CACHE_NAME);
	await globalThis.clients.claim();
}

/**
 * Answers a request for one of the app's files with the kept copy, or downloads it if the browser has lost that copy.
 * @param {FetchEvent} event - The request.
 * @param {string} file - The file, as APP_FILES lists it.
 * @returns {Promise<Response>} The file.
 * @throws {TypeError} If there is no kept copy and no connection. The browser then shows its own offline page.
 */
async function answer(event, file) {
	return await findFile(CACHE_NAME, new URL(file, scope).href) ?? fetch(event.request);
}

/**
 * Keeps every file of this version, then takes over from the version before without waiting for its pages to close.
 * That is safe because an open page has already loaded all its files but the HEIC library, which works with any version.
 * @returns {Promise<void>} Settles once the files are kept.
 * @throws {DOMException|TypeError} If a file cannot be kept. The version before then stays in charge, and the browser
 *     tries again later.
 */
async function install() {
	await saveFiles(CACHE_NAME, APP_FILES.map((file) => new URL(file, scope).href));
	await globalThis.skipWaiting();
}
