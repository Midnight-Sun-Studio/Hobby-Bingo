/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        site-server.js
 * Description: Serves src/ from the site root, the same way GitHub Pages serves the custom domain, and can act as a released version or lose its connection.
 *
 * This file is part of Hobby Bingo.
 */

import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

import { stampVersion } from '../../scripts/release/release-logic.js';

const BASE_PATH = '/';
const CONTENT_TYPES = {
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.ico': 'image/x-icon',
	'.jpg': 'image/jpeg',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.webmanifest': 'application/manifest+json; charset=utf-8',
	'.webp': 'image/webp',
};
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
// The files the deploy stamps the version into.
const VERSION_FILES = [join(SOURCE_DIR, 'service-worker.js'), join(SOURCE_DIR, 'version.js')];

/**
 * How the site behaves. A test can change it while the site runs.
 * @typedef {object} SiteState
 * @property {string|null} brokenPath - A file, by its path from src/, that gives a server error. Null for none.
 * @property {boolean} isOffline - Whether to drop every connection, as if the device had no signal.
 * @property {string|null} version - The version to stamp into the app, as the deploy does. Null serves it unstamped.
 */

/**
 * Makes a server for the app. Call listen() on it to start it.
 * @param {Partial<SiteState>} [state] - How it behaves. Changes to this object take effect at the next request.
 * @returns {import('node:http').Server} The server, not yet started.
 */
export function createSiteServer(state = {}) {
	return createServer((request, response) => {
		if (state.isOffline) {
			request.socket.destroy();
			return;
		}

		// Any other failure is reported as a 500 response; the server keeps running for the next request.
		handleRequest(request, response, state).catch((error) => {
			console.error(error);
			sendText(response, 500, 'Server error');
		});
	});
}

/**
 * Turns a URL path's percent escapes back into characters.
 * @param {string} encodedPath - The path as it appears in the URL.
 * @returns {string|null} The decoded path, or null if an escape is malformed.
 */
function decodePath(encodedPath) {
	try {
		return decodeURIComponent(encodedPath);
	}
	catch {
		return null;
	}
}

/**
 * Serves one request from src/, as GitHub Pages would serve the site.
 * @param {import('node:http').IncomingMessage} request - The incoming request.
 * @param {import('node:http').ServerResponse} response - The response to write.
 * @param {Partial<SiteState>} state - How the site behaves.
 * @returns {Promise<void>} Resolves once the response has started.
 */
async function handleRequest(request, response, state) {
	// Only the path is used, so any host will do.
	const { pathname } = new URL(request.url, 'http://localhost');

	const relativePath = decodePath(pathname.slice(BASE_PATH.length));
	if (relativePath === null) {
		sendText(response, 400, 'Bad request');
		return;
	}

	if (state.brokenPath && relativePath === state.brokenPath) {
		sendText(response, 500, 'Server error');
		return;
	}

	const filePath = resolveFilePath(relativePath);
	if (!filePath) {
		sendText(response, 403, 'Forbidden');
		return;
	}

	const fileStats = await stat(filePath).catch(() => null);
	if (!fileStats || !fileStats.isFile()) {
		sendText(response, 404, 'Not found');
		return;
	}

	response.writeHead(200, {
		'Cache-Control': 'no-store',
		'Content-Type': CONTENT_TYPES[extname(filePath)] || 'application/octet-stream',
	});

	if (state.version && VERSION_FILES.includes(filePath)) {
		response.end(stampVersion(await readFile(filePath, 'utf8'), state.version));
		return;
	}

	// pipeline() passes a read error to the caller, which ends the response instead of crashing the server.
	await pipeline(createReadStream(filePath), response);
}

/**
 * Maps a decoded path below the base path to a file in src/.
 * @param {string} relativePath - The path after the base path, already decoded. Empty means the index page.
 * @returns {string|null} The file's absolute path, or null if the path escapes src/.
 */
function resolveFilePath(relativePath) {
	const withIndex = relativePath === '' || relativePath.endsWith('/') ? `${relativePath}index.html` : relativePath;
	const filePath = normalize(join(SOURCE_DIR, withIndex));

	return filePath.startsWith(SOURCE_DIR + sep) ? filePath : null;
}

/**
 * Ends a response with a short plain-text message.
 * @param {import('node:http').ServerResponse} response - The response to write.
 * @param {number} status - The HTTP status code.
 * @param {string} message - The text to send.
 */
function sendText(response, status, message) {
	if (response.headersSent) {
		response.destroy();
		return;
	}

	response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
	response.end(message);
}
