/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startThemePicker } from './settings/theme-picker.js';
import { APP_VERSION } from './version.js';

startApp();

/**
 * Starts the app, shows its version in the footer and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	startThemePicker(document.documentElement, document.querySelector('.theme-picker'));
	document.querySelector('.app-version-number').textContent = APP_VERSION;
	document.documentElement.dataset.appReady = 'true';
}
