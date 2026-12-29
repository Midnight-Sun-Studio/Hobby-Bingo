/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-controls.js
 * Description: Shows the watermark on the card, and connects the form's watermark box and the buttons that add, change, adjust and remove it.
 *
 * This file is part of Hobby Bingo.
 */

import { setImagePhoto } from '../photo/photo-image.js';
import { askDialog } from '../shared/ask-dialog.js';
import { showFieldError } from '../shared/field-error.js';
import { WATERMARK_BUTTONS, WATERMARK_ERRORS } from '../strings/en.js';
import { startWatermarkAdjuster } from './watermark-adjuster.js';
import { WATERMARK_TYPES } from './watermark-file.js';
import { DEFAULT_WATERMARK_LOOK } from './watermark-look.js';
import { readWatermark } from './watermark-reader.js';
import { showWatermarkLook } from './watermark-view.js';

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
 * @param {HTMLElement} elements.boardEl - The part of the card that holds its grid and watermark.
 * @param {HTMLDialogElement} elements.dialogEl - The dialog that asks before the watermark is removed.
 * @param {HTMLElement} elements.fieldEl - The form field that holds the watermark box and its buttons.
 * @param {HTMLDialogElement} elements.lookDialogEl - The dialog that adjusts the watermark's size and transparency.
 * @param {object} savers - What saves each change. Each gives a code from WATERMARK_ERRORS, or null once it is saved.
 * @param {function(import('./watermark-look.js').WatermarkLook): Promise<string|null>} savers.saveLook - Saves the
 *     watermark's new size and transparency.
 * @param {function(import('../photo/photo-format.js').Photo|null): Promise<string|null>} savers.saveWatermark - Saves the
 *     card's new watermark, or none.
 * @returns {{setLocked: function(boolean): void, setLook: function(import('./watermark-look.js').WatermarkLook): void,
 *     setWatermark: function(import('../photo/photo-format.js').Photo|null): void}} Call setWatermark whenever a card is
 *     shown, with its watermark image, or null when it has none. Call setLook whenever a card is shown or saved, with the
 *     look of its watermark. Call setLocked whenever the card locks or unlocks (FR-46), which hides or shows the buttons
 *     that change its watermark.
 */
export function startWatermarkControls({ boardEl, dialogEl, fieldEl, lookDialogEl }, { saveLook, saveWatermark }) {
	const adjustEl = fieldEl.querySelector('.watermark-adjust');
	const applyEl = fieldEl.querySelector('.watermark-apply');
	const imageEl = boardEl.querySelector('.card-watermark');
	const inputEl = fieldEl.querySelector('input');
	const removeEl = fieldEl.querySelector('.watermark-remove');
	// Counts the changes, so an image that was slow to open is dropped if something newer has happened since.
	let changeCount = 0;
	let hasWatermark = false;
	let isLocked = false;
	let look = DEFAULT_WATERMARK_LOOK;

	const showButtons = () => {
		adjustEl.hidden = isLocked || !hasWatermark;
		applyEl.hidden = isLocked;
		applyEl.textContent = hasWatermark ? WATERMARK_BUTTONS.change : WATERMARK_BUTTONS.add;
		removeEl.hidden = isLocked || !hasWatermark;
	};
	const setWatermark = (photo) => {
		changeCount += 1;
		hasWatermark = Boolean(photo);
		setImagePhoto(imageEl, photo);
		showWatermarkLook(boardEl, look, hasWatermark);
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
	startWatermarkAdjuster({ boardEl, buttonEl: adjustEl, dialogEl: lookDialogEl }, () => look, saveLook);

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
		setLook: (newLook) => {
			look = newLook;
			showWatermarkLook(boardEl, look, hasWatermark);
		},
		setWatermark,
	};
}
