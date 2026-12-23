/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startCardImport } from './backup/card-import.js';
import { startCardMaker } from './card/card-maker.js';
import { CardPanel } from './card/card-panel.js';
import { openSavedCard } from './card/card-saver.js';
import { startChangeLog } from './change-log/change-log.js';
import { startHomeScreenTip } from './install/home-screen-tip.js';
import { startOfflineSupport } from './offline/offline-support.js';
import { startCollapsibleSections } from './page-layout/collapsible-sections.js';
import { startEditMode } from './page-layout/edit-mode.js';
import { startPrivacyNotice } from './privacy/privacy-notice.js';
import { startSettingsPanel } from './settings/settings-panel.js';
import { startThemePicker } from './settings/theme-picker.js';
import { APP_VERSION } from './version.js';

startApp();

/**
 * Shows the saved card, if there is one, or says that it could not be opened. Without a card, Make a card opens.
 * @param {CardPanel} cardPanel - Shows the card.
 * @param {ReturnType<typeof startCollapsibleSections>} sections - Opens and collapses the page's sections.
 * @returns {Promise<void>} Settles once the card is on show. It never rejects.
 */
async function showSavedCard(cardPanel, sections) {
	const { card, errorCode } = await openSavedCard();

	document.querySelector('.card-open-error').hidden = !errorCode;
	sections.showForCard(Boolean(card));

	if (card) {
		await cardPanel.show(card);
	}
}

/**
 * Starts the app, its settings, its collapsible sections and Edit Mode, its card maker and card import, the Home Screen tip, the privacy notice, the change log and offline use, shows its version in the footer and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	const showTheme = startThemePicker(document.documentElement, document.querySelector('.theme-picker'));

	const backupEl = document.querySelector('.card-backup');
	const editModeEl = document.querySelector('.edit-mode');
	const sections = startCollapsibleSections(document.querySelectorAll('[data-section]'));
	const cardPanel = new CardPanel({
		backupEl,
		cardEl: document.querySelector('.bingo-card'),
		detailsDialogEl: document.querySelector('.card-details-dialog'),
		downloadsEl: document.querySelector('.card-downloads'),
		editEl: document.querySelector('.card-edit'),
		editModeEl,
		squareDialogEl: document.querySelector('.square-dialog'),
		squareTemplateEl: document.querySelector('.card-square-template'),
		watermarkDialogEl: document.querySelector('.watermark-dialog'),
		watermarkFieldEl: document.querySelector('.watermark-field'),
	}, () => sections.collapse('maker'));
	const makerElements = { formEl: document.querySelector('.card-form'), replaceDialogEl: document.querySelector('.replace-dialog') };
	const settingsElements = { buttonEl: document.querySelector('.settings-open'), dialogEl: document.querySelector('.settings-dialog') };

	startSettingsPanel(settingsElements, (settings) => {
		showTheme(settings.theme);
		cardPanel.refresh();
	});

	startEditMode(editModeEl, (isEditMode) => cardPanel.setEditMode(isEditMode));

	const opening = showSavedCard(cardPanel, sections);

	startCardMaker(makerElements, cardPanel, opening);
	startCardImport({ replaceDialogEl: makerElements.replaceDialogEl, sectionEl: backupEl }, cardPanel, opening);
	startHomeScreenTip(document.querySelector('.home-screen-tip'));
	startPrivacyNotice({ buttonEl: document.querySelector('.privacy-open'), dialogEl: document.querySelector('.privacy-dialog') });
	startChangeLog({
		buttonEl: document.querySelector('.change-log-open'),
		dialogEl: document.querySelector('.change-log-dialog'),
		templateEl: document.querySelector('.change-log-release-template'),
	});
	document.querySelector('.app-version-number').textContent = APP_VERSION;
	document.documentElement.dataset.appReady = 'true';
	// Last and not awaited, because it downloads every file and the app does not need it to finish.
	startOfflineSupport();
}
