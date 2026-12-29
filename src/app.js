/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app.js
 * Description: Entry point for Hobby Bingo. Starts the app once the page has loaded.
 *
 * This file is part of Hobby Bingo.
 */

import { startCardImport } from './backup/card-import.js';
import { startCelebrations } from './bingo/celebration.js';
import { cardToOpen } from './card/card-collection.js';
import { CardList } from './card/card-list.js';
import { startCardMaker } from './card/card-maker.js';
import { CardPanel } from './card/card-panel.js';
import { openSavedCards } from './card/card-saver.js';
import { startChangeLog } from './change-log/change-log.js';
import { GoalListPanel } from './goal-list/goal-list-panel.js';
import { GoalListPicker } from './goal-list/goal-list-picker.js';
import { GoalListViewer } from './goal-list/goal-list-viewer.js';
import { startHomeScreenTip } from './install/home-screen-tip.js';
import { startOfflineSupport } from './offline/offline-support.js';
import { startCollapsibleSections } from './page-layout/collapsible-sections.js';
import { startEditMode } from './page-layout/edit-mode.js';
import { startPrivacyNotice } from './privacy/privacy-notice.js';
import { startSettingsPanel } from './settings/settings-panel.js';
import { startThemePicker } from './settings/theme-picker.js';
import { loadPageLayout } from './storage/page-layout-storage.js';
import { loadSettings } from './storage/settings-storage.js';
import { APP_VERSION } from './version.js';

startApp();

/**
 * Lists the saved cards and shows the one that was open last, or says that they could not be opened. Without a card,
 * Make a card opens.
 * @param {CardList} cardList - Lists the cards.
 * @param {CardPanel} cardPanel - Shows the card.
 * @param {ReturnType<typeof startCollapsibleSections>} sections - Opens and collapses the page's sections.
 * @returns {Promise<void>} Settles once the card is on show. It never rejects.
 */
async function showSavedCards(cardList, cardPanel, sections) {
	const { cards, errorCode } = await openSavedCards();
	const card = cardToOpen(cards, loadPageLayout().openCardId);

	document.querySelector('.card-open-error').hidden = !errorCode;
	sections.showForCard(Boolean(card));
	cardList.setCards(cards);

	if (card) {
		await cardPanel.show(card);
	}
}

/**
 * Starts the app, its settings, its collapsible sections and Edit Mode, its list of cards, its goal lists, its card maker and card import, the Home Screen tip, the privacy notice, the change log and offline use, shows its version in the footer and marks the page as ready, so styles and tests can tell the scripts have loaded.
 */
function startApp() {
	const showTheme = startThemePicker(document.documentElement, document.querySelector('.theme-picker'));

	const backupEl = document.querySelector('.card-backup');
	const editModeEl = document.querySelector('.edit-mode');
	const sections = startCollapsibleSections(document.querySelectorAll('[data-section]'));
	const cardList = new CardList({
		dialogEl: document.querySelector('.delete-card-dialog'),
		itemTemplateEl: document.querySelector('.card-list-item-template'),
		sectionEl: document.querySelector('.card-list'),
	}, sections);
	const celebrations = startCelebrations(document.querySelector('.celebration'));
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
		watermarkLookDialogEl: document.querySelector('.watermark-look-dialog'),
	}, {
		onBingo: celebrations.celebrate,
		onCardSaved: (card) => cardList.update(card),
		onCardSwitched: celebrations.end,
		onNewCard: () => sections.collapse('maker'),
	});

	cardList.start(cardPanel);

	const formEl = document.querySelector('.card-form');
	const goalListViewer = new GoalListViewer(document.querySelector('.goal-list-view-dialog'));
	const goalListPicker = new GoalListPicker(formEl, document.querySelector('.goal-list-choice-template'), goalListViewer);

	goalListPicker.setUseCustomLists(loadSettings().shouldUseCustomLists);
	// Nothing keeps the panel itself, because its buttons do the rest.
	new GoalListPanel({
		deleteDialogEl: document.querySelector('.delete-goal-list-dialog'),
		dialogEl: document.querySelector('.goal-list-dialog'),
		exportDialogEl: document.querySelector('.export-lists-dialog'),
		itemTemplateEl: document.querySelector('.goal-list-item-template'),
		replaceDialogEl: document.querySelector('.replace-goal-list-dialog'),
		sectionEl: formEl.querySelector('.own-goal-lists'),
	}, goalListViewer, (lists) => goalListPicker.setCustomLists(lists));

	const settingsElements = { buttonEl: document.querySelector('.settings-open'), dialogEl: document.querySelector('.settings-dialog') };

	startSettingsPanel(settingsElements, (settings) => {
		showTheme(settings.theme);
		cardPanel.refresh();
		goalListPicker.setUseCustomLists(settings.shouldUseCustomLists);
	});

	startEditMode(editModeEl, (isEditMode) => cardPanel.setEditMode(isEditMode));

	const opening = showSavedCards(cardList, cardPanel, sections);

	startCardMaker(formEl, { cardPanel, goalListPicker, opening });
	startCardImport({ replaceDialogEl: document.querySelector('.replace-dialog'), sectionEl: backupEl }, cardPanel, opening);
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
