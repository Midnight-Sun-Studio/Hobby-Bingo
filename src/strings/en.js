/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        en.js
 * Description: The English text the app's scripts show, kept in one place so the wording can change or be translated.
 *
 * This file is part of Hobby Bingo.
 */

import { NAME_MAX_LENGTH, TITLE_MAX_LENGTH } from '../card/card-details.js';

/**
 * The text of the form's button that puts the chosen image on the card, without and with a watermark there already.
 * @type {Readonly<{add: string, change: string}>}
 */
export const WATERMARK_BUTTONS = Object.freeze({
	add: 'Add watermark',
	change: 'Change watermark',
});

/**
 * The messages shown when a card cannot be downloaded as an image, or the image leaves something out.
 * @type {Readonly<{failed: string, missingPictures: string}>}
 */
export const DOWNLOAD_ERRORS = Object.freeze({
	failed: 'The picture of your card could not be made. Close some other tabs or apps to free up memory, then try again.',
	missingPictures: 'At least one of your photos, or your watermark, could not be opened, so it was left out of the picture.',
});

/**
 * The text shown while a card is downloaded as an image, and the title its blank version is named after.
 * @type {Readonly<{blankTitle: function(string): string, making: string, ready: function(string): string}>}
 */
export const DOWNLOAD_TEXT = Object.freeze({
	blankTitle: (title) => `${title} blank`,
	making: 'Making your picture…',
	ready: (fileName) => `Your picture is ready: ${fileName}`,
});

/**
 * The messages shown when a card or a change to it cannot be saved, by the code saveErrorCode gives.
 * @type {Readonly<{failed: string, full: string, missing: string}>}
 */
export const SAVE_ERRORS = Object.freeze({
	failed: 'This could not be saved. Check that your browser allows this site to store data, then try again.',
	full: 'This could not be saved because there is no room left on your device. Free up some space, then try again.',
	missing: 'This could not be saved because the card has been replaced. Reload the page to see your latest card.',
});

/**
 * The messages shown when a square cannot be marked complete: every SAVE_ERRORS message, and one for a photo that will
 * not open.
 * @type {Readonly<Object<string, string>>}
 */
export const SQUARE_ERRORS = Object.freeze({
	...SAVE_ERRORS,
	unreadable: 'This photo could not be opened. Choose another one, such as a JPEG.',
});

/**
 * The text shown on and about a completed square. The dates are already written out for the user to read.
 * @type {Readonly<{completedLabel: string, completedOn: function(string): string, datedByPhoto: function(string): string,
 *     datedToday: function(string): string, openingPhoto: string}>}
 */
export const SQUARE_TEXT = Object.freeze({
	// Screen readers read this between the square's goal and its date.
	completedLabel: 'Completed ',
	completedOn: (date) => `Completed ${date}`,
	datedByPhoto: (date) => `This square will be dated ${date}, the day the photo was taken.`,
	datedToday: (date) => `This square will be dated today, ${date}.`,
	openingPhoto: 'Opening your photo…',
});

/**
 * The messages shown when an image cannot be used as a watermark: every SAVE_ERRORS message, the codes readWatermark
 * gives, and one for when no image has been chosen.
 * @type {Readonly<Object<string, string>>}
 */
export const WATERMARK_ERRORS = Object.freeze({
	...SAVE_ERRORS,
	noImage: 'Choose an image first.',
	unreadable: 'This image could not be opened. Choose another one.',
	wrongType: 'Choose a JPEG, PNG or WebP image.',
});

/**
 * The messages shown under the Make a card form's fields, by field and then by the problem code readCardDetails or
 * readWatermark gives.
 * @type {Readonly<Object<string, Object<string, string>>>}
 */
export const CARD_DETAIL_ERRORS = Object.freeze({
	name: { tooLong: `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.` },
	title: {
		missing: 'Enter a title for your card.',
		tooLong: `Keep the title to ${TITLE_MAX_LENGTH} characters or fewer.`,
	},
	watermark: WATERMARK_ERRORS,
	year: { notOffered: 'Choose one of the years in the list.' },
});
