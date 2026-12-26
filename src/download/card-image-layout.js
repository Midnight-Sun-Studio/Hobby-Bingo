/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-image-layout.js
 * Description: The maths for a downloaded card image: where the title, squares, goals, photos and date banners go, and how big the text is.
 *
 * This file is part of Hobby Bingo.
 */

import { DEFAULT_GRID_SIZE, gridSizeOf } from '../card/grid-size.js';
import { fillsSquare } from '../photo/crop.js';

// Sizes are in the image's own pixels. A square of a 5x5 card is about 3.6 times as wide as on a desktop page, and its
// lines, corners and banner are enlarged to match, which unit tests check against the style sheets. Goals are larger
// still, because a shared image is often seen on a phone. The squares of a larger grid are smaller, but keep the same
// lines and banner, so that the dates can still be read in print.
const BANNER_HEIGHT = 64;
const BORDER_WIDTH = 4;

/**
 * The radius of a square's corners, in pixels. It must match card.css, which a unit test checks.
 * @type {number}
 */
export const CORNER_RADIUS = 22;

/**
 * How solid the cross on a crossed-off square is, from 0 to 1. It must match square.css, which a unit test checks.
 * @type {number}
 */
export const CROSS_OPACITY = 0.35;

/**
 * How thick the lines of the cross are, in pixels. It must match square.css, which a unit test checks.
 * @type {number}
 */
export const CROSS_WIDTH = 14;

const DATE_FONT = { maxFontSize: 44, minFontSize: 24 };
const GAP = 20;
const GOAL_FONT = { maxFontSize: 68, minFontSize: 24 };
const HEADER_GAP = 40;

/**
 * The width of a downloaded card image, in pixels: 8 inches at 300 dots per inch, so it prints sharply (NFR-4).
 * @type {number}
 */
export const IMAGE_WIDTH_PX = 2400;

/**
 * The radius of the corners inside a square's border, in pixels. It must match card.css, which a unit test checks.
 * @type {number}
 */
export const INNER_CORNER_RADIUS = 18;

const LINE_HEIGHT = 1.2;
const MARGIN = 60;
const BOARD_WIDTH = IMAGE_WIDTH_PX - (2 * MARGIN);
// The space round a goal, as a share of its square: 24 pixels on a 5x5 card.
const GOAL_PADDING_SHARE = 24 / squareWidthOf(DEFAULT_GRID_SIZE);
const NAME_FONT = { maxFontSize: 64, minFontSize: 48 };

/**
 * The directions, as [x, y], of the eight shadows that outline the goal on a crossed-off square. They must match
 * square.css, which a unit test checks.
 * @type {ReadonlyArray<number[]>}
 */
export const OUTLINE_DIRECTIONS = Object.freeze([[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]);

/**
 * How far out the goal's outline goes, in pixels. It must match square.css, which a unit test checks.
 * @type {number}
 */
export const OUTLINE_WIDTH = 4;

const TITLE_FONT = { maxFontSize: 120, minFontSize: 72 };
// A long title shrinks rather than taking more height than two lines at the largest size.
const TITLE_MAX_HEIGHT = 2 * TITLE_FONT.maxFontSize * LINE_HEIGHT;
// The space between the watermark and the grid's edges, as a share of the grid, which must match watermark.css.
const WATERMARK_INSET = 0.1;

/**
 * How solid the watermark is, from 0 to 1. It must match watermark.css, which a unit test checks.
 * @type {number}
 */
export const WATERMARK_OPACITY = 0.25;

/**
 * A space in the image, in pixels from its top left corner.
 * @typedef {object} Box
 * @property {number} height - The height.
 * @property {number} left - The distance from the image's left edge.
 * @property {number} top - The distance from the image's top edge.
 * @property {number} width - The width.
 */

/**
 * Text placed in the image.
 * @typedef {object} PlacedText
 * @property {number} fontSize - The font size in pixels.
 * @property {{text: string, x: number, y: number}[]} lines - Each line, where x is its left edge for the title and name
 *     or its middle for anything in a square, and y is halfway up it.
 */

/**
 * One square placed in the image.
 * @typedef {object} PlacedSquare
 * @property {{box: Box, date: PlacedText}|null} banner - The date banner, or null when the square is not complete.
 * @property {Box} box - The whole square, with its border.
 * @property {PlacedText} goal - The goal.
 * @property {Box} inner - The space inside the border.
 */

/**
 * Where everything in a card image goes.
 * @typedef {object} CardLayout
 * @property {number} height - The image's height, which grows with the title and name.
 * @property {PlacedText|null} name - The card's name, or null when it has none.
 * @property {PlacedSquare[]} squares - The squares, in reading order.
 * @property {PlacedText} title - The title.
 * @property {Box} watermarkBox - The space the watermark is fitted into.
 * @property {number} width - The image's width.
 */

/**
 * Measures how wide some text is at a font size, in pixels.
 * @callback MeasureText
 * @param {string} text - The text.
 * @param {number} fontSize - The font size in pixels.
 * @returns {number} The width.
 */

/**
 * Breaks a word into pieces that each fit a width. An unbroken word that fits is one piece.
 * @param {string} word - The word.
 * @param {number} width - The width.
 * @param {function(string): number} measure - Measures text.
 * @returns {string[]} The pieces, each at least one character long.
 */
function breakWord(word, width, measure) {
	// Spreading text gives whole characters, so an emoji is not split in half.
	return [...word].reduce((pieces, character) => {
		const longer = `${pieces.at(-1) ?? ''}${character}`;

		return pieces.length > 0 && measure(longer) <= width ? [...pieces.slice(0, -1), longer] : [...pieces, character];
	}, []);
}

/**
 * Fits a whole image inside a space, as large as it goes and centred, without stretching it.
 * @param {import('../photo/crop.js').Size} size - The image's size.
 * @param {Box} box - The space.
 * @returns {Box} Where to draw the image.
 */
export function containBox(size, box) {
	const scale = Math.min(box.height / size.height, box.width / size.width);
	const height = size.height * scale;
	const width = size.width * scale;

	return { height, left: box.left + ((box.width - width) / 2), top: box.top + ((box.height - height) / 2), width };
}

/**
 * Finds the largest font size at which text fits a space, wrapped onto as many lines as it needs. Words are kept whole
 * unless one is too wide even at the smallest size.
 * @param {string} text - The text.
 * @param {object} space - The space and the sizes allowed, in pixels.
 * @param {number} space.height - The height to fit.
 * @param {number} space.maxFontSize - The largest font size.
 * @param {number} space.minFontSize - The smallest. Text that does not fit at this size runs past the height.
 * @param {number} space.width - The width to fit.
 * @param {MeasureText} measureText - Measures text in the font it will be drawn in.
 * @returns {{fontSize: number, lines: string[]}} The size and the text of each line.
 */
export function fitText(text, { height, maxFontSize, minFontSize, width }, measureText) {
	const wrapAt = (fontSize) => wrapText(text, width, (part) => measureText(part, fontSize));
	const fitsAt = (fontSize) => text.split(/\s+/).every((word) => measureText(word, fontSize) <= width) &&
		wrapAt(fontSize).length * fontSize * LINE_HEIGHT <= height;
	let fontSize = maxFontSize;

	while (fontSize > minFontSize && !fitsAt(fontSize)) {
		fontSize = Math.max(minFontSize, fontSize - 2);
	}

	return { fontSize, lines: wrapAt(fontSize) };
}

/**
 * Finds the space inside a box's edges.
 * @param {Box} box - The box.
 * @param {number} distance - How far in from every edge.
 * @returns {Box} The smaller box.
 */
function insetBox({ height, left, top, width }, distance) {
	return { height: height - (2 * distance), left: left + distance, top: top + distance, width: width - (2 * distance) };
}

/**
 * Works out where everything in a card image goes.
 * @param {object} content - What the card shows.
 * @param {string} [content.name] - The card's name or nickname, if it has one.
 * @param {{dateText: string|null, goal: string}[]} content.squares - Each square's goal, and its completion date as it
 *     should be read, or null when it is not complete. They are in reading order.
 * @param {string} content.title - The title with its year.
 * @param {{heading: MeasureText, text: MeasureText}} measure - Measures the title in its bold font, and all other text.
 * @returns {CardLayout} The layout.
 */
export function layoutCard({ name, squares, title }, measure) {
	const fittedTitle = fitText(title, { ...TITLE_FONT, height: TITLE_MAX_HEIGHT, width: BOARD_WIDTH }, measure.heading);
	const fittedName = name ? fitText(name, { ...NAME_FONT, height: NAME_FONT.maxFontSize * LINE_HEIGHT, width: BOARD_WIDTH }, measure.text) : null;
	const nameTop = MARGIN + textHeight(fittedTitle);
	const boardTop = Math.round(nameTop + (fittedName ? textHeight(fittedName) : 0) + HEADER_GAP);
	const size = gridSizeOf(squares);
	const boardBox = { height: BOARD_WIDTH, left: MARGIN, top: boardTop, width: BOARD_WIDTH };

	return {
		height: boardTop + BOARD_WIDTH + MARGIN,
		name: fittedName && placeText(fittedName, MARGIN, nameTop),
		squares: squares.map((square, index) => layoutSquare(square, squareBox(index, boardTop, size), measure.text)),
		title: placeText(fittedTitle, MARGIN, MARGIN),
		watermarkBox: insetBox(boardBox, BOARD_WIDTH * WATERMARK_INSET),
		width: IMAGE_WIDTH_PX,
	};
}

/**
 * Works out where everything in one square goes.
 * @param {{dateText: string|null, goal: string}} square - What the square shows.
 * @param {Box} box - The whole square.
 * @param {MeasureText} measureText - Measures text.
 * @returns {PlacedSquare} The square's layout.
 */
function layoutSquare({ dateText, goal }, box, measureText) {
	const inner = insetBox(box, BORDER_WIDTH);
	const centre = box.left + (box.width / 2);
	const bannerHeight = dateText ? BANNER_HEIGHT : 0;
	const goalBox = insetBox({ ...inner, height: inner.height - bannerHeight }, box.width * GOAL_PADDING_SHARE);
	const placeCentred = (space, font) => {
		const fitted = fitText(font.text, { ...space, ...font }, measureText);

		return placeText(fitted, centre, space.top + ((space.height - textHeight(fitted)) / 2));
	};
	const bannerBox = { ...inner, height: bannerHeight, top: inner.top + inner.height - bannerHeight };

	return {
		banner: dateText ? { box: bannerBox, date: placeCentred(bannerBox, { ...DATE_FONT, text: dateText }) } : null,
		box,
		goal: placeCentred(goalBox, { ...GOAL_FONT, text: goal }),
		inner,
	};
}

/**
 * Finds where a square's photo goes. One that fills the square runs behind the date banner, and any other is shown
 * whole above it, as on the page.
 * @param {PlacedSquare} square - The square.
 * @param {import('../photo/crop.js').Size} size - The photo's size.
 * @returns {Box} Where to draw the photo.
 */
export function photoBox({ banner, inner }, size) {
	return fillsSquare(size) ? inner : containBox(size, { ...inner, height: banner.box.top - inner.top });
}

/**
 * Places the lines of some fitted text one under another.
 * @param {{fontSize: number, lines: string[]}} fitted - The text, from fitText.
 * @param {number} x - Where each line goes from side to side.
 * @param {number} top - The top of the first line.
 * @returns {PlacedText} The placed text.
 */
function placeText({ fontSize, lines }, x, top) {
	return { fontSize, lines: lines.map((text, index) => ({ text, x, y: top + ((index + 0.5) * fontSize * LINE_HEIGHT) })) };
}

/**
 * Finds where a square goes in the grid.
 * @param {number} index - The square's place in reading order.
 * @param {number} boardTop - The top of the grid.
 * @param {number} size - The number of squares along each side of the grid.
 * @returns {Box} The square.
 */
function squareBox(index, boardTop, size) {
	const width = squareWidthOf(size);
	const step = width + GAP;

	return { height: width, left: MARGIN + ((index % size) * step), top: boardTop + (Math.floor(index / size) * step), width };
}

/**
 * Finds how wide each square of a grid is.
 * @param {number} size - The number of squares along each side of the grid.
 * @returns {number} The width in pixels.
 */
function squareWidthOf(size) {
	return (BOARD_WIDTH - ((size - 1) * GAP)) / size;
}

/**
 * Finds how much height fitted text takes up.
 * @param {{fontSize: number, lines: string[]}} fitted - The text, from fitText.
 * @returns {number} The height in pixels.
 */
function textHeight({ fontSize, lines }) {
	return lines.length * fontSize * LINE_HEIGHT;
}

/**
 * Splits text into lines that fit a width, breaking between words. A word wider than a whole line is broken anywhere.
 * @param {string} text - The text.
 * @param {number} width - The width.
 * @param {function(string): number} measure - Measures text.
 * @returns {string[]} The lines, at least one.
 */
export function wrapText(text, width, measure) {
	return text.trim().split(/\s+/).reduce((lines, word) => {
		const longer = `${lines.at(-1)} ${word}`;

		return lines.length > 0 && measure(longer) <= width ? [...lines.slice(0, -1), longer] : [...lines, ...breakWord(word, width, measure)];
	}, []);
}
