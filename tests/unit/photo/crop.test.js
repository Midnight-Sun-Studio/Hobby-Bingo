/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        crop.test.js
 * Description: Unit tests for the photo maths: the part of a photo a crop keeps, moving it, and shrinking to the stored size.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { cropArea, dragShare, fillsSquare, fitWithin, MAX_PHOTO_SIZE_PX, MAX_ZOOM, minZoom, moveCrop, START_CROP } from '../../../src/photo/crop.js';

const LANDSCAPE = { height: 3000, width: 4000 };
const PORTRAIT = { height: 4000, width: 3000 };
const TALL = { height: 4000, width: 2000 };

describe('cropArea', () => {
	test('cropArea starts on the largest square in the middle of a landscape photo', () => {
		assert.deepEqual(cropArea(LANDSCAPE, START_CROP), { height: 3000, left: 500, top: 0, width: 3000 });
	});

	test('cropArea starts on the largest square in the middle of a portrait photo', () => {
		assert.deepEqual(cropArea(PORTRAIT, START_CROP), { height: 3000, left: 0, top: 500, width: 3000 });
	});

	test('cropArea keeps a smaller part of the photo when zoomed in', () => {
		assert.deepEqual(cropArea(LANDSCAPE, { x: 0.5, y: 0.5, zoom: 2 }), { height: 1500, left: 1250, top: 750, width: 1500 });
	});

	test('cropArea reaches every edge of the photo', () => {
		const topLeft = cropArea(LANDSCAPE, { x: 0, y: 0, zoom: 2 });
		const bottomRight = cropArea(LANDSCAPE, { x: 1, y: 1, zoom: 2 });

		assert.deepEqual([topLeft.left, topLeft.top], [0, 0]);
		assert.deepEqual([bottomRight.left + bottomRight.width, bottomRight.top + bottomRight.height], [4000, 3000]);
	});

	test('cropArea never goes below one pixel for a tiny photo', () => {
		const area = cropArea({ height: 1, width: 1 }, { x: 0.5, y: 0.5, zoom: MAX_ZOOM });

		assert.deepEqual(area, { height: 1, left: 0, top: 0, width: 1 });
	});

	test('cropArea keeps the whole photo when zoomed all the way out', () => {
		[LANDSCAPE, PORTRAIT, TALL].forEach((size) => {
			assert.deepEqual(cropArea(size, { x: 0.2, y: 0.8, zoom: minZoom(size) }), { ...size, left: 0, top: 0 });
		});
	});

	test('cropArea keeps the full width and more of the height when a tall photo is partly zoomed out', () => {
		assert.deepEqual(cropArea(TALL, { x: 0.5, y: 0.5, zoom: 0.8 }), { height: 2500, left: 0, top: 750, width: 2000 });
	});

	test('cropArea never goes outside the photo, however far it is zoomed out', () => {
		assert.deepEqual(cropArea(TALL, { x: 1, y: 1, zoom: 0 }), { ...TALL, left: 0, top: 0 });
	});
});

describe('dragShare', () => {
	const box = { height: 250, width: 300 };

	test('dragShare measures a drag against the frame when the photo fills it', () => {
		const share = dragShare({ height: 3000, width: 3000 }, { height: 300, width: 300 }, { down: 30, right: -60 });

		assert.deepEqual(share, { down: 0.1, right: -0.2 });
	});

	test('dragShare keeps a photo shown whole under the finger, whatever the shape of the space it is shown in', () => {
		const area = { height: 2500, width: 2000 };
		const crop = { x: 0.5, y: 0.5, zoom: 0.8 };
		// The photo shows at a tenth of its size here, so 20 pixels on the screen are 200 in the photo.
		const moved = moveCrop(TALL, crop, dragShare(area, box, { down: 20, right: 0 }));

		assert.equal(Math.round(cropArea(TALL, crop).top - cropArea(TALL, moved).top), 200);
	});
});

describe('fillsSquare', () => {
	test('fillsSquare is true for a photo cropped to a square', () => {
		assert.equal(fillsSquare({ height: 1000, width: 1000 }), true);
	});

	test('fillsSquare is false for a photo zoomed out past filling the square', () => {
		assert.equal(fillsSquare({ height: 1000, width: 750 }), false);
		assert.equal(fillsSquare({ height: 750, width: 1000 }), false);
	});
});

describe('minZoom', () => {
	test('minZoom is how far out a photo must go for its longest edge to fit the square', () => {
		assert.equal(minZoom(LANDSCAPE), 0.75);
		assert.equal(minZoom(TALL), 0.5);
	});

	test('minZoom does not zoom out a square photo, which already fits', () => {
		assert.equal(minZoom({ height: 500, width: 500 }), 1);
	});
});

describe('moveCrop', () => {
	test('moveCrop follows the finger, so dragging the photo right shows more of its left side', () => {
		const crop = moveCrop(LANDSCAPE, START_CROP, { down: 0, right: 0.1 });

		assert.equal(cropArea(LANDSCAPE, crop).left, 200);
	});

	test('moveCrop dragging the photo down shows more of its top', () => {
		const crop = moveCrop(PORTRAIT, START_CROP, { down: 0.1, right: 0 });

		assert.equal(cropArea(PORTRAIT, crop).top, 200);
	});

	test('moveCrop stops at the edges of the photo', () => {
		assert.equal(moveCrop(LANDSCAPE, START_CROP, { down: 0, right: 5 }).x, 0);
		assert.equal(moveCrop(LANDSCAPE, START_CROP, { down: 0, right: -5 }).x, 1);
	});

	test('moveCrop leaves a direction with no room to move in the middle', () => {
		assert.equal(moveCrop(LANDSCAPE, START_CROP, { down: 0.3, right: 0 }).y, 0.5);
	});

	test('moveCrop still moves a tall photo up and down when it is partly zoomed out', () => {
		const crop = moveCrop(TALL, { x: 0.5, y: 0.5, zoom: 0.8 }, { down: 0.1, right: 0.1 });

		// Rounded because the sums leave a tiny fraction of a pixel.
		assert.equal(Math.round(cropArea(TALL, crop).top), 500);
		assert.equal(crop.x, 0.5);
	});

	test('moveCrop leaves a whole photo where it is', () => {
		const whole = { x: 0.5, y: 0.5, zoom: minZoom(TALL) };

		assert.deepEqual(moveCrop(TALL, whole, { down: 0.3, right: 0.3 }), whole);
	});

	test('moveCrop keeps the zoom', () => {
		assert.equal(moveCrop(LANDSCAPE, { x: 0.5, y: 0.5, zoom: 2 }, { down: 0.1, right: 0.1 }).zoom, 2);
	});
});

describe('fitWithin', () => {
	test('photos are stored at up to 1,000 pixels on the long edge', () => {
		assert.equal(MAX_PHOTO_SIZE_PX, 1000);
	});

	test('fitWithin shrinks a landscape photo to the longest edge allowed', () => {
		assert.deepEqual(fitWithin(LANDSCAPE, 1000), { height: 750, width: 1000 });
	});

	test('fitWithin shrinks a portrait photo to the longest edge allowed', () => {
		assert.deepEqual(fitWithin(PORTRAIT, 1000), { height: 1000, width: 750 });
	});

	test('fitWithin never enlarges a small photo', () => {
		assert.deepEqual(fitWithin({ height: 30, width: 40 }, 1000), { height: 30, width: 40 });
	});

	test('fitWithin keeps at least one pixel of a very thin photo', () => {
		assert.deepEqual(fitWithin({ height: 1, width: 9000 }, 1000), { height: 1, width: 1000 });
	});
});
