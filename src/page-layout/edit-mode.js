/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        edit-mode.js
 * Description: Connects the Edit Mode toggle under the card, and remembers whether it is on.
 *
 * This file is part of Hobby Bingo.
 */

import { loadPageLayout, savePageLayout } from '../storage/page-layout-storage.js';
import { withEditMode } from './page-layout-format.js';

/**
 * Starts the Edit Mode toggle (FR-54), as the user left it. It is off the first time.
 * @param {HTMLElement} editModeEl - The part of the page that holds the toggle.
 * @param {function(boolean): void} onChange - Called at once, and after each change, with true when Edit Mode is on.
 */
export function startEditMode(editModeEl, onChange) {
	const inputEl = editModeEl.querySelector('.edit-mode-input');

	inputEl.checked = loadPageLayout().isEditMode;
	onChange(inputEl.checked);

	inputEl.addEventListener('change', () => {
		// If the browser blocks storage the choice still applies until the page is closed, which is the best it can do.
		savePageLayout(withEditMode(loadPageLayout(), inputEl.checked));
		onChange(inputEl.checked);
	});
}
