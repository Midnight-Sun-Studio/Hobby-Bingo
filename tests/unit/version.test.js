/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        version.test.js
 * Description: Checks the app's version module and that the deploy can stamp it.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { readMajorVersion, stampVersion } from '../../scripts/release/release-logic.js';
import { APP_VERSION } from '../../src/version.js';

const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const SERVICE_WORKER_PATH = join(SOURCE_DIR, 'service-worker.js');
const VERSION_PATH = join(SOURCE_DIR, 'version.js');

describe('app version', () => {
	test('a local copy of the app reports version 1.0.0', () => {
		assert.equal(APP_VERSION, '1.0.0');
	});

	test('the deploy can read the requirements release from the version file', () => {
		assert.equal(readMajorVersion(readFileSync(VERSION_PATH, 'utf8')), 1);
	});

	test('the deploy can stamp a new version into the version file', () => {
		const stamped = stampVersion(readFileSync(VERSION_PATH, 'utf8'), '1.4.83');

		assert.match(stamped, /APP_VERSION = '1\.4\.83';/);
	});

	test('the service worker holds the same version as the version file', () => {
		assert.match(readFileSync(SERVICE_WORKER_PATH, 'utf8'), new RegExp(`^const APP_VERSION = '${APP_VERSION}';$`, 'm'));
	});

	test('the deploy can stamp a new version into the service worker', () => {
		const stamped = stampVersion(readFileSync(SERVICE_WORKER_PATH, 'utf8'), '1.4.83');

		assert.match(stamped, /^const APP_VERSION = '1\.4\.83';$/m);
	});
});
