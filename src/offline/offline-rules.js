/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        offline-rules.js
 * Description: Decides when the app keeps its files on the device for offline use.
 *
 * This file is part of Hobby Bingo.
 */

// The deploy stamps the last two numbers of the version, so a copy that has not been released still has zeros there.
const UNRELEASED_VERSION = /^\d+\.0\.0$/;

/**
 * Tells whether the app should keep its files so that it works offline. A copy that has not been released should not:
 * its version never changes, so the browser would go on showing the kept files after a developer edits them.
 * @param {object} details - The browser and the app.
 * @param {boolean} details.hasServiceWorkers - Whether the browser offers service workers to this page.
 * @param {string} details.version - The app's version.
 * @returns {boolean} True when it should.
 */
export function shouldWorkOffline({ hasServiceWorkers, version }) {
	return hasServiceWorkers && !UNRELEASED_VERSION.test(version);
}
