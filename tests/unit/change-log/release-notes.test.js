/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-notes.test.js
 * Description: Unit tests for splitting release notes into list items.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { readListItems } from '../../../src/change-log/release-notes.js';

describe('readListItems', () => {
	test('readListItems gives the text of each list line without its dash', () => {
		assert.deepEqual(readListItems('- #81 Serve from the root\n- #83 Show the version\n'), ['#81 Serve from the root', '#83 Show the version']);
	});

	test('readListItems accepts the line endings and blank lines that editing on GitHub leaves', () => {
		assert.deepEqual(readListItems('- #81 Serve from the root\r\n\r\n- #83 Show the version\r\n'), ['#81 Serve from the root', '#83 Show the version']);
	});

	test('readListItems keeps dashes inside a line', () => {
		assert.deepEqual(readListItems('- #83 Year-end lock - part 2\n'), ['#83 Year-end lock - part 2']);
	});

	test('readListItems gives null for notes that are not a list', () => {
		assert.equal(readListItems('No changes to list.\n'), null);
	});

	test('readListItems gives null when only some lines are list lines, so nothing is shown out of place', () => {
		assert.equal(readListItems('Highlights\n- #83 Show the version\n'), null);
	});

	test('readListItems gives null for empty notes', () => {
		assert.equal(readListItems(''), null);
	});
});
