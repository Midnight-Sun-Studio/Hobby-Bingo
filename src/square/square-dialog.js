/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-dialog.js
 * Description: The dialog a square opens: crosses the square off, adds a photo to it, or shows how it was completed.
 *
 * This file is part of Hobby Bingo.
 */

import { PhotoCropper } from '../photo/photo-cropper.js';
import { completionDateOf, readPhotoDate } from '../photo/photo-date.js';
import { createPhoto } from '../photo/photo-format.js';
import { openImage, setImagePhoto } from '../photo/photo-image.js';
import { displayDate } from '../settings/date-display.js';
import { calendarDateOf } from '../shared/calendar-date.js';
import { SQUARE_ERRORS, SQUARE_TEXT } from '../strings/en.js';
import { openingStep } from './square-step.js';

/**
 * Saves a square as complete. It gives null once it is saved, or an error code from SQUARE_ERRORS.
 * @callback CompleteSquare
 * @param {string} squareId - The square's ID.
 * @param {object} completion - How it was completed.
 * @param {string} completion.completedOn - The completion date, as YYYY-MM-DD.
 * @param {import('../photo/photo-format.js').Photo|null} completion.photo - The photo, or null when it is crossed off.
 * @returns {Promise<string|null>} The error code, or null.
 */

/**
 * The dialog that marks a square complete. It shows one step at a time: 'choose' for a square still to do, 'crop' once
 * a photo is picked, 'done' for a square that is already complete, and 'locked' for a square still to do on a card
 * that can no longer be changed.
 */
export class SquareDialog {
	#completedOn = null;
	#completeSquare;
	#cropper;
	#dialogEl;
	#image = null;
	#isSaving = false;
	#square = null;
	#squareWidth = 0;
	// Counts each opening, closing and photo choice, so a photo that was slow to open is dropped if it is no longer wanted.
	#turn = 0;

	/**
	 * Connects the dialog's controls.
	 * @param {HTMLDialogElement} dialogEl - The dialog.
	 * @param {CompleteSquare} completeSquare - Saves a square as complete.
	 */
	constructor(dialogEl, completeSquare) {
		const inputEl = dialogEl.querySelector('.square-photo-input');

		this.#dialogEl = dialogEl;
		this.#completeSquare = completeSquare;
		this.#cropper = new PhotoCropper(dialogEl.querySelector('.photo-crop'));

		dialogEl.querySelector('.square-add-photo').addEventListener('click', () => inputEl.click());
		dialogEl.querySelector('.square-cross-off').addEventListener('click', () => this.#crossOff());
		dialogEl.querySelector('.square-use-photo').addEventListener('click', () => this.#usePhoto());
		dialogEl.querySelectorAll('.square-dialog-close').forEach((closeEl) => closeEl.addEventListener('click', () => dialogEl.close()));
		dialogEl.addEventListener('close', () => this.#reset());
		inputEl.addEventListener('change', () => {
			const [file] = inputEl.files;

			// Forgets the choice, so choosing the same file again still counts as a change.
			inputEl.value = '';

			if (file) {
				this.#choosePhoto(file);
			}
		});
	}

	/**
	 * Opens the dialog for a square.
	 * @param {import('../card/card-format.js').Square} square - The square.
	 * @param {Promise<import('../photo/photo-format.js').Photo|null>} photoLoad - The square's photo, if it has one. The
	 *     dialog opens at once and shows the photo when it has loaded. It must not reject.
	 * @param {number} squareWidth - The square's width on the card, in CSS pixels.
	 * @param {string|null} [lockedText] - Why the card is locked, or null when it is not. A locked card's squares still to
	 *     do show this in place of the ways to mark them.
	 */
	async open(square, photoLoad, squareWidth, lockedText = null) {
		this.#turn += 1;
		this.#square = square;
		this.#squareWidth = squareWidth;
		this.#find('.square-dialog-goal').textContent = square.goal;
		this.#find('.square-locked-text').textContent = lockedText ?? '';
		this.#showStep(openingStep(square, Boolean(lockedText)));

		if (square.completedOn) {
			this.#find('.square-done-date').textContent = SQUARE_TEXT.completedOn(displayDate(square.completedOn));
		}

		this.#dialogEl.showModal();

		const thisTurn = this.#turn;
		const photo = await photoLoad;

		if (thisTurn === this.#turn) {
			setImagePhoto(this.#find('.square-done-photo'), photo);
		}
	}

	/**
	 * Opens a photo the user picked and moves on to cropping it, or says why it cannot be used.
	 * @param {File} file - The photo's file.
	 */
	async #choosePhoto(file) {
		this.#turn += 1;
		this.#showMessages({ status: SQUARE_TEXT.openingPhoto });

		const thisTurn = this.#turn;

		try {
			const [image, bytes] = await Promise.all([openImage(file), file.arrayBuffer()]);

			if (thisTurn !== this.#turn) {
				image.close();
				return;
			}

			const photoDate = readPhotoDate(bytes);
			const today = calendarDateOf(new Date());

			this.#image = image;
			this.#completedOn = completionDateOf(photoDate, today);
			this.#find('.square-crop-date').textContent = this.#completedOn === photoDate
				? SQUARE_TEXT.datedByPhoto(displayDate(photoDate))
				: SQUARE_TEXT.datedToday(displayDate(today));
			this.#showStep('crop');
			this.#cropper.start(image, { dateText: displayDate(this.#completedOn), width: this.#squareWidth });
		}
		catch {
			if (thisTurn === this.#turn) {
				this.#showMessages({ errorCode: 'unreadable' });
			}
		}
	}

	/**
	 * Crosses the square off, dated today (FR-10, FR-32).
	 */
	#crossOff() {
		return this.#save(() => ({ completedOn: calendarDateOf(new Date()), photo: null }));
	}

	/**
	 * Finds an element in the dialog.
	 * @param {string} selector - The element's class selector.
	 * @returns {HTMLElement} The element.
	 */
	#find(selector) {
		return this.#dialogEl.querySelector(selector);
	}

	/**
	 * Lets go of the square and its photo once the dialog has closed.
	 */
	#reset() {
		this.#turn += 1;
		this.#image?.close();
		this.#image = null;
		setImagePhoto(this.#find('.square-done-photo'), null);
	}

	/**
	 * Saves the square as complete and closes the dialog, or says why it could not be saved.
	 * @param {function(): {completedOn: string, photo: object|null}} makeCompletion - Gives how the square was completed.
	 */
	async #save(makeCompletion) {
		// A second press while the first is still saving would save the photo twice.
		if (this.#isSaving) {
			return;
		}

		const thisTurn = this.#turn;
		let errorCode;

		this.#isSaving = true;

		try {
			errorCode = await this.#completeSquare(this.#square.id, makeCompletion());
		}
		catch {
			errorCode = 'unreadable';
		}
		finally {
			this.#isSaving = false;
		}

		if (thisTurn !== this.#turn) {
			return;
		}

		if (errorCode) {
			this.#showMessages({ errorCode });
			return;
		}

		this.#dialogEl.close();
	}

	/**
	 * Shows what is happening or what went wrong, or clears both.
	 * @param {object} [messages] - What to show. Anything left out is cleared.
	 * @param {string|null} [messages.errorCode] - A code from SQUARE_ERRORS.
	 * @param {string} [messages.status] - What is happening.
	 */
	#showMessages({ errorCode = null, status = '' } = {}) {
		const errorEl = this.#find('.square-error');

		errorEl.textContent = errorCode ? SQUARE_ERRORS[errorCode] : '';
		errorEl.hidden = !errorCode;
		this.#find('.square-status').textContent = status;
	}

	/**
	 * Shows one step of the dialog and hides the others.
	 * @param {'choose'|'crop'|'done'|'locked'} stepName - The step.
	 */
	#showStep(stepName) {
		this.#showMessages();
		this.#dialogEl.querySelectorAll('[data-step]').forEach((stepEl) => {
			stepEl.hidden = stepEl.dataset.step !== stepName;
		});
	}

	/**
	 * Puts the cropped photo on the square (FR-9).
	 */
	#usePhoto() {
		return this.#save(() => ({ completedOn: this.#completedOn, photo: createPhoto(this.#cropper.cropPhoto()) }));
	}
}
