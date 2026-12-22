/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-cache.js
 * Description: Keeps the app's own files on this device, in the browser's cache storage, so the app opens without a connection (NFR-6).
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Deletes the caches left by other versions of the app. Cards, photos and settings are not kept in caches, so this
 * never touches them. Call it only once the current version's files are saved.
 * @param {string} prefix - How the names of the app's caches start. Other caches on the site are left alone.
 * @param {string} currentName - The cache to keep.
 * @param {CacheStorage} [cacheStorage] - The browser's caches. Defaults to caches.
 * @returns {Promise<void>} Settles once they are deleted.
 * @throws {DOMException} If the browser blocks its caches.
 */
export async function deleteOtherCaches(prefix, currentName, cacheStorage = globalThis.caches) {
	const names = await cacheStorage.keys();

	await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== currentName).map((name) => cacheStorage.delete(name)));
}

/**
 * Finds a file that was saved earlier.
 * @param {string} cacheName - The cache to look in.
 * @param {string} url - The file's full address.
 * @param {CacheStorage} [cacheStorage] - The browser's caches. Defaults to caches.
 * @returns {Promise<Response|null>} The file, or null when it is not there or the browser cannot read its caches. It
 *     never rejects, so the caller can go on to download the file.
 */
export async function findFile(cacheName, url, cacheStorage = globalThis.caches) {
	try {
		// Each file has one copy, whatever kinds of browser the server's Vary header says it could differ for.
		return await cacheStorage.match(url, { cacheName, ignoreVary: true }) ?? null;
	}
	catch {
		return null;
	}
}

/**
 * Downloads files and saves them together: if one fails, none of them is saved.
 * @param {string} cacheName - The cache to save them in.
 * @param {string[]} urls - The files' full addresses.
 * @param {CacheStorage} [cacheStorage] - The browser's caches. Defaults to caches.
 * @returns {Promise<void>} Settles once every file is saved.
 * @throws {TypeError} If a file cannot be downloaded.
 * @throws {DOMException} If the browser blocks its caches or there is no room left.
 */
export async function saveFiles(cacheName, urls, cacheStorage = globalThis.caches) {
	const cache = await cacheStorage.open(cacheName);

	// 'reload' skips the browser's short-term copies. After an update some of those are from the version before, and
	// a mix of two versions might not work.
	await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
}
