/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-controls.js
 * Description: Shows the watermark on the card, and connects the form's watermark box and the buttons that add, change and remove it.
 *
 * This file is part of Hobby Bingo.
 */

import { setImagePhoto } from '../photo/photo-image.js';
import { askDialog } from '../shared/ask-dialog.js';
import { showFieldError } from '../shared/field-error.js';
import { WATERMARK_BUTTONS, WATERMARK_ERRORS } from '../strings/en.js';
import { WATERMARK_TYPES } from './watermark-file.js';
import { readWatermark } from './watermark-reader.js';

// The value of the dialog's Remove watermark button, which the dialog reports when it closes.
const REMOVE_ANSWER = 'remove';

/**
 * Starts the Clear image button, which shows while an image is chosen, because not every browser lets a chosen file be
 * taken back. Choosing or clearing an image also clears the message about the last one.
 * @param {HTMLInputElement} inputEl - The watermark box.
 * @param {HTMLButtonElement} clearEl - The Clear image button.
 */
function startClearButton(inputEl, clearEl) {
	const update = () => {
		clearEl.hidden = inputEl.files.length === 0;
		showFieldError(inputEl, null);
	};

	inputEl.addEventListener('change', update);
	clearEl.addEventListener('click', () => {
		inputEl.value = '';
		update();
		inputEl.focus();
	});
}

/**
 * Starts the form's watermark box and its buttons. An image chosen in the box is used by Make card, or is put on the
 * card on show with Add watermark or Change watermark (FR-24). Removing the watermark asks first.
 * @param {object} elements - The page elements the watermark uses.
 * @param {HTMLDialogElement} elements.dialogEl - The dialog that asks before the watermark is removed.
 * @param {HTMLElement} elements.fieldEl - The form field that holds the watermark box and its buttons.
 * @param {HTMLImageElement} elements.imageEl - The watermark on the card.
 * @param {function(import('../photo/photo-format.js').Photo|null): Promise<string|null>} saveWatermark - Saves the
 *     card's new watermark, or none. It gives a code from WATERMARK_ERRORS, or null once it is saved.
 * @returns {{setLocked: function(boolean): void, setWatermark: function(import('../photo/photo-format.js').Photo|null): void}}
 *     Call setWatermark whenever a card is shown, with its watermark image, or null when it has none. Call setLocked
 *     whenever the card locks or unlocks (FR-46), which hides or shows the buttons that change its watermark.
 */
export function startWatermarkControls({ dialogEl, fieldEl, imageEl }, saveWatermark) {
	const applyEl = fieldEl.querySelector('.watermark-apply');
	const inputEl = fieldEl.querySelector('input');
	const removeEl = fieldEl.querySelector('.watermark-remove');
	// Counts the changes, so an image that was slow to open is dropped if something newer has happened since.
	let changeCount = 0;
	let hasWatermark = false;
	let isLocked = false;

	const showButtons = () => {
		applyEl.hidden = isLocked;
		applyEl.textContent = hasWatermark ? WATERMARK_BUTTONS.change : WATERMARK_BUTTONS.add;
		removeEl.hidden = isLocked || !hasWatermark;
	};
	const setWatermark = (photo) => {
		changeCount += 1;
		hasWatermark = Boolean(photo);
		setImagePhoto(imageEl, photo);
		showButtons();
		showFieldError(inputEl, null);
	};
	// Moves focus to the box, so screen readers read the message out.
	const showProblem = (errorCode) => {
		showFieldError(inputEl, WATERMARK_ERRORS[errorCode]);
		inputEl.focus();
	};
	// Saves a new watermark, or none, before showing it. Gives true once it shows.
	const changeWatermark = async (photo) => {
		changeCount += 1;

		const thisChange = changeCount;
		const errorCode = await saveWatermark(photo);

		if (thisChange !== changeCount) {
			return false;
		}

		if (errorCode) {
			showProblem(errorCode);
			return false;
		}

		setWatermark(photo);
		return true;
	};

	inputEl.accept = WATERMARK_TYPES.join(',');
	startClearButton(inputEl, fieldEl.querySelector('.watermark-clear'));

	applyEl.addEventListener('click', async () => {
		changeCount += 1;

		const thisChange = changeCount;
		const { errorCode, photo } = await readWatermark(inputEl.files[0]);

		if (thisChange !== changeCount) {
			return;
		}

		if (!photo) {
			showProblem(errorCode ?? 'noImage');
			return;
		}

		if (await changeWatermark(photo)) {
			// The card can be off the screen on a phone, so focus moves to it, as it does when a card is made.
			document.getElementById('bingo-card-title').focus();
		}
	});

	removeEl.addEventListener('click', async () => {
		const answer = await askDialog(dialogEl);

		if (answer === REMOVE_ANSWER && await changeWatermark(null)) {
			// The Remove button has just been hidden, so focus moves to the button beside it.
			applyEl.focus();
		}
	});

	return {
		setLocked: (isCardLocked) => {
			isLocked = isCardLocked;
			showButtons();
		},
		setWatermark,
	};
}
