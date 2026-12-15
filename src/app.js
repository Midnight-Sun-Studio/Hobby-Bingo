/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startCardMaker } from './card/card-maker.js';
import { startThemePicker } from './settings/theme-picker.js';
import { APP_VERSION } from './version.js';

startApp();

/**
 * Starts the app and its card maker, shows its version in the footer and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	startThemePicker(document.documentElement, document.querySelector('.theme-picker'));
	startCardMaker({
		cardEl: document.querySelector('.bingo-card'),
		formEl: document.querySelector('.card-form'),
		squareTemplateEl: document.querySelector('.card-square-template'),
		watermarkDialogEl: document.querySelector('.watermark-dialog'),
	});
	document.querySelector('.app-version-number').textContent = APP_VERSION;
	document.documentElement.dataset.appReady = 'true';
}
