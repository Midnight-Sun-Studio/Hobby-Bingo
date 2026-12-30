/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        apple-mobile.js
 * Description: Tells iPhones and iPads from other devices.
 *
 * This file is part of Hobby Bingo.
 */

// Every browser on an iPhone or iPod touch names it. Older iPads name themselves too.
const APPLE_MOBILE = /\b(?:iPhone|iPod|iPad)\b/;
// iPads ask for desktop sites by default, so they name a Mac. Macs have no touch screen, so touch tells them apart.
const MAC = /\bMacintosh\b/;

/**
 * Tells whether the app is running on an iPhone, iPod touch or iPad, in any browser.
 * @param {{maxTouchPoints?: number, userAgent: string}} navigator - The browser's navigator, or the same details from it.
 * @returns {boolean} True on one of those devices.
 */
export function isAppleMobile({ maxTouchPoints = 0, userAgent }) {
	return APPLE_MOBILE.test(userAgent) || (MAC.test(userAgent) && maxTouchPoints > 1);
}
