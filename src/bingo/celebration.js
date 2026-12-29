/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        celebration.js
 * Description: Celebrates a bingo with a message and fireworks, which the user can end early.
 *
 * This file is part of Hobby Bingo.
 */

import { bingoMessage } from './bingo-message.js';
import { playFireworks } from './firework-canvas.js';
import { planFireworks } from './firework-show.js';

// How long the message stays, which is longer than any display.
const MESSAGE_MS = 12000;

/**
 * Starts the celebrations (FR-35). The message says which lines were completed, so the colours of the fireworks are never
 * the only sign. People whose device asks for less motion get the message alone.
 * @param {HTMLElement} sectionEl - The part of the page that holds the fireworks and the message.
 * @returns {{celebrate: function(import('./bingo-lines.js').Bingo): void, end: function(): void}} celebrate shows a
 *     celebration, in place of any still showing, and end takes it away early.
 */
export function startCelebrations(sectionEl) {
	const canvasEl = sectionEl.querySelector('.celebration-fireworks');
	const closeEl = sectionEl.querySelector('.celebration-close');
	const textEl = sectionEl.querySelector('.celebration-text');
	let focusBeforeEl = null;
	let messageTimer;
	let stopFireworks = () => {};

	const end = () => {
		clearTimeout(messageTimer);
		stopFireworks();

		// Hiding a button that has focus would send keyboard users back to the top of the page.
		if (document.activeElement === closeEl) {
			focusBeforeEl?.focus({ preventScroll: true });
		}

		textEl.textContent = '';
		closeEl.hidden = true;
	};

	closeEl.addEventListener('click', () => {
		// Safari does not focus a button when it is clicked, and takes focus off the square instead.
		closeEl.focus();
		end();
	});
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			end();
		}
	});

	const celebrate = (bingo) => {
		end();
		// The square's dialog closes just after its change is saved. Screen readers ignore the page behind an open dialog, so
		// the message waits until the dialog has gone, and focus is back on the square.
		messageTimer = setTimeout(() => {
			focusBeforeEl = document.activeElement;
			textEl.textContent = bingoMessage(bingo);
			closeEl.hidden = false;
			messageTimer = setTimeout(end, MESSAGE_MS);

			if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
				stopFireworks = playFireworks(canvasEl, planFireworks(bingo));
			}
		}, 0);
	};

	return { celebrate, end };
}
