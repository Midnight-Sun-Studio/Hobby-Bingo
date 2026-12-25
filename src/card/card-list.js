/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-list.js
 * Description: The Your cards list: shows every saved card, switches between them and deletes them.
 *
 * This file is part of Hobby Bingo.
 */

import { withOpenCard } from '../page-layout/page-layout-format.js';
import { askDialog } from '../shared/ask-dialog.js';
import { loadPageLayout, savePageLayout } from '../storage/page-layout-storage.js';
import { CARD_LIST_ERRORS, CARD_LIST_TEXT } from '../strings/en.js';
import { cardLabel, sortCards, withCard } from './card-collection.js';
import { formatCardTitle } from './card-details.js';
import { latestCard } from './card-format.js';
import { deleteSavedCard, openSavedCards } from './card-saver.js';

// The value of the dialog's Delete card button, which the dialog reports when it closes.
const DELETE_ANSWER = 'delete';

/**
 * The list of the user's cards (FR-5). The page has one card on show at a time, and the list switches between them.
 */
export class CardList {
	#cardPanel = null;
	#cards = [];
	#dialogEl;
	// Counts the changes to the list, so a card that was slow to open is dropped if something newer has happened since.
	#changeCount = 0;
	#errorEl;
	#hintEl;
	#itemTemplateEl;
	#listEl;
	#sectionEl;
	#sections;

	/**
	 * Finds the list's parts. Call start before anything else.
	 * @param {object} elements - The page elements the list uses.
	 * @param {HTMLDialogElement} elements.dialogEl - The dialog that asks before a card is deleted.
	 * @param {HTMLTemplateElement} elements.itemTemplateEl - The template holding one empty list item.
	 * @param {HTMLElement} elements.sectionEl - The section that holds the list. It shows while there is a card.
	 * @param {ReturnType<typeof import('../page-layout/collapsible-sections.js').startCollapsibleSections>} sections -
	 *     Opens Make a card once the last card is deleted.
	 */
	constructor({ dialogEl, itemTemplateEl, sectionEl }, sections) {
		this.#dialogEl = dialogEl;
		this.#errorEl = sectionEl.querySelector('.card-list-error');
		this.#hintEl = sectionEl.querySelector('.card-list-hint');
		this.#itemTemplateEl = itemTemplateEl;
		this.#listEl = sectionEl.querySelector('.card-list-items');
		this.#sectionEl = sectionEl;
		this.#sections = sections;
	}

	/**
	 * Lists the saved cards, in place of any listed before.
	 * @param {import('./card-format.js').Card[]} cards - Every saved card.
	 */
	setCards(cards) {
		this.#changeCount += 1;
		this.#cards = cards;
		this.#showItems();
	}

	/**
	 * Connects the list to the card on show. The two need each other, so this comes after both are made.
	 * @param {import('./card-panel.js').CardPanel} cardPanel - Shows the card. It must call update as it shows or saves one.
	 */
	start(cardPanel) {
		this.#cardPanel = cardPanel;
	}

	/**
	 * Lists a card that has just been shown or saved, and remembers which card is on show for the next visit.
	 * @param {import('./card-format.js').Card} card - The card, as it is in storage.
	 */
	update(card) {
		const { cardId } = this.#cardPanel;

		this.#showError(null);
		this.setCards(withCard(this.#cards, card));

		if (card.id === cardId) {
			// If the browser blocks storage, the card changed last opens next time instead.
			savePageLayout(withOpenCard(loadPageLayout(), cardId));
		}
	}

	/**
	 * Builds the list item for a card.
	 * @param {import('./card-format.js').Card} card - The card.
	 * @returns {HTMLElement} The item, with its buttons connected.
	 */
	#buildItem(card) {
		const itemEl = this.#itemTemplateEl.content.cloneNode(true).firstElementChild;
		const deleteEl = itemEl.querySelector('.card-list-delete');
		const nameEl = itemEl.querySelector('.card-list-name');
		const openEl = itemEl.querySelector('.card-list-open');

		itemEl.querySelector('.card-list-title').textContent = formatCardTitle(card);
		nameEl.textContent = card.name ?? '';
		nameEl.hidden = !card.name;
		deleteEl.setAttribute('aria-label', CARD_LIST_TEXT.deleteButton(cardLabel(card)));

		if (card.id === this.#cardPanel.cardId) {
			openEl.setAttribute('aria-current', 'true');
			itemEl.querySelector('.card-list-current').hidden = false;
		}

		deleteEl.addEventListener('click', () => this.#delete(card, deleteEl));
		openEl.addEventListener('click', () => this.#open(card.id));

		return itemEl;
	}

	/**
	 * Deletes a card once the user agrees.
	 * @param {import('./card-format.js').Card} card - The card.
	 * @param {HTMLButtonElement} deleteEl - The button that was pressed.
	 */
	async #delete(card, deleteEl) {
		this.#dialogEl.querySelector('.delete-card-text').textContent = CARD_LIST_TEXT.deleteQuestion(cardLabel(card));
		// Safari does not focus a button when it is clicked, so the browser would not know where to return focus to.
		deleteEl.focus();

		if (await askDialog(this.#dialogEl) !== DELETE_ANSWER) {
			return;
		}

		const { cards, errorCode } = await deleteSavedCard(card.id);

		this.#showError(errorCode ? 'deleteFailed' : null);

		if (errorCode) {
			return;
		}

		const showing = this.#showWithout(card.id, cards);

		// The Delete button is gone, so focus moves to a heading.
		this.#sections.focus(cards.length === 0 ? 'maker' : 'cards');
		await showing;
	}

	/**
	 * Shows the card the user chose, as it is in storage now, because it may have been changed in another tab.
	 * @param {string} cardId - The card's ID.
	 */
	async #open(cardId) {
		this.#changeCount += 1;

		const thisChange = this.#changeCount;
		const { cards, errorCode } = await openSavedCards();

		if (thisChange !== this.#changeCount) {
			return;
		}

		if (errorCode) {
			this.#showError('openFailed');
			return;
		}

		const card = cards.find(({ id }) => id === cardId);

		if (!card) {
			const showing = this.#showWithout(cardId, cards);

			// After the page has changed, because showing another card clears the message.
			this.#showError('missing');
			this.#sections.focus('cards');
			await showing;
			return;
		}

		this.setCards(cards);
		await this.#cardPanel.showAndFocus(card);
	}

	/**
	 * Shows what went wrong under the list, or clears it.
	 * @param {string|null} errorCode - A code from CARD_LIST_ERRORS, or null.
	 */
	#showError(errorCode) {
		this.#errorEl.textContent = errorCode ? CARD_LIST_ERRORS[errorCode] : '';
		this.#errorEl.hidden = !errorCode;
		this.#showSection();
	}

	/**
	 * Shows the list as it is now.
	 */
	#showItems() {
		this.#listEl.replaceChildren(...sortCards(this.#cards).map((card) => this.#buildItem(card)));
		this.#showSection();
	}

	/**
	 * Shows the section while there is a card, or a message about one that has gone.
	 */
	#showSection() {
		const hasCards = this.#cards.length > 0;

		this.#hintEl.hidden = !hasCards;
		this.#sectionEl.hidden = !hasCards && this.#errorEl.hidden;
	}

	/**
	 * Shows the page without a card that has been deleted, here or in another tab. When it was on show, the card changed
	 * last takes its place. With no cards left, the page goes back to how it was before there was one.
	 * @param {string} deletedCardId - The deleted card's ID.
	 * @param {import('./card-format.js').Card[]} cards - The cards that are left.
	 */
	async #showWithout(deletedCardId, cards) {
		this.setCards(cards);

		if (cards.length === 0) {
			this.#cardPanel.clear();
			this.#sections.showForCard(false);
			return;
		}

		if (this.#cardPanel.cardId === deletedCardId) {
			await this.#cardPanel.show(latestCard(cards));
		}
	}
}
