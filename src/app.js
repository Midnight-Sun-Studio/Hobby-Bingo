/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startCardMaker } from './card/card-maker.js';
import { CardPanel } from './card/card-panel.js';
import { openSavedCard } from './card/card-saver.js';
import { startSettingsPanel } from './settings/settings-panel.js';
import { startThemePicker } from './settings/theme-picker.js';
import { APP_VERSION } from './version.js';

startApp();

/**
 * Shows the saved card, if there is one, or says that it could not be opened.
 * @param {CardPanel} cardPanel - Shows the card.
 * @returns {Promise<void>} Settles once the card is on show. It never rejects.
 */
async function showSavedCard(cardPanel) {
	const { card, errorCode } = await openSavedCard();

	document.querySelector('.card-open-error').hidden = !errorCode;

	if (card) {
		await cardPanel.show(card);
	}
}

/**
 * Starts the app, its settings and its card maker, shows its version in the footer and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	const showTheme = startThemePicker(document.documentElement, document.querySelector('.theme-picker'));

	const cardPanel = new CardPanel({
		cardEl: document.querySelector('.bingo-card'),
		downloadsEl: document.querySelector('.card-downloads'),
		squareDialogEl: document.querySelector('.square-dialog'),
		squareTemplateEl: document.querySelector('.card-square-template'),
		watermarkDialogEl: document.querySelector('.watermark-dialog'),
		watermarkFieldEl: document.querySelector('.watermark-field'),
	});
	const makerElements = { formEl: document.querySelector('.card-form'), replaceDialogEl: document.querySelector('.replace-dialog') };
	const settingsElements = { buttonEl: document.querySelector('.settings-open'), dialogEl: document.querySelector('.settings-dialog') };

	startSettingsPanel(settingsElements, (settings) => {
		showTheme(settings.theme);
		cardPanel.refresh();
	});
	startCardMaker(makerElements, cardPanel, showSavedCard(cardPanel));
	document.querySelector('.app-version-number').textContent = APP_VERSION;
	document.documentElement.dataset.appReady = 'true';
}
