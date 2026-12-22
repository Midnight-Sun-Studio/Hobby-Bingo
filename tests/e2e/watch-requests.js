/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watch-requests.js
 * Description: Shared browser test helper that records what the app asks the network for, to check that nothing leaves the device.
 *
 * This file is part of Hobby Bingo.
 */

// The browser loads the tab's icon and the manifest by itself, at any time after the page has opened.
const LOADED_BY_BROWSER = /\/(?:icons\/app-icon[\w-]*\.(?:png|svg)|manifest\.webmanifest)$/;
// Images made on the device have addresses of these kinds, which never reach the network.
const ON_DEVICE = /^(?:blob|data):/;

/**
 * Starts recording the requests a page makes, leaving out those that the browser makes by itself and those that stay on
 * the device.
 * @param {import('@playwright/test').Page} page - The app page, already open.
 * @returns {import('@playwright/test').Request[]} The requests so far. It grows as the page makes more.
 */
export function watchRequests(page) {
	const requests = [];

	page.on('request', (request) => {
		const isPlainDownload = request.method() === 'GET' && !request.postData();

		if (!ON_DEVICE.test(request.url()) && !(isPlainDownload && LOADED_BY_BROWSER.test(request.url()))) {
			requests.push(request);
		}
	});

	return requests;
}
