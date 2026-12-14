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

const VERSION_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'version.js');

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
});
