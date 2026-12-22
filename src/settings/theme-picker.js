/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme-picker.js
 * Description: Connects the header's theme picker to the page and to the saved settings.
 *
 * This file is part of Hobby Bingo.
 */

import { loadSettings, saveSettings } from '../storage/settings-storage.js';
import { withSetting } from './settings-format.js';
import { barColourMedia, themeAttributeFor } from './theme.js';

/**
 * Sets or removes the page's data-theme attribute, which theme.css uses to pick the colours, and colours the browser's
 * bars to match.
 * @param {HTMLElement} pageEl - The element that carries the data-theme attribute.
 * @param {string} theme - A theme choice.
 */
function applyTheme(pageEl, theme) {
	const attribute = themeAttributeFor(theme);

	pageEl.querySelectorAll('meta[name="theme-color"]').forEach((metaEl) => {
		metaEl.media = barColourMedia(theme, metaEl.dataset.scheme);
	});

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
 * @returns {function(string): void} Call this with a theme choice to show it when the theme was changed elsewhere, such
 *     as by importing settings. It applies the theme and ticks its option, without saving.
 */
export function startThemePicker(pageEl, pickerEl) {
	const showTheme = (theme) => {
		applyTheme(pageEl, theme);
		pickerEl.querySelector(`input[value="${theme}"]`).checked = true;
	};

	showTheme(loadSettings().theme);

	pickerEl.addEventListener('change', (event) => {
		const newSettings = withSetting(loadSettings(), 'theme', event.target.value);

		applyTheme(pageEl, newSettings.theme);
		// If the browser blocks storage the choice still applies until the page is closed, which is the best it can do.
		saveSettings(newSettings);
	});

	return showTheme;
}
