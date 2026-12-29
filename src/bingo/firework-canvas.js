/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        firework-canvas.js
 * Description: Plays a firework display on a canvas that covers the screen.
 *
 * This file is part of Hobby Bingo.
 */

import { readColour } from '../shared/theme-colour.js';
import { streaksAt } from './firework-show.js';

// Sharper than this makes no difference anyone can see on moving sparks, and takes phones longer to draw.
const MAX_PIXEL_RATIO = 2;

/**
 * Draws one moment of a display.
 * @param {HTMLCanvasElement} canvasEl - The canvas.
 * @param {import('./firework-show.js').Streak[]} streaks - What to draw.
 * @param {Map<string, string>} colours - The colour to draw for each colour name.
 */
function drawStreaks(canvasEl, streaks, colours) {
	const context = canvasEl.getContext('2d');
	const pixelRatio = Math.min(globalThis.devicePixelRatio, MAX_PIXEL_RATIO);

	// Setting the size also clears the canvas, and follows a phone being turned on its side.
	canvasEl.width = canvasEl.clientWidth * pixelRatio;
	canvasEl.height = canvasEl.clientHeight * pixelRatio;
	context.scale(pixelRatio, pixelRatio);
	context.lineCap = 'round';

	streaks.forEach(({ colour, fromX, fromY, opacity, toX, toY, width }) => {
		context.globalAlpha = opacity;
		context.lineWidth = width;
		context.strokeStyle = colours.get(colour);
		context.beginPath();
		context.moveTo(fromX, fromY);
		context.lineTo(toX, toY);
		context.stroke();
	});
}

/**
 * Plays a display once, then hides the canvas.
 * @param {HTMLCanvasElement} canvasEl - The canvas, which is hidden while nothing plays.
 * @param {import('./firework-show.js').FireworkShow} show - The display.
 * @returns {function(): void} Stops the display early. It does nothing once the display is over.
 */
export function playFireworks(canvasEl, show) {
	const names = new Set(show.fireworks.flatMap(({ sparks }) => sparks.map(({ colour }) => colour)));
	const colours = new Map([...names].map((name) => [name, readColour(`--colour-firework-${name}`)]));
	let frame;
	let startTime = null;

	const drawFrame = (time) => {
		startTime ??= time;

		const elapsedMs = time - startTime;

		if (elapsedMs >= show.durationMs) {
			canvasEl.hidden = true;
			return;
		}

		drawStreaks(canvasEl, streaksAt(show, elapsedMs, { height: canvasEl.clientHeight, width: canvasEl.clientWidth }), colours);
		frame = requestAnimationFrame(drawFrame);
	};

	canvasEl.hidden = false;
	frame = requestAnimationFrame(drawFrame);

	return () => {
		cancelAnimationFrame(frame);
		canvasEl.hidden = true;
	};
}
