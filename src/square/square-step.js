/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        square-step.js
 * Description: Chooses the step a square's dialog opens on, from the square and whether its card is locked.
 *
 * This file is part of Hobby Bingo.
 */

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
