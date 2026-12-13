/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        static-server.js
 * Description: Serves src/ under /Hobby-Bingo/ for local use and Playwright, the same way GitHub Pages does.
 *
 * This file is part of Hobby Bingo.
 */

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const BASE_PATH = '/Hobby-Bingo/';
// GitHub Pages redirects the site root and the folder without its slash; every other path outside the app is a 404.
const REDIRECT_PATHS = ['/', '/Hobby-Bingo'];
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
const PORT = Number(process.env.PORT) || 4173;
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');

const server = createServer((request, response) => {
	// Any other failure is reported as a 500 response; the server keeps running for the next request.
	handleRequest(request, response).catch((error) => {
		console.error(error);
		sendText(response, 500, 'Server error');
	});
});

server.listen(PORT, () => {
	console.log(`Hobby Bingo is running at http://localhost:${PORT}${BASE_PATH}`);
});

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
 * Serves one request from src/, as GitHub Pages would serve the app's subfolder.
 * @param {import('node:http').IncomingMessage} request - The incoming request.
 * @param {import('node:http').ServerResponse} response - The response to write.
 * @returns {Promise<void>} Resolves once the response has started.
 */
async function handleRequest(request, response) {
	const { pathname } = new URL(request.url, `http://localhost:${PORT}`);

	if (REDIRECT_PATHS.includes(pathname)) {
		response.writeHead(302, { Location: BASE_PATH });
		response.end();
		return;
	}

	if (!pathname.startsWith(BASE_PATH)) {
		sendText(response, 404, 'Not found');
		return;
	}

	const relativePath = decodePath(pathname.slice(BASE_PATH.length));
	if (relativePath === null) {
		sendText(response, 400, 'Bad request');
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
