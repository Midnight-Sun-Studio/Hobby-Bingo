/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-image-layout.test.js
 * Description: Unit tests for where everything goes in a downloaded card image: the title, squares, goals, photos and date banners.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { DEFAULT_GOALS } from '../../../src/card/default-goals.js';
import {
	containBox,
	CORNER_RADIUS,
	CROSS_OPACITY,
	CROSS_WIDTH,
	fitText,
	IMAGE_WIDTH_PX,
	INNER_CORNER_RADIUS,
	layoutCard,
	OUTLINE_DIRECTIONS,
	OUTLINE_WIDTH,
	photoBox,
	wrapText,
} from '../../../src/download/card-image-layout.js';

const GOAL = 'Un-named Hero or Character';

describe('wrapText', () => {
	test('wrapText keeps text that fits on one line', () => {
		assert.deepEqual(wrapText('Any Model', 9, countCharacters), ['Any Model']);
	});

	test('wrapText moves a word that does not fit to the next line', () => {
		assert.deepEqual(wrapText('Unit of 10+ Models', 11, countCharacters), ['Unit of 10+', 'Models']);
	});

	test('wrapText breaks a word that is wider than a whole line, as the page does', () => {
		assert.deepEqual(wrapText('My Supercalifragilistic card', 8, countCharacters), ['My', 'Supercal', 'ifragili', 'stic', 'card']);
	});

	test('wrapText never splits an emoji in half', () => {
		assert.deepEqual(wrapText('🎨🎨🎨', 2, countCharacters), ['🎨', '🎨', '🎨']);
	});

	test('wrapText puts at least one character on each line, however narrow it is', () => {
		assert.deepEqual(wrapText('abc', 0.5, countCharacters), ['a', 'b', 'c']);
	});

	test('wrapText treats several spaces as one, as the page does', () => {
		assert.deepEqual(wrapText('  Any   Model ', 20, countCharacters), ['Any Model']);
	});
});

describe('fitText', () => {
	test('fitText uses the largest size when the text fits', () => {
		const fitted = fitText('Any Model', { height: 400, maxFontSize: 60, minFontSize: 20, width: 400 }, measureText);

		assert.deepEqual(fitted, { fontSize: 60, lines: ['Any Model'] });
	});

	test('fitText shrinks text until its lines fit the height', () => {
		const { fontSize, lines } = fitText('one two three four', { height: 100, maxFontSize: 60, minFontSize: 20, width: 200 }, measureText);

		assert.ok(fontSize < 60);
		assert.ok(lines.length * fontSize * 1.2 <= 100);
	});

	test('fitText shrinks a long word rather than breaking it', () => {
		const { fontSize, lines } = fitText('Character', { height: 400, maxFontSize: 60, minFontSize: 20, width: 200 }, measureText);

		assert.equal(fontSize, 44);
		assert.deepEqual(lines, ['Character']);
	});

	test('fitText stops at the smallest size, so text never becomes too small to read', () => {
		const { fontSize, lines } = fitText('a'.repeat(100), { height: 50, maxFontSize: 60, minFontSize: 20, width: 200 }, measureText);

		assert.equal(fontSize, 20);
		assert.equal(lines.length, 5);
	});
});

describe('containBox', () => {
	const box = { height: 200, left: 10, top: 20, width: 200 };

	test('containBox centres a wide image between the top and bottom', () => {
		assert.deepEqual(containBox({ height: 100, width: 400 }, box), { height: 50, left: 10, top: 95, width: 200 });
	});

	test('containBox centres a tall image between the sides', () => {
		assert.deepEqual(containBox({ height: 400, width: 100 }, box), { height: 200, left: 85, top: 20, width: 50 });
	});

	test('containBox enlarges a small image, as the page does', () => {
		assert.deepEqual(containBox({ height: 10, width: 10 }, box), box);
	});
});

describe('layoutCard', () => {
	test('the image is 2,400 pixels wide, so it is sharp when printed', () => {
		assert.equal(IMAGE_WIDTH_PX, 2400);
		assert.equal(layout().width, 2400);
	});

	test('the squares make a 5 by 5 grid in reading order', () => {
		const { squares } = layout();

		assert.equal(new Set(squares.map(({ box }) => box.left)).size, 5);
		assert.equal(new Set(squares.map(({ box }) => box.top)).size, 5);
		assert.ok(squares[1].box.left > squares[0].box.left);
		assert.equal(squares[1].box.top, squares[0].box.top);
		assert.ok(squares[5].box.top > squares[0].box.top);
		assert.equal(squares[5].box.left, squares[0].box.left);
	});

	test('every square is square and the same size', () => {
		const sizes = layout().squares.flatMap(({ box }) => [box.height, box.width]);

		assert.equal(new Set(sizes).size, 1);
	});

	test('the grid fills the width between equal margins', () => {
		const { squares, width } = layout();
		const { left } = squares[0].box;

		assert.equal(width - (squares[4].box.left + squares[4].box.width), left);
	});

	test('the space under the grid matches the margins at the sides', () => {
		const { height, squares } = layout();
		const last = squares[24].box;

		assert.equal(height - (last.top + last.height), squares[0].box.left);
	});

	for (const watermarkSize of [20, 80, 100]) {
		test(`a watermark of size ${watermarkSize} is fitted into the middle ${watermarkSize}% of the grid`, () => {
			const { squares, watermarkBox } = layout({ watermarkSize });
			const gridWidth = squares[4].box.left + squares[4].box.width - squares[0].box.left;
			const space = gridWidth * ((100 - watermarkSize) / 200);

			assert.equal(Math.round(watermarkBox.width), Math.round(gridWidth * (watermarkSize / 100)));
			assert.equal(Math.round(watermarkBox.height), Math.round(watermarkBox.width));
			assert.equal(Math.round(watermarkBox.left - squares[0].box.left), Math.round(space));
			assert.equal(Math.round(watermarkBox.top - squares[0].box.top), Math.round(space));
		});
	}

	test('the title, then the name, then the grid run down the image without overlapping', () => {
		const { name, squares, title } = layout({ name: 'Pile of shame' });

		assert.ok(title.lines[0].y < name.lines[0].y);
		assert.ok(name.lines[0].y + (name.fontSize / 2) < squares[0].box.top);
	});

	test('a card with no name leaves no space for one', () => {
		const withoutName = layout();

		assert.equal(withoutName.name, null);
		assert.ok(withoutName.height < layout({ name: 'Pile of shame' }).height);
	});

	test('a title too long for one line wraps and stays inside the image', () => {
		const { squares, title } = layout({ title: `${'W'.repeat(60)} 2027` });
		const last = title.lines.at(-1);

		assert.ok(title.lines.length > 1);
		title.lines.forEach(({ text }) => assert.ok(measureText(text, title.fontSize) <= 2400));
		assert.ok(last.y + (title.fontSize / 2) < squares[0].box.top);
	});

	test('goals are centred in their square and stay inside it', () => {
		const [{ box, goal }] = layout().squares;
		const ys = goal.lines.map(({ y }) => y);

		goal.lines.forEach(({ text, x }) => {
			assert.equal(x, box.left + (box.width / 2));
			assert.ok(measureText(text, goal.fontSize) < box.width);
		});
		assert.equal((Math.min(...ys) + Math.max(...ys)) / 2, box.top + (box.height / 2));
	});

	test('every default goal is large enough to read when the image is shown 1,080 pixels wide', () => {
		const { fontSize } = layout().squares[0].goal;

		assert.ok(fontSize * (1080 / 2400) >= 24);
	});

	test('a square that is not complete has no date banner', () => {
		assert.equal(layout().squares[0].banner, null);
	});

	test('a completed square has its date in a banner along the bottom', () => {
		const { banner, inner } = layout({ dateText: 'Mar 10, 2027' }).squares[0];

		assert.deepEqual(banner.date.lines.map(({ text }) => text), ['Mar 10, 2027']);
		assert.equal(banner.box.top + banner.box.height, inner.top + inner.height);
		assert.equal(banner.box.width, inner.width);
	});

	test('the goal on a completed square moves up to clear the date banner', () => {
		const { banner, goal } = layout({ dateText: 'Mar 10, 2027' }).squares[0];

		assert.ok(goal.lines.at(-1).y + (goal.fontSize / 2) <= banner.box.top);
	});
});

describe('layoutCard for larger grids', () => {
	for (const size of [7, 9]) {
		const { height, squares, width } = layout({ dateText: 'Mar 10, 2027', size });
		const [{ box: first }] = squares;

		test(`a ${size} by ${size} card has ${size} rows of ${size} squares in reading order`, () => {
			assert.equal(new Set(squares.map(({ box }) => Math.round(box.left))).size, size);
			assert.equal(new Set(squares.map(({ box }) => Math.round(box.top))).size, size);
			assert.equal(squares[size - 1].box.top, first.top);
			assert.ok(squares[size].box.top > first.top);
			assert.equal(squares[size].box.left, first.left);
		});

		test(`a ${size} by ${size} grid fills the image between equal margins`, () => {
			const { box: last } = squares.at(-1);

			assert.equal(width, IMAGE_WIDTH_PX);
			assert.equal(Math.round(width - (last.left + last.width)), first.left);
			assert.equal(Math.round(height - (last.top + last.height)), first.left);
		});

		test(`every default goal fits its square on a ${size} by ${size} card, above the date banner`, () => {
			for (const { text } of DEFAULT_GOALS) {
				const [{ banner, goal, inner }] = layout({ dateText: 'Mar 10, 2027', goal: text, size }).squares;
				const halfLine = goal.fontSize * 0.6;

				assert.ok(goal.lines[0].y - halfLine >= inner.top, text);
				assert.ok(goal.lines.at(-1).y + halfLine <= banner.box.top, text);
				goal.lines.forEach((line) => assert.ok(measureText(line.text, goal.fontSize) <= inner.width, text));
				assert.ok(goal.lines.every((line) => text.split(' ').includes(line.text.split(' ')[0])), `${text} has a broken word`);
			}
		});

		test(`the date fits its banner on one line on a ${size} by ${size} card`, () => {
			assert.deepEqual(squares[0].banner.date.lines.map(({ text }) => text), ['Mar 10, 2027']);
		});
	}
});

describe('photoBox', () => {
	const square = layout({ dateText: 'Mar 10, 2027' }).squares[0];

	test('a square photo fills the whole square, behind the date banner', () => {
		assert.deepEqual(photoBox(square, { height: 1000, width: 1000 }), square.inner);
	});

	test('a photo kept whole sits above the date banner, so none of it is hidden', () => {
		const box = photoBox(square, { height: 1000, width: 500 });

		assert.equal(box.top, square.inner.top);
		assert.equal(box.top + box.height, square.banner.box.top);
		assert.equal(box.height / box.width, 2);
	});
});

describe('matching the page', () => {
	test('the cross is as see-through as on the page', () => {
		assert.equal(CROSS_OPACITY, readOpacity('square/square.css'));
	});

	test('the cross is as thick as on the page', () => {
		const css = readCss('square/square.css');
		const before = readRem(css, /--cross-edge:\s*calc\(50% - ([\d.]+)rem\)/);
		const after = readRem(css, /--cross-far-edge:\s*calc\(50% \+ ([\d.]+)rem\)/);

		assert.equal(CROSS_WIDTH, toImagePixels(before + after));
	});

	test('the goal on a crossed-off square has the same outline as on the page', () => {
		const [, shadows] = readRule(readCss('square/square.css'), '.square-button[data-mark=\'cross\'] .card-square-goal').match(/text-shadow:([^;]*);/);
		const offsets = [...shadows.matchAll(/(-?[\d.]+)(?:rem)? (-?[\d.]+)(?:rem)? 0 var\(--colour-surface\)/g)].map(([, right, down]) => [Number(right), Number(down)]);
		const distance = Math.max(...offsets.flat());

		assert.equal(OUTLINE_WIDTH, toImagePixels(distance));
		assert.deepEqual(OUTLINE_DIRECTIONS, offsets.map((offset) => offset.map((value) => value / distance)));
	});

	test('the corners are as round as on the page', () => {
		assert.equal(CORNER_RADIUS, toImagePixels(readRem(readRule(readCss('card/card.css'), '.card-square'), /border-radius:\s*([\d.]+)rem/)));
		assert.equal(INNER_CORNER_RADIUS, toImagePixels(readRem(readRule(readCss('square/square.css'), '.square-photo'), /border-radius:\s*([\d.]+)rem/)));
	});

	test('the border is as thick as on the page', () => {
		const { box, inner } = layout().squares[0];

		assert.equal(inner.left - box.left, toImagePixels(readRem(readRule(readCss('card/card.css'), '.card-square'), /border:\s*([\d.]+)rem/)));
	});

	test('the date banner is as high as on the page', () => {
		const rule = readRule(readCss('square/square.css'), '.square-date-banner');
		const textHeight = readRem(rule, /font-size:\s*var\(--square-date-font-size, ([\d.]+)rem\)/) * readRem(rule, /line-height:\s*([\d.]+);/);
		const { banner } = layout({ dateText: 'Mar 10, 2027' }).squares[0];

		assert.equal(banner.box.height, toImagePixels(textHeight + (2 * readRem(rule, /padding:\s*([\d.]+)rem 0;/))));
	});
});

/**
 * Measures text by its number of characters, so a test can give a width in characters. An emoji counts as two.
 * @param {string} text - The text.
 * @returns {number} Its length.
 */
function countCharacters(text) {
	return text.length;
}

/**
 * Lays out a card with the same goal in every square.
 * @param {object} [details] - What is different about this card.
 * @param {string|null} [details.dateText] - The date on every square, or null when none is complete.
 * @param {string} [details.goal] - The goal in every square.
 * @param {string} [details.name] - The card's name.
 * @param {number} [details.size] - The number of squares along each side.
 * @param {string} [details.title] - The card's title with its year.
 * @param {number} [details.watermarkSize] - The watermark's size, as a percentage of the grid.
 * @returns {import('../../../src/download/card-image-layout.js').CardLayout} The layout.
 */
function layout({ dateText = null, goal = GOAL, name, size = 5, title = 'My Models 2027', watermarkSize = 80 } = {}) {
	const squares = Array.from({ length: size * size }, () => ({ dateText, goal }));

	return layoutCard({ name, squares, title, watermarkSize }, { heading: measureText, text: measureText });
}

/**
 * Measures text as if every character were half as wide as the font size.
 * @param {string} text - The text.
 * @param {number} fontSize - The font size.
 * @returns {number} Its width.
 */
function measureText(text, fontSize) {
	return text.length * fontSize * 0.5;
}

/**
 * Reads a style sheet, without its comments.
 * @param {string} path - The style sheet, inside src.
 * @returns {string} Its rules.
 */
function readCss(path) {
	return readFileSync(new URL(`../../../src/${path}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replaceAll('\r\n', '\n');
}

/**
 * Reads the opacity a style sheet gives the one see-through thing it draws.
 * @param {string} path - The style sheet, inside src.
 * @returns {number} The opacity, from 0 to 1.
 */
function readOpacity(path) {
	return Number(readCss(path).match(/^\s*opacity:\s*([\d.]+);/m)[1]);
}

/**
 * Reads a number, such as a size in rem, from some CSS.
 * @param {string} css - The CSS.
 * @param {RegExp} pattern - Matches the number as its first group.
 * @returns {number} The number.
 */
function readRem(css, pattern) {
	const [, number] = css.match(pattern) ?? [];

	assert.ok(number, `no match for ${pattern}`);

	return Number(number);
}

/**
 * Reads the first rule with exactly one selector.
 * @param {string} css - The style sheet, from readCss.
 * @param {string} selector - The selector.
 * @returns {string} What is between the rule's braces.
 */
function readRule(css, selector) {
	const start = css.indexOf(`\n${selector} {`);

	assert.ok(start >= 0, `no rule for ${selector}`);

	return css.slice(start, css.indexOf('}', start));
}

/**
 * Turns a size on a desktop page into the size it should have in the image, where everything is enlarged by as much as
 * the squares are.
 * @param {number} rem - The size in rem.
 * @returns {number} The size in whole pixels.
 */
function toImagePixels(rem) {
	const css = readCss('card/card.css');
	const boardWidth = readRem(readRule(css, '.bingo-card-board'), /max-width:\s*([\d.]+)rem/);
	// The last gap in the file is the one for desktops.
	const gap = Number([...css.matchAll(/\bgap:\s*([\d.]+)rem/g)].at(-1)[1]);
	const squareWidth = (boardWidth - (4 * gap)) / 5;

	return Math.round(rem * (layout().squares[0].box.width / squareWidth));
}
