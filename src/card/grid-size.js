/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        grid-size.js
 * Description: The grid sizes a card can have, and working a card's size out from its squares.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The number of squares along each side of a card unless a larger grid is chosen (FR-16).
 * @type {number}
 */
export const DEFAULT_GRID_SIZE = 5;

/**
 * The numbers of squares a card can have along each side, smallest first (FR-16, FR-17). They are odd, so that every
 * card has a centre square.
 * @type {ReadonlyArray<number>}
 */
export const GRID_SIZES = Object.freeze([DEFAULT_GRID_SIZE, 7, 9]);

/**
 * Finds a card's size from its squares. The size is not stored on the card, so the two can never disagree.
 * @param {Array} squares - The card's squares.
 * @returns {number} The number of squares along each side.
 */
export function gridSizeOf(squares) {
	return Math.sqrt(squares.length);
}

/**
 * Tells whether a number of squares fills one of the grid sizes.
 * @param {number} squareCount - The number of squares.
 * @returns {boolean} True when a card can have that many squares.
 */
export function isGridSquareCount(squareCount) {
	return GRID_SIZES.some((size) => size * size === squareCount);
}
