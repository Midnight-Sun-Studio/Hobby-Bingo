/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        privacy-notice.js
 * Description: Opens and closes the privacy notice from the page footer (FR-41).
 *
 * This file is part of Hobby Bingo.
 */

import { openDialogFrom } from '../shared/open-dialog.js';

/**
 * Makes the footer's Privacy notice button open the notice, and its Close button shut it.
 * @param {object} elements - The page elements the notice uses.
 * @param {HTMLButtonElement} elements.buttonEl - The footer button that opens the notice.
 * @param {HTMLDialogElement} elements.dialogEl - The notice's dialog, with a Close button.
 */
export function startPrivacyNotice({ buttonEl, dialogEl }) {
	buttonEl.addEventListener('click', () => openDialogFrom(buttonEl, dialogEl));
	dialogEl.querySelector('.privacy-close').addEventListener('click', () => dialogEl.close());
}
