/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-details.js
 * Description: A new card's title, year and name: the years on offer, checking what was entered and the title shown.
 *
 * This file is part of Hobby Bingo.
 */

// getMonth() counts from 0, so 11 is December.
const DECEMBER = 11;

/**
 * The longest card name or nickname, in characters, so it fits on one line above the card on a phone.
 * @type {number}
 */
export const NAME_MAX_LENGTH = 40;

/**
 * The longest card title, in characters, leaving room for the year on two lines above the card on a phone.
 * @type {number}
 */
export const TITLE_MAX_LENGTH = 60;

/**
 * A new card's details, checked and ready to go on the card.
 * @typedef {object} CardDetails
 * @property {string} title - The title, without surrounding spaces.
 * @property {number} year - The calendar year the card is for.
 * @property {string} [name] - The name or nickname, left out when none was given.
 */

/**
 * What is wrong with each field that was entered, by field name. Each problem is a code the strings module turns into
 * a message: 'missing', 'tooLong' or 'notOffered'.
 * @typedef {object} CardDetailErrors
 * @property {string} [title] - 'missing' or 'tooLong'.
 * @property {string} [name] - 'tooLong'.
 * @property {string} [year] - 'notOffered'.
 */

/**
 * Lists the years a new card can be for: this year, and next year so a card can be made ahead of New Year. A card
 * for a past year is not offered, because its year has already ended (FR-2).
 * @param {Date} now - The current time. The year is read in the device's own time zone.
 * @returns {number[]} This year, then next year.
 */
export function cardYearChoices(now) {
	const year = now.getFullYear();

	return [year, year + 1];
}

/**
 * Chooses the year a new card starts on: next year in December, when people make next year's card ahead of New Year,
 * and this year in every other month. It is always one of the years cardYearChoices offers.
 * @param {Date} now - The current time. The month and year are read in the device's own time zone.
 * @returns {number} The year to choose first.
 */
export function defaultCardYear(now) {
	const year = now.getFullYear();

	return now.getMonth() === DECEMBER ? year + 1 : year;
}

/**
 * Lists the years a card that is already made can be changed to: the years a new card can have, and the card's own
 * year, which may have ended.
 * @param {number|undefined} cardYear - The card's year.
 * @param {Date} now - The current time. The year is read in the device's own time zone.
 * @returns {number[]} The years, earliest first.
 */
export function editYearChoices(cardYear, now) {
	const years = cardYearChoices(now);

	return Number.isInteger(cardYear) && !years.includes(cardYear) ? [cardYear, ...years].sort((first, second) => first - second) : years;
}

/**
 * Gives the title shown on a card, which always includes the card's year (FR-2). The year is added after the title,
 * unless the title already holds it as a word of its own.
 * @param {object} card - The card, or its details.
 * @param {string} card.title - The title as entered.
 * @param {number} card.year - The calendar year the card is for.
 * @returns {string} The title with its year.
 */
export function formatCardTitle({ title, year }) {
	const hasYear = new RegExp(`(^|\\D)${year}(\\D|$)`).test(title);

	return hasYear ? title : `${title} ${year}`;
}

/**
 * Checks the title, year and name entered for a new card (FR-2, FR-3, FR-4).
 * @param {object} entered - The form's values, as text.
 * @param {string} entered.title - The title.
 * @param {string} entered.year - The chosen year.
 * @param {string} entered.name - The name or nickname, which may be blank.
 * @param {number[]} yearChoices - The years on offer, from cardYearChoices.
 * @returns {{details: CardDetails|null, errors: CardDetailErrors}} The checked details and no errors, or null
 *     details and every problem found.
 */
export function readCardDetails({ name, title, year }, yearChoices) {
	const trimmedName = name.trim();
	const trimmedTitle = title.trim();
	const chosenYear = Number(year);
	const errors = {};

	if (trimmedName.length > NAME_MAX_LENGTH) {
		errors.name = 'tooLong';
	}

	if (trimmedTitle === '') {
		errors.title = 'missing';
	}
	else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
		errors.title = 'tooLong';
	}

	if (!yearChoices.includes(chosenYear)) {
		errors.year = 'notOffered';
	}

	if (Object.keys(errors).length > 0) {
		return { details: null, errors };
	}

	const details = { title: trimmedTitle, year: chosenYear };

	return { details: trimmedName === '' ? details : { ...details, name: trimmedName }, errors };
}
