/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        shuffle.js
 * Description: Random picks and shuffles that take their random numbers from the caller, so tests can repeat them.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Picks a random position in a list.
 * @param {number} length - How many items the list has. Must be at least 1.
 * @param {function(): number} random - Gives numbers from 0 up to, but not including, 1, like Math.random.
 * @returns {number} A whole number from 0 to length - 1.
 */
export function pickIndex(length, random) {
	return Math.floor(random() * length);
}

/**
 * Shuffles a list with the Fisher-Yates method, so every order is equally likely.
 * @template T
 * @param {T[]} items - The items to shuffle.
 * @param {function(): number} random - Gives numbers from 0 up to, but not including, 1, like Math.random.
 * @returns {T[]} A new list holding the same items in a random order. The list passed in is left unchanged.
 */
export function shuffle(items, random) {
	const shuffled = [...items];

	for (let last = shuffled.length - 1; last > 0; last -= 1) {
		const other = pickIndex(last + 1, random);

		[shuffled[last], shuffled[other]] = [shuffled[other], shuffled[last]];
	}

	return shuffled;
}
