/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startThemePicker } from './settings/theme-picker.js';

startApp();

/**
 * Starts the app and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	startThemePicker(document.documentElement, document.querySelector('.theme-picker'));
	document.documentElement.dataset.appReady = 'true';
}
