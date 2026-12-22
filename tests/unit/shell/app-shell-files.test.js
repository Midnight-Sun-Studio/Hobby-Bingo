/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app-shell-files.test.js
 * Description: Checks that the app shell's files load from relative paths and nothing comes from another site.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SOURCE_DIR = join(REPO_DIR, 'src');
const INDEX_PATH = join(SOURCE_DIR, 'index.html');
const ISSUE_FORMS_DIR = join(REPO_DIR, '.github', 'ISSUE_TEMPLATE');
const REPORT_URL = 'https://github.com/Midnight-Sun-Studio/Hobby-Bingo/issues/new?template=bug-report.yml';
// The footer's links to the user guide and the bug report form. They are the only addresses on another site the app may
// hold, because nothing loads from them: the browser only goes there when the user chooses a link.
const FOOTER_LINKS = [
	{ file: INDEX_PATH, reference: 'https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki' },
	{ file: INDEX_PATH, reference: REPORT_URL },
];
// Matches src and href attributes in HTML, url() in CSS, and import specifiers in JavaScript.
const REFERENCE_PATTERNS = [
	/\b(?:src|href)\s*=\s*["']([^"']+)["']/g,
	/url\(\s*["']?([^"')]+)["']?\s*\)/g,
	/\bimport\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g,
	/\bimport\(\s*["']([^"']+)["']\s*\)/g,
];
const SCANNED_EXTENSIONS = ['.css', '.html', '.js'];

describe('app shell files', () => {
	test('the app shell has an index page', () => {
		assert.ok(existsSync(INDEX_PATH), 'src/index.html is missing');
	});

	test('the index page declares its language, viewport and both colour schemes', () => {
		const html = readFileSync(INDEX_PATH, 'utf8');

		assert.match(html, /<html[^>]*\blang="en"/);
		assert.match(html, /<meta\s+name="viewport"[^>]*width=device-width/);
		assert.match(html, /<meta\s+name="color-scheme"\s+content="light dark"/);
	});

	test('no source file references another site, apart from the footer\'s user guide and report links', () => {
		const external = findReferences().filter(({ reference }) => isExternal(reference));

		assert.deepEqual(external, FOOTER_LINKS);
	});

	test('the bug report form that the footer opens exists', () => {
		const formName = new URL(REPORT_URL).searchParams.get('template');

		assert.ok(existsSync(join(ISSUE_FORMS_DIR, formName)), `.github/ISSUE_TEMPLATE/${formName} is missing`);
	});

	test('no source file uses a root-relative path, which would break if the app were served from a subfolder', () => {
		const rootRelative = findReferences().filter(({ reference }) => reference.startsWith('/') && !reference.startsWith('//'));

		assert.deepEqual(rootRelative, []);
	});

	test('every relative reference points to a file that exists', () => {
		const missing = findReferences()
			.filter(({ reference }) => isLocalFile(reference))
			.filter(({ file, reference }) => !existsSync(join(dirname(file), stripQueryAndHash(reference))))
			.map(({ file, reference }) => ({ file: relative(SOURCE_DIR, file), reference }));

		assert.deepEqual(missing, []);
	});
});

/**
 * Lists every file path and URL referenced from the app's HTML, CSS and JavaScript.
 * @returns {{file: string, reference: string}[]} Each reference with the absolute path of the file it is in.
 */
function findReferences() {
	return listSourceFiles(SOURCE_DIR).flatMap((file) => {
		const text = readFileSync(file, 'utf8');

		return REFERENCE_PATTERNS.flatMap((pattern) =>
			[...text.matchAll(pattern)].map((match) => ({ file, reference: match[1].trim() })));
	});
}

/**
 * Tells whether a reference loads from or links to another site.
 * @param {string} reference - A path or URL from a source file.
 * @returns {boolean} True for absolute URLs with a host and for protocol-relative URLs.
 */
function isExternal(reference) {
	return /^[a-z][a-z0-9+.-]*:\/\//i.test(reference) || reference.startsWith('//');
}

/**
 * Tells whether a reference is a relative path to a file in the app.
 * @param {string} reference - A path or URL from a source file.
 * @returns {boolean} False for external URLs, root-relative paths, fragments and data, blob or mailto URLs.
 */
function isLocalFile(reference) {
	if (isExternal(reference) || reference.startsWith('/') || reference.startsWith('#')) {
		return false;
	}

	return !/^[a-z][a-z0-9+.-]*:/i.test(reference);
}

/**
 * Lists the HTML, CSS and JavaScript files under a folder, including subfolders.
 * @param {string} dir - The folder to search.
 * @returns {string[]} Absolute file paths.
 */
function listSourceFiles(dir) {
	if (!existsSync(dir)) {
		return [];
	}

	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);

		if (entry.isDirectory()) {
			return listSourceFiles(path);
		}

		return SCANNED_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) ? [path] : [];
	});
}

/**
 * Removes any query string or fragment so the path can be checked on disk.
 * @param {string} reference - A relative path that may end in ?query or #fragment.
 * @returns {string} The path alone.
 */
function stripQueryAndHash(reference) {
	return reference.split(/[?#]/)[0];
}
