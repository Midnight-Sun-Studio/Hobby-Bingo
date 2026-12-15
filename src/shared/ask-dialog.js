/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        ask-dialog.js
 * Description: Asks the user a question in one of the app's own dialogs and waits for the answer.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Opens a dialog that holds a question and waits for the answer.
 * @param {HTMLDialogElement} dialogEl - The dialog. Its buttons are in a form with method="dialog", so each one closes
 *     it and gives its value as the answer.
 * @returns {Promise<string>} The value of the button pressed, or empty text when the dialog was closed with Escape.
 */
export function askDialog(dialogEl) {
	return new Promise((resolve) => {
		// Escape closes a dialog without an answer, which would otherwise leave the last answer in place.
		dialogEl.returnValue = '';
		dialogEl.addEventListener('close', () => resolve(dialogEl.returnValue), { once: true });
		dialogEl.showModal();
	});
}
