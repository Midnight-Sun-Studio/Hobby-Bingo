/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-history.test.js
 * Description: Checks the placeholder release history that local copies of the app show, and that the deploy can replace it.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { stampReleaseHistory } from '../../../scripts/release/release-logic.js';
import { RELEASE_HISTORY } from '../../../src/change-log/release-history.js';
import { APP_VERSION } from '../../../src/version.js';

const HISTORY_URL = new URL('../../../src/change-log/release-history.js', import.meta.url);

describe('release history', () => {
	test('a local copy of the app lists only its own version', () => {
		assert.deepEqual(RELEASE_HISTORY.map(({ version }) => version), [APP_VERSION]);
	});

	test('the deploy can replace the placeholder in the release history file', async () => {
		const releases = [{ date: '2026-12-14', notes: '- #83 Show the version\n', version: '1.4.83' }];

		const stamped = stampReleaseHistory(readFileSync(HISTORY_URL, 'utf8'), releases);
		const { RELEASE_HISTORY: published } = await import(`data:text/javascript,${encodeURIComponent(stamped)}`);

		assert.deepEqual(published, releases);
	});
});
