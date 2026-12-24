/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        page-layout-storage.test.js
 * Description: Unit tests for remembering the open sections and Edit Mode in the browser's storage.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { parsePageLayout, withEditMode } from '../../../src/page-layout/page-layout-format.js';
import { loadPageLayout, PAGE_LAYOUT_STORAGE_KEY, savePageLayout } from '../../../src/storage/page-layout-storage.js';
import { SETTINGS_STORAGE_KEY } from '../../../src/storage/settings-storage.js';
import { createBlockedStorage, createFakeStorage } from './fake-storage.js';

const FIRST_TIME = parsePageLayout(null);
const EDITING = withEditMode(FIRST_TIME, true);

describe('loadPageLayout', () => {
	test('loadPageLayout gives the first-time states when nothing has been saved', () => {
		assert.deepEqual(loadPageLayout(createFakeStorage()), FIRST_TIME);
	});

	test('loadPageLayout gives the first-time states when the browser blocks storage', () => {
		assert.deepEqual(loadPageLayout(createBlockedStorage()), FIRST_TIME);
	});
});

describe('page layout storage key', () => {
	test('the key names the app and is not the one the settings use, so exported settings leave the page layout out', () => {
		assert.match(PAGE_LAYOUT_STORAGE_KEY, /^hobby-bingo/);
		assert.notEqual(PAGE_LAYOUT_STORAGE_KEY, SETTINGS_STORAGE_KEY);
	});
});

describe('savePageLayout', () => {
	test('savePageLayout stores a layout that loadPageLayout reads back, and reports success', () => {
		const storage = createFakeStorage();

		assert.equal(savePageLayout(EDITING, storage), true);
		assert.deepEqual(loadPageLayout(storage), EDITING);
	});

	test('savePageLayout reports failure instead of throwing when the browser blocks storage', () => {
		assert.equal(savePageLayout(EDITING, createBlockedStorage()), false);
	});
});
