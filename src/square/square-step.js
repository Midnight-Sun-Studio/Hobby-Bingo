/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-step.js
 * Description: Chooses the step a square's dialog opens on, and the edits it offers.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Lists the ways a square can be edited: a new goal while it is still to do (FR-20), and corrections once it is
 * complete (FR-33, FR-34).
 * @param {import('../card/card-format.js').Square} square - The square.
 * @param {boolean} canEdit - True when Edit Mode is on (FR-54) and the card is not locked (FR-46).
 * @returns {('date'|'goal'|'move'|'photo'|'undo')[]} The edits to offer. There are none when the card cannot be edited.
 */
export function offeredEdits(square, canEdit) {
	if (!canEdit) {
		return [];
	}

	if (!square.completedOn) {
		return ['goal'];
	}

	return square.photoId ? ['date', 'move', 'photo', 'undo'] : ['date', 'photo', 'undo'];
}

/**
 * Chooses the step a square's dialog opens on.
 * @param {import('../card/card-format.js').Square} square - The square.
 * @param {boolean} isLocked - True when the card is locked because its year has ended (FR-46).
 * @returns {'choose'|'done'|'locked'} done for a completed square, which can be looked at even on a locked card, locked
 *     for a square still to do on a locked card, otherwise choose.
 */
export function openingStep(square, isLocked) {
	if (square.completedOn) {
		return 'done';
	}

	return isLocked ? 'locked' : 'choose';
}
