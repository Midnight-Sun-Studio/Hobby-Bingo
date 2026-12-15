/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        press.js
 * Description: Shared browser test helper that presses a control the way the user would: a tap or a click.
 *
 * This file is part of Hobby Bingo.
 */

import { test } from '@playwright/test';

/**
 * Presses a control the way the user would: a tap on touch screens and a click elsewhere.
 * @param {import('@playwright/test').Locator} locator - The control to press.
 * @returns {Promise<void>} Resolves once the control has been pressed.
 */
export async function press(locator) {
	// The phone projects set hasTouch, which is the only time Playwright allows a tap.
	const hasTouch = test.info().project.use.hasTouch === true;

	await (hasTouch ? locator.tap() : locator.click());
}
