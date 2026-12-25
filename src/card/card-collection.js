/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-collection.js
 * Description: The user's set of cards: its order, how each card is described, and which one opens with the app.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle } from './card-details.js';
import { latestCard } from './card-format.js';

/**
 * Describes a card in one line, to tell it apart from the user's other cards.
 * @param {import('./card-format.js').Card} card - The card.
 * @returns {string} The title with its year, then the name or nickname if it has one.
 */
export function cardLabel(card) {
	return [formatCardTitle(card), card.name].filter(Boolean).join(', ');
}

/**
 * Picks the card to open with the app: the one that was open last, or the one changed last when that is not known, as
 * the first time after an update from version 1, or it has been deleted.
 * @param {import('./card-format.js').Card[]} cards - The saved cards.
 * @param {string|null} openCardId - The ID of the card that was open last, or null.
 * @returns {import('./card-format.js').Card|null} The card, or null when there are none.
 */
export function cardToOpen(cards, openCardId) {
	return cards.find(({ id }) => id === openCardId) ?? latestCard(cards);
}

/**
 * Compares two cards for sortCards.
 * @param {import('./card-format.js').Card} card - One card.
 * @param {import('./card-format.js').Card} otherCard - The other card.
 * @returns {number} Less than 0 when card comes first, or more than 0 when otherCard does.
 */
function compareCards(card, otherCard) {
	// A stored card is not checked for a title and year, and one without them must not stop the others from showing.
	return (otherCard.year ?? 0) - (card.year ?? 0) ||
		(card.title ?? '').localeCompare(otherCard.title ?? '') ||
		(card.name ?? '').localeCompare(otherCard.name ?? '') ||
		// Cards that look alike stay in the same order each time.
		card.id.localeCompare(otherCard.id);
}

/**
 * Puts cards in the order they are listed: the latest year first, then by title, then by name.
 * @param {import('./card-format.js').Card[]} cards - The cards.
 * @returns {import('./card-format.js').Card[]} The sorted cards. The list passed in is left unchanged.
 */
export function sortCards(cards) {
	return [...cards].sort(compareCards);
}

/**
 * Gives a copy of a list of cards that holds a new card, or the new copy of a card already in it.
 * @param {import('./card-format.js').Card[]} cards - The cards.
 * @param {import('./card-format.js').Card} card - The new or changed card.
 * @returns {import('./card-format.js').Card[]} The new list. The list passed in is left unchanged.
 */
export function withCard(cards, card) {
	return [...cards.filter(({ id }) => id !== card.id), card];
}
