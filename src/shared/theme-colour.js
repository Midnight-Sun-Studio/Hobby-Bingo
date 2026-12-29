/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme-colour.js
 * Description: Reads one of the theme's colours, for drawing on a canvas.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Reads one of the theme's colours as the page is showing it now. A canvas does not understand CSS variables or
 * light-dark(), so the browser works the colour out on an element.
 * @param {string} variable - The colour's CSS variable.
 * @returns {string} The colour, in a form a canvas understands.
 */
export function readColour(variable) {
	// A new element each time, because changing the colour of one already on the page can start a transition, and the
	// colour read would then be the old one.
	const probeEl = document.createElement('span');

	probeEl.style.color = `var(${variable})`;
	document.body.append(probeEl);

	const { color } = getComputedStyle(probeEl);

	probeEl.remove();
	return color;
}
