/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-look.test.js
 * Description: Unit tests for a card's watermark size and transparency: the standard look, the limits and when goals need an outline.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_WATERMARK_LOOK, hasReadableLook, needsGoalOutline, WATERMARK_LIMITS, watermarkLookOf, watermarkOpacity } from '../../../src/watermark/watermark-look.js';

const { size: SIZE_LIMITS, transparency: TRANSPARENCY_LIMITS } = WATERMARK_LIMITS;

describe('watermarkLookOf', () => {
	test('watermarkLookOf gives a card made before the look could be changed the size and transparency it always had', () => {
		assert.deepEqual(watermarkLookOf({}), { size: 80, transparency: 75 });
	});

	test('watermarkLookOf gives the size and transparency chosen for the card', () => {
		assert.deepEqual(watermarkLookOf({ watermarkSize: 40, watermarkTransparency: 90 }), { size: 40, transparency: 90 });
	});

	test('watermarkLookOf gives the standard value in place of one that is out of range', () => {
		assert.deepEqual(watermarkLookOf({ watermarkSize: 500, watermarkTransparency: 90 }), { size: 80, transparency: 90 });
		assert.deepEqual(watermarkLookOf({ watermarkSize: 40, watermarkTransparency: 0 }), { size: 40, transparency: 75 });
	});
});

describe('hasReadableLook', () => {
	test('hasReadableLook accepts a card with no size or transparency of its own', () => {
		assert.equal(hasReadableLook({}), true);
	});

	for (const [field, { max, min }] of [['watermarkSize', SIZE_LIMITS], ['watermarkTransparency', TRANSPARENCY_LIMITS]]) {
		for (const value of [min, max]) {
			test(`hasReadableLook accepts a ${field} of ${value}, at the end of its range`, () => {
				assert.equal(hasReadableLook({ [field]: value }), true);
			});
		}

		for (const value of [min - 1, max + 1, min + 0.5, String(min), null]) {
			test(`hasReadableLook rejects a ${field} of ${JSON.stringify(value)}`, () => {
				assert.equal(hasReadableLook({ [field]: value }), false);
			});
		}
	}
});

describe('watermarkOpacity', () => {
	test('watermarkOpacity turns the standard transparency into the opacity watermarks have always had', () => {
		assert.equal(watermarkOpacity(DEFAULT_WATERMARK_LOOK), 0.25);
	});

	test('watermarkOpacity makes a more transparent watermark less solid', () => {
		assert.equal(watermarkOpacity({ transparency: 95 }), 0.05);
	});
});

describe('needsGoalOutline', () => {
	test('needsGoalOutline is false at the standard transparency and above', () => {
		assert.equal(needsGoalOutline(DEFAULT_WATERMARK_LOOK), false);
		assert.equal(needsGoalOutline({ transparency: TRANSPARENCY_LIMITS.max }), false);
	});

	test('needsGoalOutline is true for a watermark more solid than the standard one', () => {
		assert.equal(needsGoalOutline({ transparency: DEFAULT_WATERMARK_LOOK.transparency - 1 }), true);
	});
});

describe('the limits', () => {
	test('the standard look can be chosen with the sliders', () => {
		for (const [name, { max, min, step }] of Object.entries(WATERMARK_LIMITS)) {
			const value = DEFAULT_WATERMARK_LOOK[name];

			assert.ok(value >= min && value <= max, name);
			assert.equal((value - min) % step, 0, name);
		}
	});

	test('the largest watermark fills the grid and never runs past it', () => {
		assert.equal(SIZE_LIMITS.max, 100);
	});
});
