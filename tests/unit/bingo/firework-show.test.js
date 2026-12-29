/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        firework-show.test.js
 * Description: Unit tests for planning a firework display and working out where its sparks are.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { planFireworks, streaksAt } from '../../../src/bingo/firework-show.js';
import { GRID_SIZES } from '../../../src/card/grid-size.js';

const COLUMN = { kind: 'column', number: 2 };
const DIAGONAL = { kind: 'diagonal', number: 1 };
const FULL_CARD = { gridSize: 5, isFullCard: true, lines: [{ kind: 'row', number: 1 }, COLUMN] };
const OTHER_ROW = { kind: 'row', number: 4 };
const ROW = { kind: 'row', number: 3 };
const SIZE = { height: 800, width: 400 };

describe('planFireworks', () => {
	for (const size of GRID_SIZES) {
		test(`planFireworks gives every row, column and diagonal of a ${size} by ${size} card a colour of its own`, () => {
			const colours = linesOf(size).map((line) => coloursIn(planLines([line])));

			assert.ok(colours.every((names) => names.length === 1), 'a line has more than one colour');
			assert.equal(new Set(colours.flat()).size, (size * 2) + 2);
		});

		test(`planFireworks uses the colours of every line for a full ${size} by ${size} card`, () => {
			const lineColours = linesOf(size).flatMap((line) => coloursIn(planLines([line])));

			assert.deepEqual(coloursIn(plan({ ...FULL_CARD, gridSize: size })), lineColours.sort());
		});
	}

	test('planFireworks gives a line the same colour on every size of card', () => {
		const colours = GRID_SIZES.map((gridSize) => coloursIn(plan({ gridSize, isFullCard: false, lines: [ROW] })));

		assert.deepEqual(colours, GRID_SIZES.map(() => ['row-3']));
	});

	test('planFireworks shows the colour of every line completed at once', () => {
		assert.deepEqual(coloursIn(planLines([ROW, OTHER_ROW, COLUMN, DIAGONAL])), ['column-2', 'diagonal-1', 'row-3', 'row-4']);
	});

	test('planFireworks gives each firework one colour when lines are completed', () => {
		const { fireworks } = planLines([ROW, COLUMN]);

		assert.ok(fireworks.every((firework) => coloursIn({ fireworks: [firework] }).length === 1));
	});

	test('planFireworks makes every firework multi-coloured for a full card', () => {
		const { fireworks } = plan(FULL_CARD);

		assert.ok(fireworks.every((firework) => coloursIn({ fireworks: [firework] }).length > 1));
	});

	test('planFireworks gives a full card a longer display than a line', () => {
		assert.ok(plan(FULL_CARD).durationMs > planLines([ROW]).durationMs);
	});

	test('planFireworks ends a display for a line within five seconds', () => {
		assert.ok(planLines([ROW]).durationMs <= 5000);
	});

	test('planFireworks never bursts more than three fireworks in a second, so the display does not flash', () => {
		const times = plan(FULL_CARD).fireworks.map(({ burstAtMs }) => burstAtMs);
		const mostInASecond = Math.max(...times.map((start) => times.filter((time) => time >= start && time < start + 1000).length));

		assert.ok(mostInASecond <= 3, `${mostInASecond} fireworks burst within a second`);
	});

	test('planFireworks keeps every burst in the upper part of the screen, whatever the random numbers', () => {
		for (const random of [() => 0, () => 0.999]) {
			for (const { x, y } of planFireworks(FULL_CARD, random).fireworks) {
				assert.ok(x > 0 && x < 1, `x is ${x}`);
				assert.ok(y > 0 && y < 0.6, `y is ${y}`);
			}
		}
	});
});

describe('streaksAt', () => {
	const show = planLines([ROW]);
	const [first] = show.fireworks;

	test('streaksAt shows one rocket climbing from the bottom before the first burst', () => {
		const [early, later] = [100, 400].map((time) => streaksAt(show, time, SIZE));

		assert.equal(early.length, 1);
		assert.ok(early[0].toY > later[0].toY, 'the rocket does not climb');
		assert.ok(early[0].fromY >= early[0].toY, 'the rocket\'s tail is not below it');
	});

	test('streaksAt starts a burst where the firework is', () => {
		const streaks = streaksAt({ ...show, fireworks: [first] }, first.burstAtMs, SIZE);

		assert.equal(streaks.length, first.sparks.length);
		assert.ok(streaks.every(({ toX, toY }) => toX === first.x * SIZE.width && toY === first.y * SIZE.height));
	});

	test('streaksAt spreads a burst out and fades it', () => {
		const [early, later] = [200, 1200].map((time) => streaksAt({ ...show, fireworks: [first] }, first.burstAtMs + time, SIZE));

		assert.ok(widthOf(later) > widthOf(early));
		assert.ok(later[0].opacity < early[0].opacity);
	});

	test('streaksAt keeps every opacity from 0 to 1 for the whole display', () => {
		for (let time = 0; time <= show.durationMs; time += 50) {
			assert.ok(streaksAt(show, time, SIZE).every(({ opacity }) => opacity >= 0 && opacity <= 1), `at ${time} ms`);
		}
	});

	test('streaksAt shows nothing once the display is over', () => {
		assert.deepEqual(streaksAt(show, show.durationMs, SIZE), []);
	});
});

/**
 * Lists the colours a display uses.
 * @param {{fireworks: object[]}} show - The display.
 * @returns {string[]} Each colour's name once, in alphabetical order.
 */
function coloursIn({ fireworks }) {
	return [...new Set(fireworks.flatMap(({ sparks }) => sparks.map(({ colour }) => colour)))].sort();
}

/**
 * Lists every line of a card.
 * @param {number} size - The number of squares along each side.
 * @returns {object[]} The lines.
 */
function linesOf(size) {
	const numbers = Array.from({ length: size }, (_, index) => index + 1);

	return [...['row', 'column'].flatMap((kind) => numbers.map((number) => ({ kind, number }))), DIAGONAL, { kind: 'diagonal', number: 2 }];
}

/**
 * Plans a display with the same random number every time.
 * @param {object} bingo - What was completed.
 * @returns {object} The display.
 */
function plan(bingo) {
	return planFireworks(bingo, () => 0.5);
}

/**
 * Plans a display for some lines on a card that is not full.
 * @param {object[]} lines - The completed lines.
 * @returns {object} The display.
 */
function planLines(lines) {
	return plan({ gridSize: 5, isFullCard: false, lines });
}

/**
 * Measures how far apart the sparks are from left to right.
 * @param {object[]} streaks - The streaks.
 * @returns {number} The distance in pixels.
 */
function widthOf(streaks) {
	const places = streaks.map(({ toX }) => toX);

	return Math.max(...places) - Math.min(...places);
}
