/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-panel.js
 * Description: Keeps the card on show: its squares, photos and watermark, and the changes the user makes to them.
 *
 * This file is part of Hobby Bingo.
 */

import { startCardExport } from '../backup/card-export.js';
import { findNewBingos } from '../bingo/bingo-lines.js';
import { startDownloadControls } from '../download/download-controls.js';
import { isCardLocked } from '../settings/year-end-lock.js';
import { SquareDialog } from '../square/square-dialog.js';
import { loadSettings } from '../storage/settings-storage.js';
import { CARD_TEXT } from '../strings/en.js';
import { startWatermarkControls } from '../watermark/watermark-controls.js';
import { watermarkLookOf } from '../watermark/watermark-look.js';
import { startDetailsEditor } from './card-details-editor.js';
import { withDetails, withWatermark, withWatermarkLook } from './card-format.js';
import { openPhoto, saveCardChange } from './card-saver.js';
import { showCard, showCardDates, showCardDetails, showSquare } from './card-view.js';

/**
 * The card on show. Every change is saved before it is shown, so what is on screen is always what is stored.
 */
export class CardPanel {
	#card = null;
	#cardEl;
	#editEl;
	#editModeEl;
	#gridEl;
	#hintEl;
	#isEditMode = false;
	#onBingo;
	#onCardSaved;
	#onCardSwitched;
	#onNewCard;
	#resetDownloads;
	#resetExport;
	#squareDialog;
	#squareTemplateEl;
	#watermark;

	/**
	 * Connects the card section's controls.
	 * @param {object} elements - The page elements the card uses.
	 * @param {HTMLElement} elements.backupEl - The section that holds the Export card button.
	 * @param {HTMLElement} elements.cardEl - The section that shows the card.
	 * @param {HTMLDialogElement} elements.detailsDialogEl - The dialog that edits the card's title, year and name.
	 * @param {HTMLElement} elements.downloadsEl - The section that holds the download buttons.
	 * @param {HTMLElement} elements.editEl - The section that holds the button for editing the card's title, year and name.
	 * @param {HTMLElement} elements.editModeEl - The part of the page that holds the Edit Mode toggle.
	 * @param {HTMLDialogElement} elements.squareDialogEl - The dialog a square opens.
	 * @param {HTMLTemplateElement} elements.squareTemplateEl - The template holding one empty square.
	 * @param {HTMLDialogElement} elements.watermarkDialogEl - The dialog that asks before a watermark is removed.
	 * @param {HTMLElement} elements.watermarkFieldEl - The form field that holds the watermark's box and buttons.
	 * @param {HTMLDialogElement} elements.watermarkLookDialogEl - The dialog that adjusts the watermark's size and transparency.
	 * @param {object} listeners - What to tell about the card.
	 * @param {function(import('../bingo/bingo-lines.js').Bingo): void} listeners.onBingo - Called when a change completes a
	 *     row, column or diagonal of the card on show, once the change is showing.
	 * @param {function(import('./card-format.js').Card): void} listeners.onCardSaved - Called with a card each time it is
	 *     shown, or a change to it is saved.
	 * @param {function(): void} listeners.onCardSwitched - Called when another card takes the place of the one on show, or
	 *     the last card has been deleted.
	 * @param {function(): void} listeners.onNewCard - Called each time a card has been made or imported, as it is shown.
	 */
	constructor({
		backupEl, cardEl, detailsDialogEl, downloadsEl, editEl, editModeEl, squareDialogEl, squareTemplateEl, watermarkDialogEl, watermarkFieldEl,
		watermarkLookDialogEl,
	}, { onBingo, onCardSaved, onCardSwitched, onNewCard }) {
		this.#cardEl = cardEl;
		this.#editEl = editEl;
		this.#editModeEl = editModeEl;
		this.#gridEl = cardEl.querySelector('.bingo-card-grid');
		this.#hintEl = cardEl.querySelector('.bingo-card-hint');
		this.#onBingo = onBingo;
		this.#onCardSaved = onCardSaved;
		this.#onCardSwitched = onCardSwitched;
		this.#onNewCard = onNewCard;
		this.#resetDownloads = startDownloadControls(downloadsEl, () => this.#card);
		this.#resetExport = startCardExport(backupEl, () => this.#card);
		this.#squareTemplateEl = squareTemplateEl;
		this.#squareDialog = new SquareDialog(squareDialogEl, (changeCard, photo) => this.#change(changeCard, photo));
		startDetailsEditor({ buttonEl: editEl.querySelector('.card-details-open'), dialogEl: detailsDialogEl }, () => this.#card, (details) =>
			this.#change((card) => withDetails(card, details), null));

		this.#watermark = startWatermarkControls({
			boardEl: cardEl.querySelector('.bingo-card-board'),
			dialogEl: watermarkDialogEl,
			fieldEl: watermarkFieldEl,
			lookDialogEl: watermarkLookDialogEl,
		}, {
			saveLook: (look) => this.#change((card) => withWatermarkLook(card, look), null),
			saveWatermark: (photo) => this.#change((card) => withWatermark(card, photo?.id ?? null), photo),
		});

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
	 * Hides the card on show and everything that works on it, once the last card has been deleted.
	 */
	clear() {
		this.#card = null;
		this.#onCardSwitched();
		this.#cardEl.hidden = true;
		this.#editEl.hidden = true;
		this.#editModeEl.hidden = true;
		this.#watermark.setWatermark(null);
		// With no card there is nothing to put a watermark on, so its buttons are hidden as they are on a locked card.
		this.#watermark.setLocked(true);
		this.#resetDownloads(false);
		this.#resetExport(false);
	}

	/**
	 * Shows the card on show again after the settings have changed: its dates in the chosen format, and whether it is
	 * locked. Nothing is loaded or saved.
	 */
	refresh() {
		if (!this.#card) {
			return;
		}

		showCardDates(this.#gridEl, this.#card.squares);
		this.#showLock();
	}

	/**
	 * Turns Edit Mode on or off (FR-54), which shows or hides the controls that edit the card and its squares.
	 * @param {boolean} isEditMode - True to turn it on.
	 */
	setEditMode(isEditMode) {
		this.#isEditMode = isEditMode;

		if (this.#card) {
			this.#showLock();
		}
	}

	/**
	 * Shows a saved card in place of any card shown before. The card shows at once and its photos follow.
	 * @param {import('./card-format.js').Card} card - The card, as it is in storage.
	 * @returns {Promise<void>} Settles once the photos are showing. It never rejects.
	 */
	async show(card) {
		this.#card = card;
		this.#onCardSwitched();
		showCard(this.#cardEl, card, this.#squareTemplateEl);
		this.#watermark.setWatermark(null);
		this.#watermark.setLook(watermarkLookOf(card));
		this.#showLock();
		this.#resetDownloads(true);
		this.#resetExport(true);
		this.#onCardSaved(card);

		await Promise.all([this.#showWatermark(card), ...card.squares.map((square, index) => (square.photoId ? this.#showSquare(square, index) : null))]);
	}

	/**
	 * Shows a card the user has chosen, and moves focus to its title, so the card is on screen, and keyboard and screen
	 * reader users start from the top of it.
	 * @param {import('./card-format.js').Card} card - The card, as it is in storage.
	 * @returns {Promise<void>} Settles once the photos are showing. It never rejects.
	 */
	async showAndFocus(card) {
		const showing = this.show(card);
		const titleEl = this.#cardEl.querySelector('.bingo-card-title');

		// The title is there at once, so focus does not wait for the photos to load.
		titleEl.focus();
		// Safari can leave the title off screen when the page got shorter just before, as Make a card folded away.
		titleEl.scrollIntoView({ block: 'nearest' });
		await showing;
	}

	/**
	 * Shows a card that has just been made or imported, and moves focus to its title.
	 * @param {import('./card-format.js').Card} card - The card, as it is in storage.
	 * @returns {Promise<void>} Settles once the photos are showing. It never rejects.
	 */
	async showNew(card) {
		// First, because it can fold away part of the page, and focus scrolls to where the title is then.
		this.#onNewCard();
		await this.showAndFocus(card);
	}

	/**
	 * Saves a change to the card on show, then shows its title, name and watermark's look, and every square
	 * that is different, including any that were changed in another tab.
	 * @param {function(import('./card-format.js').Card): import('./card-format.js').Card} changeCard - Gives the changed card.
	 * @param {import('../photo/photo-format.js').Photo|null} photo - A new photo the change uses, or null.
	 * @returns {Promise<string|null>} An error code, or null once the change is saved and showing.
	 */
	async #change(changeCard, photo) {
		// The year can end while the card is open, after its buttons were shown.
		if (this.#isLocked()) {
			this.#showLock();
			return 'locked';
		}

		let savedCard;
		// A bingo is worked out from the copy in storage, so one completed in another tab is not celebrated again here.
		const { card, errorCode } = await saveCardChange(this.#card.id, (storedCard) => {
			savedCard = storedCard;
			return changeCard(storedCard);
		}, photo);

		if (errorCode) {
			return errorCode;
		}

		// Another card may have been shown, or this one deleted, while the change was saving.
		if (card.id !== this.#card?.id) {
			this.#onCardSaved(card);
			return null;
		}

		const oldSquares = this.#card.squares;

		this.#card = card;
		this.#onCardSaved(card);
		showCardDetails(this.#cardEl, card);
		this.#watermark.setLook(watermarkLookOf(card));
		// A different year can lock or unlock the card.
		this.#showLock();
		this.#resetDownloads(true);
		this.#resetExport(true);
		await Promise.all(card.squares.map((square, index) => {
			const { completedOn, goal, photoId } = oldSquares[index];
			const isShown = square.completedOn === completedOn && square.goal === goal && square.photoId === photoId;

			return isShown ? null : this.#showSquare(square, index);
		}));

		const bingo = findNewBingos(savedCard, card);

		// Another card may have been shown while the photos loaded.
		if (bingo.lines.length > 0 && card.id === this.#card?.id) {
			this.#onBingo(bingo);
		}

		return null;
	}

	/**
	 * Tells whether the card on show is locked because its year has ended (FR-46), as the settings stand now.
	 * @returns {boolean} True when the card cannot be changed.
	 */
	#isLocked() {
		return isCardLocked(this.#card, loadSettings().yearEnd, new Date());
	}

	/**
	 * Opens the dialog for a square, and puts focus back on the square afterwards.
	 * @param {number} index - The square's place in reading order.
	 */
	#openSquare(index) {
		const buttonEl = this.#gridEl.children[index].querySelector('.square-button');
		const square = this.#card.squares[index];
		const isLocked = this.#isLocked();

		// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to.
		buttonEl.focus();
		this.#squareDialog.open(square, {
			canEdit: this.#isEditMode && !isLocked,
			lockedText: isLocked ? CARD_TEXT.locked(this.#card.year) : null,
			photoLoad: openPhoto(square.photoId),
			squares: this.#card.squares,
			squareWidth: buttonEl.clientWidth,
		});
	}

	/**
	 * Shows whether the card on show is locked: the line under its title, the Edit Mode toggle, and the buttons that
	 * change its details, which also need Edit Mode, and its watermark, which do not.
	 */
	#showLock() {
		const isLocked = this.#isLocked();

		this.#hintEl.textContent = isLocked ? CARD_TEXT.locked(this.#card.year) : CARD_TEXT.hint;
		this.#editModeEl.hidden = isLocked;
		this.#editEl.hidden = isLocked || !this.#isEditMode;
		this.#watermark.setLocked(isLocked);
	}

	/**
	 * Shows a square as it is now, once its photo, if it has one, has loaded.
	 * @param {import('./card-format.js').Square} square - The square.
	 * @param {number} index - The square's place in reading order.
	 */
	async #showSquare(square, index) {
		const squareEl = this.#gridEl.children[index];
		const photo = await openPhoto(square.photoId);
		const currentSquare = this.#card?.squares[index];

		// Another card may have been shown, or the photo changed, while this one loaded.
		if (currentSquare?.id === square.id && currentSquare.photoId === square.photoId) {
			showSquare(squareEl, currentSquare, photo);
		}
	}

	/**
	 * Shows the card's watermark, if it has one, once it has loaded.
	 * @param {import('./card-format.js').Card} card - The card.
	 */
	async #showWatermark(card) {
		const photo = await openPhoto(card.watermarkPhotoId);

		// The card or its watermark may have been changed while this one loaded.
		if (photo && this.#card?.watermarkPhotoId === photo.id) {
			this.#watermark.setWatermark(photo);
		}
	}
}
