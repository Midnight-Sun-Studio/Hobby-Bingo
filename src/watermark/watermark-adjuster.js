/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-adjuster.js
 * Description: Connects the dialog that adjusts the size and transparency of the card's watermark, with a preview of the card.
 *
 * This file is part of Hobby Bingo.
 */

import { copyUnmarkedBoard } from '../card/card-view.js';
import { openDialogFrom } from '../shared/open-dialog.js';
import { SAVE_ERRORS, WATERMARK_LOOK_TEXT } from '../strings/en.js';
import { DEFAULT_WATERMARK_LOOK, WATERMARK_LIMITS } from './watermark-look.js';
import { showWatermarkLook } from './watermark-view.js';

/**
 * Fits the preview's copy of the card to the preview's width. The copy is laid out at the card's own size and then
 * shrunk, so that its goals wrap as they do on the card. It can be less tall than the card, because it has no date banners.
 * @param {HTMLElement} previewEl - The preview.
 * @param {HTMLElement} boardEl - The part of the card that was copied.
 */
function fitPreview(previewEl, boardEl) {
	const copyEl = previewEl.firstElementChild;

	if (!copyEl) {
		return;
	}

	const scale = previewEl.clientWidth / boardEl.offsetWidth;

	copyEl.style.width = `${boardEl.offsetWidth}px`;
	copyEl.style.transform = `scale(${scale})`;
	previewEl.style.height = `${copyEl.offsetHeight * scale}px`;
}

/**
 * Starts the button that adjusts the watermark of the card on show (FR-23). The dialog's preview follows the sliders
 * and shows no completed squares, which would cover the watermark on a card that is nearly done, and the card itself changes once the look is saved.
 * @param {object} elements - The page elements the dialog uses.
 * @param {HTMLElement} elements.boardEl - The part of the card that holds its grid and watermark.
 * @param {HTMLButtonElement} elements.buttonEl - The button that opens the dialog. It must only show with a watermark.
 * @param {HTMLDialogElement} elements.dialogEl - The dialog.
 * @param {function(): import('./watermark-look.js').WatermarkLook} getLook - Gives the look the watermark has now.
 * @param {function(import('./watermark-look.js').WatermarkLook): Promise<string|null>} saveLook - Saves a new look. It
 *     gives a code from SAVE_ERRORS, or null once it is saved and showing.
 */
export function startWatermarkAdjuster({ boardEl, buttonEl, dialogEl }, getLook, saveLook) {
	const formEl = dialogEl.querySelector('form');
	const previewEl = dialogEl.querySelector('.watermark-look-preview');
	const saveErrorEl = dialogEl.querySelector('.watermark-look-save-error');
	const sliderEls = Object.keys(WATERMARK_LIMITS).map((name) => formEl.elements[name]);
	let isSaving = false;

	const readLook = () => Object.fromEntries(sliderEls.map(({ name, value }) => [name, Number(value)]));
	const showLook = () => {
		const look = readLook();

		sliderEls.forEach((sliderEl) => {
			const text = WATERMARK_LOOK_TEXT.percentage(look[sliderEl.name]);

			sliderEl.setAttribute('aria-valuetext', text);
			sliderEl.parentElement.querySelector('.watermark-look-value').textContent = text;
		});
		showWatermarkLook(previewEl.firstElementChild, look, true);
	};
	const setSliders = (look) => {
		sliderEls.forEach((sliderEl) => {
			sliderEl.value = String(look[sliderEl.name]);
		});
		showLook();
	};
	const showSaveError = (errorCode) => {
		saveErrorEl.textContent = errorCode ? SAVE_ERRORS[errorCode] : '';
		saveErrorEl.hidden = !errorCode;
	};

	sliderEls.forEach((sliderEl) => {
		Object.assign(sliderEl, WATERMARK_LIMITS[sliderEl.name]);
		sliderEl.addEventListener('input', showLook);
	});

	buttonEl.addEventListener('click', () => {
		previewEl.replaceChildren(copyUnmarkedBoard(boardEl));
		setSliders(getLook());
		showSaveError(null);
		openDialogFrom(buttonEl, dialogEl);
		// Only once the dialog is open does the preview have a width.
		fitPreview(previewEl, boardEl);
	});

	// Turning a phone round changes the width of both the card and the dialog.
	globalThis.addEventListener('resize', () => fitPreview(previewEl, boardEl));
	dialogEl.addEventListener('close', () => previewEl.replaceChildren());
	dialogEl.querySelector('.watermark-look-cancel').addEventListener('click', () => dialogEl.close());
	dialogEl.querySelector('.watermark-look-standard').addEventListener('click', () => setSliders(DEFAULT_WATERMARK_LOOK));

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();

		if (isSaving) {
			return;
		}

		isSaving = true;

		const errorCode = await saveLook(readLook());

		isSaving = false;
		showSaveError(errorCode);

		if (!errorCode) {
			dialogEl.close();
		}
	});
}
