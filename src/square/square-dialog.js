/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-dialog.js
 * Description: The dialog a square opens: crosses the square off, adds or changes its photo, or shows how it was completed and offers edits.
 *
 * This file is part of Hobby Bingo.
 */

import { withCompletedSquare } from '../card/card-format.js';
import { gridSizeOf } from '../card/grid-size.js';
import { PhotoCropper } from '../photo/photo-cropper.js';
import { completionDateOf, readPhotoDate } from '../photo/photo-date.js';
import { createPhoto } from '../photo/photo-format.js';
import { openImage, setImagePhoto } from '../photo/photo-image.js';
import { displayDate } from '../settings/date-display.js';
import { calendarDateOf } from '../shared/calendar-date.js';
import { SQUARE_ERRORS, SQUARE_TEXT } from '../strings/en.js';
import { withSquarePhoto } from './square-changes.js';
import { startSquareEdits } from './square-edits.js';
import { offeredEdits, openingStep } from './square-step.js';

// The button for each edit that offeredEdits can list.
const EDIT_BUTTONS = {
	date: '.square-edit-date',
	goal: '.square-edit-goal',
	move: '.square-move-photo',
	photo: '.square-edit-photo',
	undo: '.square-undo',
};

/**
 * Saves a change to the card. It gives null once it is saved, or an error code from SQUARE_ERRORS.
 * @callback SaveChange
 * @param {function(import('../card/card-format.js').Card): import('../card/card-format.js').Card} changeCard - Gives the
 *     changed card.
 * @param {import('../photo/photo-format.js').Photo|null} photo - A new photo the change uses, or null.
 * @returns {Promise<string|null>} The error code, or null.
 */

/**
 * The dialog that marks a square complete or changes it. It opens on one of three steps: 'choose' for a square still to
 * do, 'done' for a square that is already complete, and 'locked' for a square still to do on a card that can no longer
 * be changed. Picking a photo leads to 'crop', and then 'replace' when the square already has one. square-edits.js runs
 * the steps for the other changes.
 */
export class SquareDialog {
	#completedOn = null;
	#cropper;
	#dialogEl;
	#image = null;
	#isSaving = false;
	#saveChange;
	#square = null;
	#squares = [];
	#squareWidth = 0;
	// Counts each opening, closing, photo choice and edit step, so a photo that was slow to open is dropped if it is no
	// longer wanted.
	#turn = 0;

	/**
	 * Connects the dialog's controls.
	 * @param {HTMLDialogElement} dialogEl - The dialog.
	 * @param {SaveChange} saveChange - Saves a change to the card.
	 */
	constructor(dialogEl, saveChange) {
		const inputEl = dialogEl.querySelector('.square-photo-input');

		this.#dialogEl = dialogEl;
		this.#cropper = new PhotoCropper(dialogEl.querySelector('.photo-crop'));
		this.#saveChange = saveChange;

		dialogEl.querySelectorAll('.square-add-photo, .square-edit-photo').forEach((buttonEl) => buttonEl.addEventListener('click', () => inputEl.click()));
		dialogEl.querySelector('.square-cross-off').addEventListener('click', () => this.#crossOff());
		dialogEl.querySelector('.square-use-photo').addEventListener('click', () => this.#usePhoto());
		dialogEl.querySelector('.square-replace-photo').addEventListener('click', () => this.#savePhoto());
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
		startSquareEdits(dialogEl, {
			getSquare: () => this.#square,
			getSquares: () => this.#squares,
			save: (changeCard) => this.#save(() => ({ changeCard, photo: null })),
			showStep: (stepName) => {
				// A new photo still opening is no longer wanted once another change is started.
				this.#turn += 1;
				this.#showStep(stepName);
			},
		});
	}

	/**
	 * Opens the dialog for a square.
	 * @param {import('../card/card-format.js').Square} square - The square.
	 * @param {object} context - What the dialog needs to know about the square's card.
	 * @param {boolean} context.canEdit - True to offer the edits: Edit Mode is on (FR-54) and the card is not locked. A
	 *     square still to do can be marked complete either way.
	 * @param {string|null} context.lockedText - Why the card is locked, or null when it is not. A locked card's squares
	 *     still to do show this in place of the ways to mark them.
	 * @param {Promise<import('../photo/photo-format.js').Photo|null>} context.photoLoad - The square's photo, if it has one.
	 *     The dialog opens at once and shows the photo when it has loaded. It must not reject.
	 * @param {import('../card/card-format.js').Square[]} context.squares - All the card's squares, in reading order.
	 * @param {number} context.squareWidth - The square's width on the card, in CSS pixels.
	 */
	async open(square, { canEdit, lockedText, photoLoad, squares, squareWidth }) {
		const edits = offeredEdits(square, canEdit);

		this.#turn += 1;
		this.#square = square;
		this.#squares = squares;
		this.#squareWidth = squareWidth;
		this.#find('.square-dialog-goal').textContent = square.goal;
		this.#find('.square-locked-text').textContent = lockedText ?? '';
		this.#find('.square-edit-photo').textContent = square.photoId ? SQUARE_TEXT.changePhoto : SQUARE_TEXT.addPhoto;
		Object.entries(EDIT_BUTTONS).forEach(([edit, selector]) => {
			this.#find(selector).hidden = !edits.includes(edit);
		});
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
			// A completed square keeps its date, which the user may have corrected.
			this.#completedOn = this.#square.completedOn ?? completionDateOf(photoDate, today);
			this.#find('.square-crop-date').textContent = this.#cropDateText(photoDate);
			this.#showStep('crop');
			this.#cropper.start(image, {
				dateText: displayDate(this.#completedOn), gridSize: gridSizeOf(this.#squares), width: this.#squareWidth,
			});
		}
		catch {
			if (thisTurn === this.#turn) {
				this.#showMessages({ errorCode: 'unreadable' });
			}
		}
	}

	/**
	 * Says which date the square will have once the photo being cropped is on it.
	 * @param {string|null} photoDate - The day the photo was taken, or null when it does not say.
	 * @returns {string} The text to show.
	 */
	#cropDateText(photoDate) {
		const date = displayDate(this.#completedOn);

		if (this.#square.completedOn) {
			return SQUARE_TEXT.keepsDate(date);
		}

		return this.#completedOn === photoDate ? SQUARE_TEXT.datedByPhoto(date) : SQUARE_TEXT.datedToday(date);
	}

	/**
	 * Crosses the square off, dated today (FR-10, FR-32).
	 * @returns {Promise<void>} Settles once the change is saved, or the dialog says why it was not.
	 */
	#crossOff() {
		const { id } = this.#square;

		return this.#save(() => ({ changeCard: (card) => withCompletedSquare(card, id, { completedOn: calendarDateOf(new Date()) }), photo: null }));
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
	 * Saves a change to the card and closes the dialog, or says why it could not be saved.
	 * @param {function(): {changeCard: function(object): object, photo: object|null}} makeChange - Gives the change and the
	 *     new photo it uses, if any.
	 */
	async #save(makeChange) {
		// A second press while the first is still saving would save the photo twice.
		if (this.#isSaving) {
			return;
		}

		const thisTurn = this.#turn;
		let errorCode;

		this.#isSaving = true;

		try {
			const { changeCard, photo } = makeChange();

			errorCode = await this.#saveChange(changeCard, photo);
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
	 * Saves the cropped photo on the square: marking it complete (FR-9), or in place of its old photo or cross (FR-34).
	 * @returns {Promise<void>} Settles once the change is saved, or the dialog says why it was not.
	 */
	#savePhoto() {
		const completedOn = this.#completedOn;
		const square = this.#square;

		return this.#save(() => {
			const photo = createPhoto(this.#cropper.cropPhoto());
			const changeCard = square.completedOn
				? (card) => withSquarePhoto(card, square, photo.id)
				: (card) => withCompletedSquare(card, square.id, { completedOn, photoId: photo.id });

			return { changeCard, photo };
		});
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
	 * Shows one step of the dialog and hides the others, moving focus to its first control because the button that led
	 * here is now hidden.
	 * @param {string} stepName - The step, as named by a data-step attribute in the dialog.
	 */
	#showStep(stepName) {
		this.#showMessages();
		this.#dialogEl.querySelectorAll('[data-step]').forEach((stepEl) => {
			stepEl.hidden = stepEl.dataset.step !== stepName;
		});
		this.#find(`[data-step='${stepName}']`).querySelector('button, input, select').focus();
	}

	/**
	 * Puts the cropped photo on the square, asking first when that deletes the photo already there.
	 */
	#usePhoto() {
		if (this.#square.photoId) {
			this.#showStep('replace');
			return;
		}

		this.#savePhoto();
	}
}
