/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        home-screen.js
 * Description: Decides when to suggest adding the app to an iPhone or iPad Home Screen, where Safari keeps its data (FR-50).
 *
 * This file is part of Hobby Bingo.
 */

import { isAppleMobile } from '../shared/apple-mobile.js';

/**
 * What the app knows about the browser it is running in.
 * @typedef {object} BrowserDetails
 * @property {boolean} isHidden - Whether the user has hidden the suggestion on this device.
 * @property {boolean} isStandalone - Whether the app was opened from the Home Screen.
 * @property {number} maxTouchPoints - How many touches the screen takes at once, 0 without a touch screen.
 * @property {string} userAgent - The browser's user agent text.
 */

/**
 * Tells whether to suggest adding the app to the Home Screen. Safari can delete a site's data after seven days without
 * a visit, and is more likely to keep it for an app on the Home Screen, so the suggestion is for iPhones and iPads
 * that have not added the app yet.
 * @param {BrowserDetails} details - The browser.
 * @returns {boolean} True when the suggestion should show.
 */
export function shouldOfferHomeScreen({ isHidden, isStandalone, maxTouchPoints, userAgent }) {
	if (isHidden || isStandalone) {
		return false;
	}

	return isAppleMobile({ maxTouchPoints, userAgent });
}
