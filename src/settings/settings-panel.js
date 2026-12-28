/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        settings-panel.js
 * Description: Connects the Settings dialog: the date format, the year-end lock, and exporting and importing the settings.
 *
 * This file is part of Hobby Bingo.
 */

import { openDialogFrom } from '../shared/open-dialog.js';
import { saveFile } from '../shared/save-file.js';
import { loadSettings, saveSettings } from '../storage/settings-storage.js';
import { SETTINGS_FILE_ERRORS, SETTINGS_TEXT } from '../strings/en.js';
import { createSettingsFile, readSettingsFile, SETTINGS_FILE_NAME, SettingsFileError } from './settings-file.js';
import { withSetting } from './settings-format.js';

/**
 * Reads a settings file the user picked and saves its settings in place of the current ones.
 * @param {File} file - The file.
 * @returns {Promise<{errorCode: string|null, settings: import('./settings-format.js').Settings|null}>} The saved
 *     settings, or a code from SETTINGS_FILE_ERRORS when nothing was changed.
 */
async function importSettingsFile(file) {
	let settings;

	try {
		settings = readSettingsFile(await file.text());
	}
	catch (error) {
		return { errorCode: error instanceof SettingsFileError ? error.reason : 'unreadable', settings: null };
	}

	// The settings are saved in one write, so a failed save leaves the old ones as they were.
	if (!saveSettings(settings)) {
		return { errorCode: 'saveFailed', settings: null };
	}

	return { errorCode: null, settings };
}

/**
 * Ticks the dialog's controls to match the settings.
 * @param {HTMLFormElement} formEl - The settings form.
 * @param {import('./settings-format.js').Settings} settings - The settings to show.
 */
function showSettings(formEl, settings) {
	formEl.elements.dateFormat.value = settings.dateFormat;
	formEl.elements.shouldUseCustomLists.checked = settings.shouldUseCustomLists;
	formEl.elements.yearEnd.value = settings.yearEnd;
}

/**
 * Starts the Settings button and dialog. Each choice is saved and used as soon as it is made (FR-36, FR-46). Export
 * settings saves them to a file, and Import settings reads such a file on another device (FR-37). A file that cannot be
 * used is refused with a message and changes nothing.
 * @param {object} elements - The page elements the settings use.
 * @param {HTMLButtonElement} elements.buttonEl - The header's Settings button, which opens the dialog.
 * @param {HTMLDialogElement} elements.dialogEl - The Settings dialog.
 * @param {function(import('./settings-format.js').Settings): void} onChange - Called with the new settings after each
 *     change is saved, so the rest of the page can show it.
 */
export function startSettingsPanel({ buttonEl, dialogEl }, onChange) {
	const errorEl = dialogEl.querySelector('.settings-error');
	const fileInputEl = dialogEl.querySelector('.settings-file-input');
	const formEl = dialogEl.querySelector('.settings-form');
	const statusEl = dialogEl.querySelector('.settings-status');

	const showMessages = ({ errorCode = null, status = '' } = {}) => {
		errorEl.textContent = errorCode ? SETTINGS_FILE_ERRORS[errorCode] : '';
		errorEl.hidden = !errorCode;
		statusEl.textContent = status;
	};

	buttonEl.addEventListener('click', () => {
		showSettings(formEl, loadSettings());
		showMessages();
		openDialogFrom(buttonEl, dialogEl);
	});

	formEl.addEventListener('change', ({ target: { checked, name, type, value } }) => {
		const newSettings = withSetting(loadSettings(), name, type === 'checkbox' ? checked : value);

		// If the browser blocks storage the choice still applies until the page is closed, which is the best it can do.
		saveSettings(newSettings);
		showMessages();
		onChange(newSettings);
	});

	dialogEl.querySelector('.settings-export').addEventListener('click', () => {
		saveFile(new Blob([createSettingsFile(loadSettings(), new Date())], { type: 'application/json' }), SETTINGS_FILE_NAME);
		showMessages({ status: SETTINGS_TEXT.exported(SETTINGS_FILE_NAME) });
	});

	dialogEl.querySelector('.settings-import').addEventListener('click', () => fileInputEl.click());
	fileInputEl.addEventListener('change', async () => {
		const [file] = fileInputEl.files;

		// Forgets the choice, so choosing the same file again still counts as a change.
		fileInputEl.value = '';

		if (!file) {
			return;
		}

		const { errorCode, settings } = await importSettingsFile(file);

		if (errorCode) {
			showMessages({ errorCode });
			return;
		}

		showSettings(formEl, settings);
		showMessages({ status: SETTINGS_TEXT.imported });
		onChange(settings);
	});

	dialogEl.querySelector('.settings-close').addEventListener('click', () => dialogEl.close());
}
