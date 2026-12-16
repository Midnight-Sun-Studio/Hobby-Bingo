/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-panel.js
 * Description: Keeps the card on show: its squares, photos and watermark, and the changes the user makes to them.
 *
 * This file is part of Hobby Bingo.
 */

import { startDownloadControls } from '../download/download-controls.js';
import { SquareDialog } from '../square/square-dialog.js';
import { startWatermarkControls } from '../watermark/watermark-controls.js';
import { withCompletedSquare, withWatermark } from './card-format.js';
import { openPhoto, saveCardChange } from './card-saver.js';
import { showCard, showSquare } from './card-view.js';

/**
 * The card on show. Every change is saved before it is shown, so what is on screen is always what is stored.
 */
export class CardPanel {
	#card = null;
	#cardEl;
	#gridEl;
	#resetDownloads;
	#setWatermark;
	#squareDialog;
	#squareTemplateEl;

	/**
	 * Connects the card section's controls.
	 * @param {object} elements - The page elements the card uses.
	 * @param {HTMLElement} elements.cardEl - The section that shows the card.
	 * @param {HTMLElement} elements.downloadsEl - The section that holds the download buttons.
	 * @param {HTMLDialogElement} elements.squareDialogEl - The dialog a square opens.
	 * @param {HTMLTemplateElement} elements.squareTemplateEl - The template holding one empty square.
	 * @param {HTMLDialogElement} elements.watermarkDialogEl - The dialog that asks before a watermark is removed.
	 * @param {HTMLElement} elements.watermarkFieldEl - The form field that holds the watermark's box and buttons.
	 */
	constructor({ cardEl, downloadsEl, squareDialogEl, squareTemplateEl, watermarkDialogEl, watermarkFieldEl }) {
		this.#cardEl = cardEl;
		this.#gridEl = cardEl.querySelector('.bingo-card-grid');
		this.#resetDownloads = startDownloadControls(downloadsEl, () => this.#card);
		this.#squareTemplateEl = squareTemplateEl;
		this.#squareDialog = new SquareDialog(squareDialogEl, (squareId, { completedOn, photo }) =>
			this.#change((card) => withCompletedSquare(card, squareId, { completedOn, photoId: photo?.id }), photo));
		const watermarkEls = { dialogEl: watermarkDialogEl, fieldEl: watermarkFieldEl, imageEl: cardEl.querySelector('.card-watermark') };

		this.#setWatermark = startWatermarkControls(watermarkEls, (photo) =>
			this.#change((card) => withWatermark(card, photo?.id ?? null), photo));

		this.#gridEl.addEventListener('click', (event) => {
			const squareEl = event.target.closest('.square-button')?.closest('.card-square');

			if (squareEl) {
				this.#openSquare([...this.#gridEl.children].indexOf(squareEl));
			}
		});
	}

	/**
	 * Tells which card is on show.
	 * @returns {string|null} The card's ID, or null when no card is on show.
	 */
	get cardId() {
		return this.#card?.id ?? null;
	}

	/**
	 * Shows a saved card in place of any card shown before. The card shows at once and its photos follow.
	 * @param {import('./card-format.js').Card} card - The card, as it is in storage.
	 * @returns {Promise<void>} Settles once the photos are showing. It never rejects.
	 */
	async show(card) {
		this.#card = card;
		showCard(this.#cardEl, card, this.#squareTemplateEl);
		this.#setWatermark(null);
		this.#resetDownloads();

		await Promise.all([this.#showWatermark(card), ...card.squares.map((square, index) => this.#showPhoto(square, index))]);
	}

	/**
	 * Saves a change to the card on show, then shows every square that is different, including any that were marked in
	 * another tab.
	 * @param {function(import('./card-format.js').Card): import('./card-format.js').Card} changeCard - Gives the changed card.
	 * @param {import('../photo/photo-format.js').Photo|null} photo - A new photo the change uses, or null.
	 * @returns {Promise<string|null>} An error code, or null once the change is saved and showing.
	 */
	async #change(changeCard, photo) {
		const { card, errorCode } = await saveCardChange(this.#card.id, changeCard, photo);

		if (errorCode) {
			return errorCode;
		}

		// A new card may have been made while the change was saving.
		if (card.id !== this.#card.id) {
			return null;
		}

		const oldSquares = this.#card.squares;

		this.#card = card;
		this.#resetDownloads();
		await Promise.all(card.squares.map((square, index) => {
			const { completedOn, photoId } = oldSquares[index];

			if (square.completedOn === completedOn && square.photoId === photoId) {
				return null;
			}

			showSquare(this.#gridEl.children[index], square);
			return this.#showPhoto(square, index);
		}));

		return null;
	}

	/**
	 * Opens the dialog for a square, and puts focus back on the square afterwards.
	 * @param {number} index - The square's place in reading order.
	 */
	#openSquare(index) {
		const buttonEl = this.#gridEl.children[index].querySelector('.square-button');
		const square = this.#card.squares[index];

		// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to.
		buttonEl.focus();
		this.#squareDialog.open(square, openPhoto(square.photoId), buttonEl.clientWidth);
	}

	/**
	 * Shows a square's photo, if it has one, once it has loaded.
	 * @param {import('./card-format.js').Square} square - The square.
	 * @param {number} index - The square's place in reading order.
	 */
	async #showPhoto(square, index) {
		if (!square.photoId) {
			return;
		}

		const squareEl = this.#gridEl.children[index];

		showSquare(squareEl, square, await openPhoto(square.photoId));
	}

	/**
	 * Shows the card's watermark, if it has one, once it has loaded.
	 * @param {import('./card-format.js').Card} card - The card.
	 */
	async #showWatermark(card) {
		const photo = await openPhoto(card.watermarkPhotoId);

		// The card or its watermark may have been changed while this one loaded.
		if (photo && this.#card.watermarkPhotoId === photo.id) {
			this.#setWatermark(photo);
		}
	}
}
