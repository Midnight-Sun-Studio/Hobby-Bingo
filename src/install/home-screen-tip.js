/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        home-screen-tip.js
 * Description: Shows iPhone and iPad users how to add the app to the Home Screen, until they hide the tip (FR-50).
 *
 * This file is part of Hobby Bingo.
 */

import { hasHiddenPrompt, hidePrompt } from '../storage/prompt-storage.js';
import { shouldOfferHomeScreen } from './home-screen.js';

const PROMPT_NAME = 'home-screen';

/**
 * Shows the Home Screen tip when it suits this device, and hides it for good when the user asks.
 * @param {HTMLElement} tipEl - The tip's section, hidden to begin with. It holds a button that hides it.
 */
export function startHomeScreenTip(tipEl) {
	tipEl.hidden = !shouldOfferHomeScreen({
		isHidden: hasHiddenPrompt(PROMPT_NAME),
		isStandalone: isOpenFromHomeScreen(),
		maxTouchPoints: globalThis.navigator.maxTouchPoints ?? 0,
		userAgent: globalThis.navigator.userAgent,
	});

	tipEl.querySelector('.home-screen-tip-hide').addEventListener('click', () => {
		// If the browser blocks storage the tip shows again next time, which is the best it can do.
		hidePrompt(PROMPT_NAME);
		tipEl.hidden = true;
	});
}

/**
 * Tells whether the app was opened from the Home Screen rather than in the browser.
 * @returns {boolean} True when it runs on its own, without the browser's address bar.
 */
function isOpenFromHomeScreen() {
	// Safari on iPhone and iPad reports this with navigator.standalone. Other browsers use the display-mode media query.
	return globalThis.navigator.standalone === true || globalThis.matchMedia('(display-mode: standalone)').matches;
}
