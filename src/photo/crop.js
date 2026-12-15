/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        crop.js
 * Description: The maths for cropping a photo to a square and shrinking it to the size the app stores.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The longest edge of a stored photo, in pixels (FR-30). It keeps a photo sharp in a downloaded card, where a square
 * is about 480 pixels wide, while a full card of photos stays at a few megabytes.
 * @type {number}
 */
export const MAX_PHOTO_SIZE_PX = 1000;

/**
 * How far a photo can be zoomed in while cropping. 1 fills the square, so a photo that is not square has its ends cut off.
 * @type {number}
 */
export const MAX_ZOOM = 4;

/**
 * The crop a photo starts on: the largest part that fills the square, in the middle of the photo.
 * @type {Readonly<Crop>}
 */
export const START_CROP = Object.freeze({ x: 0.5, y: 0.5, zoom: 1 });

/**
 * Which part of a photo to keep.
 * @typedef {object} Crop
 * @property {number} x - Where the part sits from side to side: 0 is the photo's left edge and 1 its right edge.
 * @property {number} y - Where the part sits from top to bottom: 0 is the photo's top edge and 1 its bottom edge.
 * @property {number} zoom - How far the photo is zoomed, from minZoom, which shows all of it, to MAX_ZOOM. Below 1 the
 *     photo no longer fills the square, and has space on two sides.
 */

/**
 * A width and height in pixels.
 * @typedef {object} Size
 * @property {number} height - The height.
 * @property {number} width - The width.
 */

/**
 * Part of an image, in the image's own pixels.
 * @typedef {object} Area
 * @property {number} height - The part's height.
 * @property {number} left - The distance from the image's left edge.
 * @property {number} top - The distance from the image's top edge.
 * @property {number} width - The part's width.
 */

/**
 * Finds the part of a photo that a crop keeps.
 * @param {Size} photoSize - The photo's size.
 * @param {Crop} crop - The crop.
 * @returns {Area} The part to keep, always inside the photo. It is square unless the photo is zoomed out past filling
 *     the square, when it keeps the photo's full width or height and so is narrower or shorter than it.
 */
export function cropArea(photoSize, crop) {
	const edge = cropEdge(photoSize, crop);
	const height = Math.min(edge, photoSize.height);
	const width = Math.min(edge, photoSize.width);

	return { height, left: crop.x * (photoSize.width - width), top: crop.y * (photoSize.height - height), width };
}

/**
 * Finds how much of a photo the square's frame covers.
 * @param {Size} photoSize - The photo's size.
 * @param {Crop} crop - The crop.
 * @returns {number} The edge of the frame, in the photo's own pixels: at least 1, and at most the photo's longest edge.
 */
function cropEdge({ height, width }, { zoom }) {
	return Math.min(Math.max(height, width), Math.max(1, Math.min(height, width) / zoom));
}

/**
 * Measures a drag on the preview as a share of the crop's frame, for moveCrop.
 * @param {Size} area - The part of the photo on show, from cropArea.
 * @param {Size} box - The space it is shown in, on the screen. The part is shown whole, as large as the space allows.
 * @param {object} distance - How far the photo was dragged, in the same pixels as box.
 * @param {number} distance.down - How far down, or up when negative.
 * @param {number} distance.right - How far right, or left when negative.
 * @returns {{down: number, right: number}} The drag, where 1 is the whole frame.
 */
export function dragShare(area, box, { down, right }) {
	const frameEdge = Math.max(area.height, area.width);
	const photoPixels = Math.max(area.height / box.height, area.width / box.width);

	return { down: down * photoPixels / frameEdge, right: right * photoPixels / frameEdge };
}

/**
 * Tells whether a cropped photo fills its square, where the date banner covers its bottom edge. One that was zoomed out
 * further is shown whole above the banner instead.
 * @param {Size} size - The cropped photo's size.
 * @returns {boolean} True when the photo is square.
 */
export function fillsSquare({ height, width }) {
	return height === width;
}

/**
 * Shrinks a size to fit a longest edge, keeping its shape. A size that already fits is left as it is.
 * @param {Size} size - The size to fit.
 * @param {number} longestEdge - The longest edge allowed, in pixels.
 * @returns {Size} The size to draw at, in whole pixels and at least 1 by 1.
 */
export function fitWithin({ height, width }, longestEdge) {
	const scale = Math.min(1, longestEdge / Math.max(height, width));

	return { height: Math.max(1, Math.round(height * scale)), width: Math.max(1, Math.round(width * scale)) };
}

/**
 * Finds how far out a photo can be zoomed, which is where its longest edge fits the square and none of it is cut off.
 * @param {Size} photoSize - The photo's size.
 * @returns {number} The lowest zoom: 1 for a square photo, and less the longer and thinner the photo is.
 */
export function minZoom({ height, width }) {
	return Math.min(height, width) / Math.max(height, width);
}

/**
 * Moves a crop as the photo is dragged under its frame.
 * @param {Size} photoSize - The photo's size.
 * @param {Crop} crop - The crop before the drag.
 * @param {object} drag - How far the photo was dragged, as a share of the frame's width, so 1 is the whole frame.
 * @param {number} drag.down - How far down, or up when negative.
 * @param {number} drag.right - How far right, or left when negative.
 * @returns {Crop} The moved crop, stopped at the photo's edges.
 */
export function moveCrop(photoSize, crop, { down, right }) {
	const edge = cropEdge(photoSize, crop);

	return {
		x: movePosition(crop.x, right * edge, photoSize.width - edge),
		y: movePosition(crop.y, down * edge, photoSize.height - edge),
		zoom: crop.zoom,
	};
}

/**
 * Moves a crop in one direction.
 * @param {number} position - The crop's x or y.
 * @param {number} distance - How far the photo was dragged, in its own pixels.
 * @param {number} room - How far the crop can move in this direction, in the photo's own pixels.
 * @returns {number} The new x or y, from 0 to 1. With no room to move it stays as it was.
 */
function movePosition(position, distance, room) {
	return room > 0 ? Math.min(1, Math.max(0, position - (distance / room))) : position;
}
