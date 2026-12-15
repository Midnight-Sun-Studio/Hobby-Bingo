/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-controls.js
 * Description: Shows the watermark on the card and connects the buttons that add, change and remove it.
 *
 * This file is part of Hobby Bingo.
 */

import { withWatermark } from '../card/card-format.js';
import { WATERMARK_BUTTONS, WATERMARK_ERRORS } from '../strings/en.js';
import { WATERMARK_TYPES } from './watermark-file.js';
import { readWatermark } from './watermark-reader.js';

// The value of the dialog's Remove watermark button, which the dialog reports when it closes.
const REMOVE_ANSWER = 'remove';

/**
 * The watermark's page elements, found inside the card section.
 * @typedef {object} WatermarkElements
 * @property {HTMLButtonElement} chooseEl - The Add watermark or Change watermark button.
 * @property {HTMLElement} errorEl - The message shown when a file cannot be used.
 * @property {HTMLImageElement} imageEl - The watermark itself.
 * @property {HTMLInputElement} inputEl - The hidden file box the choose button opens.
 * @property {HTMLButtonElement} removeEl - The Remove watermark button.
 */

/**
 * Finds the watermark's elements.
 * @param {HTMLElement} cardEl - The card section.
 * @returns {WatermarkElements} The elements.
 */
function findElements(cardEl) {
	return {
		chooseEl: cardEl.querySelector('.watermark-choose'),
		errorEl: cardEl.querySelector('.watermark-error'),
		imageEl: cardEl.querySelector('.card-watermark'),
		inputEl: cardEl.querySelector('.watermark-input'),
		removeEl: cardEl.querySelector('.watermark-remove'),
	};
}

/**
 * Shows a message about a file that cannot be used, or clears it.
 * @param {HTMLElement} errorEl - The message's element.
 * @param {string|null} errorCode - A code from readWatermark, or null to clear the message.
 */
function showError(errorEl, errorCode) {
	errorEl.textContent = errorCode ? WATERMARK_ERRORS[errorCode] : '';
	errorEl.hidden = !errorCode;
}

/**
 * Shows an image as the card's watermark, or none, and offers the buttons that fit.
 * @param {WatermarkElements} elements - The watermark's elements.
 * @param {import('../photo/photo-format.js').Photo|null} photo - The image, or null for no watermark.
 */
function showWatermark({ chooseEl, imageEl, removeEl }, photo) {
	const oldUrl = imageEl.getAttribute('src');

	if (photo) {
		imageEl.src = URL.createObjectURL(photo.blob);
	}
	else {
		imageEl.removeAttribute('src');
	}

	// The browser keeps an image in memory until its address is given up.
	if (oldUrl) {
		URL.revokeObjectURL(oldUrl);
	}

	imageEl.hidden = !photo;
	removeEl.hidden = !photo;
	chooseEl.textContent = photo ? WATERMARK_BUTTONS.change : WATERMARK_BUTTONS.add;
}

/**
 * Starts the buttons that add, change and remove the watermark of the card on show (FR-24). Removing it asks first.
 * @param {HTMLElement} cardEl - The card section, holding the watermark and its buttons.
 * @param {HTMLDialogElement} dialogEl - The dialog that asks before the watermark is removed.
 * @returns {function(import('../card/card-format.js').Card, import('../photo/photo-format.js').Photo|null): void}
 *     Call this with each new card shown and its watermark image, or null when it has none.
 */
export function startWatermarkControls(cardEl, dialogEl) {
	const elements = findElements(cardEl);
	const { chooseEl, errorEl, inputEl, removeEl } = elements;
	// The card on show. Its record follows each change, ready for when cards are saved (#22).
	let shownCard = null;
	// Counts the changes, so an image that was slow to open is dropped if something newer has happened since.
	let changeCount = 0;

	const setWatermark = (card, photo) => {
		changeCount += 1;
		shownCard = withWatermark(card, photo?.id ?? null);
		showWatermark(elements, photo);
		showError(errorEl, null);
	};

	inputEl.accept = WATERMARK_TYPES.join(',');
	chooseEl.addEventListener('click', () => inputEl.click());
	inputEl.addEventListener('change', async () => {
		const [file] = inputEl.files;

		// Forgets the choice, so choosing the same file again still counts as a change.
		inputEl.value = '';
		changeCount += 1;

		const thisChange = changeCount;
		const { errorCode, photo } = await readWatermark(file);

		if (thisChange !== changeCount) {
			return;
		}

		if (photo) {
			setWatermark(shownCard, photo);
			return;
		}

		showError(errorEl, errorCode);
	});

	removeEl.addEventListener('click', () => {
		// Escape closes a dialog without an answer, which would otherwise leave the last answer in place.
		dialogEl.returnValue = '';
		dialogEl.showModal();
	});
	dialogEl.addEventListener('close', () => {
		if (dialogEl.returnValue !== REMOVE_ANSWER) {
			return;
		}

		setWatermark(shownCard, null);
		// The Remove button has just been hidden, so focus moves to the button beside it.
		chooseEl.focus();
	});

	return setWatermark;
}
