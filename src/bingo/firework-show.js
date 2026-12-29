/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        firework-show.js
 * Description: Plans a firework display for a bingo, and works out where its rockets and sparks are at any moment.
 *
 * This file is part of Hobby Bingo.
 */

import { listLines } from './bingo-lines.js';

// Fireworks burst one at a time, about two a second. More than three flashes a second can cause seizures (WCAG 2.3.1).
const BURST_GAP_MS = 450;
// How long a burst takes to spread, fall and fade.
const BURST_MS = 1600;
// How many colours each firework mixes for a full card. Times FULL_CARD_FIREWORKS, it must cover all 20 lines of a 9x9 card.
const COLOURS_PER_FULL_CARD_FIREWORK = 3;
// How far a spark falls while a burst lasts. This and the sizes below are shares of the screen's shorter side.
const FALL = 0.16;
const FULL_CARD_FIREWORKS = 16;
const LINE_FIREWORKS = 7;
// The farthest a spark flies.
const REACH = 0.36;
// How long a rocket takes to climb to where it bursts.
const RISE_MS = 700;
const ROCKET_WIDTH = 0.007;
const SPARK_WIDTH = 0.006;
const SPARKS = 54;
// How far behind a spark or rocket the end of its tail is.
const TAIL_MS = 90;

/**
 * One spark of a burst.
 * @typedef {object} Spark
 * @property {string} colour - Its colour's name, such as row-3. The theme has a --colour-firework- variable for each.
 * @property {number} dx - How far right it flies in all, as a share of the screen's shorter side.
 * @property {number} dy - How far down it flies in all, before falling, as a share of the screen's shorter side.
 */

/**
 * One firework: a rocket that climbs and bursts.
 * @typedef {object} Firework
 * @property {number} burstAtMs - When it bursts, counting from the start of the display.
 * @property {Spark[]} sparks - The sparks of its burst.
 * @property {number} x - Where it bursts, as a share of the screen's width from the left.
 * @property {number} y - Where it bursts, as a share of the screen's height from the top.
 */

/**
 * A firework display.
 * @typedef {object} FireworkShow
 * @property {number} durationMs - How long it lasts.
 * @property {Firework[]} fireworks - The fireworks, in the order they burst.
 */

/**
 * A line of light to draw: a spark or rocket and its tail.
 * @typedef {object} Streak
 * @property {string} colour - Its colour's name, as for a Spark.
 * @property {number} fromX - Where the tail ends, in pixels from the left.
 * @property {number} fromY - Where the tail ends, in pixels from the top.
 * @property {number} opacity - How solid it is, from 0 to 1.
 * @property {number} toX - Where the light is, in pixels from the left.
 * @property {number} toY - Where the light is, in pixels from the top.
 * @property {number} width - How thick it is, in pixels.
 */

/**
 * Lists the streaks of a burst.
 * @param {Firework} firework - The firework.
 * @param {number} ageMs - The time since it burst.
 * @param {{height: number, width: number}} size - The screen's size in pixels.
 * @returns {Streak[]} One streak for each spark.
 */
function burstStreaks({ sparks, x, y }, ageMs, size) {
	const scale = Math.min(size.height, size.width);
	const age = ageMs / BURST_MS;
	const tailAge = Math.max(0, ageMs - TAIL_MS) / BURST_MS;
	// Sparks leave fast and slow down, while they fall faster and faster.
	const place = ({ dx, dy }, time) => {
		const spread = 1 - ((1 - time) ** 3);

		return [(x * size.width) + (dx * spread * scale), (y * size.height) + (((dy * spread) + (FALL * time * time)) * scale)];
	};

	return sparks.map((spark) => {
		const [fromX, fromY] = place(spark, tailAge);
		const [toX, toY] = place(spark, age);

		return { colour: spark.colour, fromX, fromY, opacity: 1 - (age * age), toX, toY, width: SPARK_WIDTH * scale };
	});
}

/**
 * Chooses the colours of each firework: the completed line's own colour, taking turns when there are several lines, or for
 * a full card a mix that works through the colours of all its lines.
 * @param {import('./bingo-lines.js').Bingo} bingo - What was completed.
 * @returns {string[][]} The names of the colours in each firework.
 */
function chooseColours({ gridSize, isFullCard, lines }) {
	if (!isFullCard) {
		return Array.from({ length: LINE_FIREWORKS }, (_, index) => [colourOf(lines[index % lines.length])]);
	}

	const colours = listLines(gridSize).map(colourOf);

	return Array.from({ length: FULL_CARD_FIREWORKS }, (_, index) => Array.from({ length: COLOURS_PER_FULL_CARD_FIREWORK }, (_unused, step) =>
		colours[((index * COLOURS_PER_FULL_CARD_FIREWORK) + step) % colours.length]));
}

/**
 * Names the colour that belongs to a line. It is the same on every size of card.
 * @param {import('./bingo-lines.js').BingoLine} line - The line.
 * @returns {string} The name, such as row-3.
 */
function colourOf({ kind, number }) {
	return `${kind}-${number}`;
}

/**
 * Plans the fireworks for a bingo: in the colour of each completed line, or longer and in the colours of
 * every line for a full card.
 * @param {import('./bingo-lines.js').Bingo} bingo - What was completed. There must be at least one line.
 * @param {function(): number} [random] - Gives numbers from 0 up to, but not including, 1. Defaults to Math.random.
 * @returns {FireworkShow} The display.
 */
export function planFireworks(bingo, random = Math.random) {
	const fireworks = chooseColours(bingo).map((colours, index) => ({
		burstAtMs: RISE_MS + (index * BURST_GAP_MS),
		sparks: planSparks(colours, random),
		// Left and right take turns, so two bursts in a row do not cover each other.
		x: (index % 2 === 0 ? 0.15 : 0.5) + (random() * 0.35),
		y: 0.15 + (random() * 0.35),
	}));

	return { durationMs: fireworks.at(-1).burstAtMs + BURST_MS, fireworks };
}

/**
 * Plans the sparks of one burst: evenly round a circle, each flying a different distance so the burst looks solid.
 * @param {string[]} colours - The names of the colours to share between them.
 * @param {function(): number} random - Gives numbers from 0 up to, but not including, 1.
 * @returns {Spark[]} The sparks.
 */
function planSparks(colours, random) {
	return Array.from({ length: SPARKS }, (_, index) => {
		const angle = (index / SPARKS) * 2 * Math.PI;
		const distance = REACH * (0.35 + (random() * 0.65));

		return { colour: colours[index % colours.length], dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance };
	});
}

/**
 * Gives the streak of a rocket on its way up.
 * @param {Firework} firework - The firework.
 * @param {number} ageMs - The time since it was launched.
 * @param {{height: number, width: number}} size - The screen's size in pixels.
 * @returns {Streak} The streak.
 */
function rocketStreak({ sparks, x, y }, ageMs, size) {
	// The rocket slows as it nears the place where it bursts.
	const heightAt = (time) => size.height * (y + ((1 - y) * ((1 - (Math.max(0, time) / RISE_MS)) ** 2)));
	const across = x * size.width;

	return {
		colour: sparks[0].colour,
		fromX: across,
		fromY: heightAt(ageMs - TAIL_MS),
		opacity: 1,
		toX: across,
		toY: heightAt(ageMs),
		width: ROCKET_WIDTH * Math.min(size.height, size.width),
	};
}

/**
 * Works out everything to draw at one moment of a display.
 * @param {FireworkShow} show - The display.
 * @param {number} elapsedMs - The time since it started.
 * @param {{height: number, width: number}} size - The screen's size in pixels.
 * @returns {Streak[]} The streaks. There are none once the display is over.
 */
export function streaksAt({ fireworks }, elapsedMs, size) {
	return fireworks.flatMap((firework) => {
		const ageMs = elapsedMs - firework.burstAtMs;

		if (ageMs < -RISE_MS || ageMs >= BURST_MS) {
			return [];
		}

		return ageMs < 0 ? [rocketStreak(firework, ageMs + RISE_MS, size)] : burstStreaks(firework, ageMs, size);
	});
}
