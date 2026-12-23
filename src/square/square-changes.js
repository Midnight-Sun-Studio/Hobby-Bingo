/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-changes.js
 * Description: The changes that can be made to a card's squares after it is made: goals, dates, undoing and photos.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Gives a copy of a card with some squares changed, as long as each is still as it was on screen. The app can be open
 * in two tabs, and a change made in the other one must not be lost without the user seeing it first.
 * @param {import('../card/card-format.js').Card} card - The card, as it is in storage.
 * @param {{changes: object, square: import('../card/card-format.js').Square}[]} edits - Each square as it was on
 *     screen, and the fields to change.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if a square has changed since, or is no longer on the card.
 */
function editSquares(card, edits) {
	const savedSquares = new Map(card.squares.map((square) => [square.id, square]));

	if (!edits.every(({ square }) => isAsShown(savedSquares.get(square.id), square))) {
		throw new DOMException('The square has changed since it was shown.', 'SquareChangedError');
	}

	const changesById = new Map(edits.map(({ changes, square }) => [square.id, changes]));

	return { ...card, squares: card.squares.map((square) => (changesById.has(square.id) ? { ...square, ...changesById.get(square.id) } : square)) };
}

/**
 * Tells whether a saved square still has the goal, date and photo it was shown with.
 * @param {import('../card/card-format.js').Square|undefined} savedSquare - The square in storage, if it is there.
 * @param {import('../card/card-format.js').Square} shownSquare - The square as it was on screen.
 * @returns {boolean} True when nothing the user can see has changed.
 */
function isAsShown(savedSquare, shownSquare) {
	return Boolean(savedSquare) && ['completedOn', 'goal', 'photoId'].every((field) => (savedSquare[field] ?? null) === (shownSquare[field] ?? null));
}

/**
 * Gives a copy of a card with a completed square's date changed (FR-33).
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {import('../card/card-format.js').Square} square - The square, as it was on screen.
 * @param {string} completedOn - The new date, as YYYY-MM-DD.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if the square has changed since it was shown.
 */
export function withCompletionDate(card, square, completedOn) {
	return editSquares(card, [{ changes: { completedOn }, square }]);
}

/**
 * Gives a copy of a card with a square's goal changed (FR-20).
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {import('../card/card-format.js').Square} square - The square, as it was on screen.
 * @param {string} goal - The new goal.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if the square has changed since it was shown.
 */
export function withGoal(card, square, goal) {
	return editSquares(card, [{ changes: { goal }, square }]);
}

/**
 * Gives a copy of a card with a photo and its date moved to another square (FR-34). The other square's own photo or
 * cross and date, if it is complete, come back the other way, so moving a photo never deletes anything.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {import('../card/card-format.js').Square} fromSquare - The square the photo is on, as it was on screen.
 * @param {import('../card/card-format.js').Square} toSquare - The square to move it to, as it was on screen.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if either square has changed since it was shown.
 */
export function withMovedPhoto(card, fromSquare, toSquare) {
	return editSquares(card, [
		{ changes: { completedOn: toSquare.completedOn ?? null, photoId: toSquare.photoId ?? null }, square: fromSquare },
		{ changes: { completedOn: fromSquare.completedOn, photoId: fromSquare.photoId }, square: toSquare },
	]);
}

/**
 * Gives a copy of a card with a completed square made to do again (FR-34). Its photo is deleted when the card is saved.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {import('../card/card-format.js').Square} square - The square, as it was on screen.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if the square has changed since it was shown.
 */
export function withoutCompletion(card, square) {
	return editSquares(card, [{ changes: { completedOn: null, photoId: null }, square }]);
}

/**
 * Gives a copy of a card with a new photo on a completed square (FR-34), in place of its old photo or its cross. The
 * square keeps its date, which the user may have corrected.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @param {import('../card/card-format.js').Square} square - The square, as it was on screen.
 * @param {string} photoId - The ID of the new photo's record.
 * @returns {import('../card/card-format.js').Card} The changed card. The card passed in is left unchanged.
 * @throws {DOMException} SquareChangedError if the square has changed since it was shown.
 */
export function withSquarePhoto(card, square, photoId) {
	return editSquares(card, [{ changes: { photoId }, square }]);
}
