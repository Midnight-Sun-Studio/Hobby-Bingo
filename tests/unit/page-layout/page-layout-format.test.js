/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        page-layout-format.test.js
 * Description: Unit tests for the record of which sections are open and whether Edit Mode is on.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
	isSectionOpen, PAGE_LAYOUT_FORMAT_VERSION, parsePageLayout, SECTION_NAMES, serialisePageLayout, withCardFound, withEditMode, withOpenCard, withSection,
} from '../../../src/page-layout/page-layout-format.js';

const FIRST_TIME = { formatVersion: PAGE_LAYOUT_FORMAT_VERSION, isEditMode: false, openCardId: null, sections: {} };
const HTML = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'index.html'), 'utf8');

describe('isSectionOpen', () => {
	test('isSectionOpen opens Make a card the first time when there is no card', () => {
		assert.equal(isSectionOpen(FIRST_TIME, 'maker', false), true);
	});

	test('isSectionOpen collapses Make a card the first time when there is a card', () => {
		assert.equal(isSectionOpen(FIRST_TIME, 'maker', true), false);
	});

	test('isSectionOpen opens Make a card the first time while it is not known whether there is a card', () => {
		assert.equal(isSectionOpen(FIRST_TIME, 'maker', null), true);
	});

	test('isSectionOpen opens the other sections the first time', () => {
		const others = SECTION_NAMES.filter((name) => name !== 'maker');

		assert.deepEqual(others.map((name) => isSectionOpen(FIRST_TIME, name, true)), others.map(() => true));
	});

	test('isSectionOpen opens Make a card when there is no card, even if it was left collapsed', () => {
		assert.equal(isSectionOpen(withSection(FIRST_TIME, 'maker', false), 'maker', false), true);
	});

	test('isSectionOpen keeps Make a card as it was left when there is a card', () => {
		assert.equal(isSectionOpen(withSection(FIRST_TIME, 'maker', true), 'maker', true), true);
		assert.equal(isSectionOpen(withSection(FIRST_TIME, 'maker', false), 'maker', true), false);
	});

	test('isSectionOpen keeps Make a card as it was left while it is not known whether there is a card', () => {
		assert.equal(isSectionOpen(withSection(FIRST_TIME, 'maker', false), 'maker', null), false);
	});

	test('isSectionOpen keeps another section collapsed, with or without a card', () => {
		const layout = withSection(FIRST_TIME, 'backup', false);

		assert.equal(isSectionOpen(layout, 'backup', true), false);
		assert.equal(isSectionOpen(layout, 'backup', false), false);
	});
});

describe('parsePageLayout', () => {
	test('parsePageLayout gives the first-time states when nothing has been saved', () => {
		assert.deepEqual(parsePageLayout(null), FIRST_TIME);
	});

	test('parsePageLayout gives the first-time states for text that is not JSON', () => {
		assert.deepEqual(parsePageLayout('{oops'), FIRST_TIME);
	});

	test('parsePageLayout gives the first-time states for JSON that is not a record', () => {
		assert.deepEqual(['null', '[]', '7'].map(parsePageLayout), [FIRST_TIME, FIRST_TIME, FIRST_TIME]);
	});

	test('parsePageLayout gives the first-time states for a record from a newer version, or with no version', () => {
		const newer = JSON.stringify({ formatVersion: PAGE_LAYOUT_FORMAT_VERSION + 1, isEditMode: true, sections: { maker: true } });

		assert.deepEqual(parsePageLayout(newer), FIRST_TIME);
		assert.deepEqual(parsePageLayout('{"isEditMode":true}'), FIRST_TIME);
	});

	test('parsePageLayout reads back what serialisePageLayout wrote', () => {
		const layout = withOpenCard(withEditMode(withSection(withSection(FIRST_TIME, 'maker', true), 'backup', false), true), 'card-1');

		assert.deepEqual(parsePageLayout(serialisePageLayout(layout)), layout);
	});

	test('parsePageLayout leaves Edit Mode off when its value is damaged', () => {
		assert.equal(parsePageLayout('{"formatVersion":1,"isEditMode":"yes","sections":{}}').isEditMode, false);
	});

	test('parsePageLayout remembers no open card when none was saved, as before there were several, or its ID is damaged', () => {
		assert.equal(parsePageLayout('{"formatVersion":1,"isEditMode":true,"sections":{}}').openCardId, null);
		assert.equal(parsePageLayout('{"formatVersion":1,"isEditMode":true,"openCardId":7,"sections":{}}').openCardId, null);
	});

	test('parsePageLayout drops the states of sections it does not know, and damaged states', () => {
		const text = '{"formatVersion":1,"isEditMode":false,"sections":{"backup":false,"downloads":"shut","unknown":true}}';

		assert.deepEqual(parsePageLayout(text).sections, { backup: false });
	});

	test('parsePageLayout uses the first-time section states when they are missing or damaged', () => {
		assert.deepEqual(parsePageLayout('{"formatVersion":1,"isEditMode":true}'), { ...FIRST_TIME, isEditMode: true });
		assert.deepEqual(parsePageLayout('{"formatVersion":1,"isEditMode":true,"sections":null}'), { ...FIRST_TIME, isEditMode: true });
	});
});

describe('section markup', () => {
	test('the page has one collapsible section for each section name', () => {
		const names = [...HTML.matchAll(/\bdata-section="([^"]*)"/g)].map(([, name]) => name);

		assert.deepEqual(names.toSorted(), [...SECTION_NAMES]);
	});
});

describe('withCardFound', () => {
	test('withCardFound collapses Make a card the first time, keeps the rest, and leaves the original unchanged', () => {
		const layout = withSection(FIRST_TIME, 'backup', false);

		assert.deepEqual(withCardFound(layout), { ...layout, sections: { backup: false, maker: false } });
		assert.deepEqual(layout.sections, { backup: false });
	});

	test('withCardFound keeps Make a card as the user left it', () => {
		assert.equal(withCardFound(withSection(FIRST_TIME, 'maker', true)).sections.maker, true);
		assert.equal(withCardFound(withSection(FIRST_TIME, 'maker', false)).sections.maker, false);
	});
});

describe('withEditMode', () => {
	test('withEditMode changes Edit Mode alone, and leaves the original unchanged', () => {
		const layout = withSection(FIRST_TIME, 'backup', false);

		assert.deepEqual(withEditMode(layout, true), { ...layout, isEditMode: true });
		assert.equal(layout.isEditMode, false);
	});
});

describe('withOpenCard', () => {
	test('withOpenCard changes the open card alone, and leaves the original unchanged', () => {
		const layout = withSection(FIRST_TIME, 'backup', false);

		assert.deepEqual(withOpenCard(layout, 'card-1'), { ...layout, openCardId: 'card-1' });
		assert.equal(layout.openCardId, null);
	});
});

describe('withSection', () => {
	test('withSection changes one section, keeps the others, and leaves the original unchanged', () => {
		const layout = withSection(FIRST_TIME, 'backup', false);

		assert.deepEqual(withSection(layout, 'edit', false).sections, { backup: false, edit: false });
		assert.deepEqual(layout.sections, { backup: false });
	});

	test('withSection refuses a section that does not exist', () => {
		assert.throws(() => withSection(FIRST_TIME, 'unknown', true), RangeError);
	});
});
