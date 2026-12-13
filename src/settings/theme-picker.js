/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme-picker.js
 * Description: Connects the header's theme picker to the page and to the saved settings.
 *
 * This file is part of Hobby Bingo.
 */

import { loadSettings, saveSettings } from '../storage/settings-storage.js';
import { withTheme } from './settings-format.js';
import { themeAttributeFor } from './theme.js';

/**
 * Sets or removes the page's data-theme attribute, which theme.css uses to pick the colours.
 * @param {HTMLElement} pageEl - The element that carries the data-theme attribute.
 * @param {string} theme - A theme choice.
 */
function applyTheme(pageEl, theme) {
	const attribute = themeAttributeFor(theme);

	if (attribute === null) {
		delete pageEl.dataset.theme;
		return;
	}

	pageEl.dataset.theme = attribute;
}

/**
 * Applies the saved theme to the page, ticks the matching option, and saves and applies each new choice.
 * @param {HTMLElement} pageEl - The element that carries the data-theme attribute, normally document.documentElement.
 * @param {HTMLFieldSetElement} pickerEl - The theme picker, holding one radio button per theme.
 */
export function startThemePicker(pageEl, pickerEl) {
	const { theme } = loadSettings();
	const savedOptionEl = pickerEl.querySelector(`input[value="${theme}"]`);

	applyTheme(pageEl, theme);
	savedOptionEl.checked = true;

	pickerEl.addEventListener('change', (event) => {
		const newSettings = withTheme(loadSettings(), event.target.value);

		applyTheme(pageEl, newSettings.theme);
		// If the browser blocks storage the choice still applies until the page is closed, which is the best it can do.
		saveSettings(newSettings);
	});
}
