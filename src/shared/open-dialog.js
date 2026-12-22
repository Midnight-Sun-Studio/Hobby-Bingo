/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        open-dialog.js
 * Description: Opens one of the app's dialogs from the button that was pressed, so focus goes back to that button when it closes.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Opens a dialog from a button, so that the browser returns focus to the button when the dialog closes.
 * @param {HTMLButtonElement} buttonEl - The button that was pressed.
 * @param {HTMLDialogElement} dialogEl - The dialog to open.
 */
export function openDialogFrom(buttonEl, dialogEl) {
	// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to.
	buttonEl.focus();
	dialogEl.showModal();
}
