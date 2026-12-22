/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        offline-support.js
 * Description: Starts the service worker, which keeps the app's files on the device so it works offline (NFR-6).
 *
 * This file is part of Hobby Bingo.
 */

import { APP_VERSION } from '../version.js';
import { shouldWorkOffline } from './offline-rules.js';

const SERVICE_WORKER_PATH = 'service-worker.js';

/**
 * Starts the service worker, or lets the browser check for a new version when it is already running.
 * @returns {Promise<void>} Settles once the browser has accepted it. It never rejects, because the app works the same
 *     either way while there is a connection.
 */
export async function startOfflineSupport() {
	const { serviceWorker } = globalThis.navigator;

	if (!shouldWorkOffline({ hasServiceWorkers: Boolean(serviceWorker), version: APP_VERSION })) {
		return;
	}

	try {
		// updateViaCache: 'none' makes the browser check the files the service worker imports too, not stored copies of them.
		await serviceWorker.register(SERVICE_WORKER_PATH, { type: 'module', updateViaCache: 'none' });
	}
	catch {
		// No message, unlike other failures: nothing the user was doing has failed, and the browser tries again the next
		// time the app is opened. It happens when the connection drops, or when the browser blocks this site's storage.
	}
}
