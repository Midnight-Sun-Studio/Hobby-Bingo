/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-look.js
 * Description: The size and transparency of a card's watermark: the standard look, how far each can go, and reading them from a card.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * How a watermark looks.
 * @typedef {object} WatermarkLook
 * @property {number} size - The width and height of the space the image is fitted into, as a percentage of the grid's.
 * @property {number} transparency - How see-through the image is, as a percentage. A higher number is fainter.
 */

/**
 * The look of a watermark that has not been adjusted, chosen by eye in both themes (FR-22). Below this transparency a
 * goal by itself can be too hard to read over the image, which tests/unit/base/theme-colours.test.js checks, so
 * needsGoalOutline has it outlined.
 * @type {Readonly<WatermarkLook>}
 */
export const DEFAULT_WATERMARK_LOOK = Object.freeze({ size: 80, transparency: 75 });

/**
 * How far the size and transparency can be adjusted (FR-23), and the steps the sliders move in. A watermark can fill the
 * grid but not run past it. It is always see-through enough to be a background, and never so faint that it is lost.
 * @type {Readonly<Object<'size'|'transparency', Readonly<{max: number, min: number, step: number}>>>}
 */
export const WATERMARK_LIMITS = Object.freeze({
	size: Object.freeze({ max: 100, min: 20, step: 5 }),
	transparency: Object.freeze({ max: 95, min: 50, step: 5 }),
});

/**
 * Tells whether the watermark size and transparency on a card, such as one from a file, can be used.
 * @param {object} card - The card.
 * @returns {boolean} True when each is left out, or is a whole number within WATERMARK_LIMITS.
 */
export function hasReadableLook(card) {
	const { watermarkSize, watermarkTransparency } = card;

	return (watermarkSize === undefined || isWithin(watermarkSize, WATERMARK_LIMITS.size)) &&
		(watermarkTransparency === undefined || isWithin(watermarkTransparency, WATERMARK_LIMITS.transparency));
}

/**
 * Tells whether a value is a whole number within some limits.
 * @param {*} value - The value.
 * @param {{max: number, min: number}} limits - The lowest and highest numbers allowed.
 * @returns {boolean} True when it is.
 */
function isWithin(value, { max, min }) {
	return Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Tells whether the goals over a watermark need an outline to stay readable.
 * @param {{transparency: number}} look - The watermark's look.
 * @returns {boolean} True when the watermark is more solid than the standard one.
 */
export function needsGoalOutline({ transparency }) {
	return transparency < DEFAULT_WATERMARK_LOOK.transparency;
}

/**
 * Finds how a card's watermark looks.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @returns {WatermarkLook} The look chosen for it, with the standard value in place of one that is missing or cannot be
 *     used.
 */
export function watermarkLookOf(card) {
	const { watermarkSize, watermarkTransparency } = card;

	return {
		size: isWithin(watermarkSize, WATERMARK_LIMITS.size) ? watermarkSize : DEFAULT_WATERMARK_LOOK.size,
		transparency: isWithin(watermarkTransparency, WATERMARK_LIMITS.transparency) ? watermarkTransparency : DEFAULT_WATERMARK_LOOK.transparency,
	};
}

/**
 * Turns a watermark's transparency into the opacity that style sheets and canvases use.
 * @param {{transparency: number}} look - The watermark's look.
 * @returns {number} How solid the image is, from 0 to 1.
 */
export function watermarkOpacity({ transparency }) {
	return (100 - transparency) / 100;
}
