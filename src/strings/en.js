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
 * The text of the button on the card that opens the file picker, with and without a watermark on the card.
 * @type {Readonly<{add: string, change: string}>}
 */
export const WATERMARK_BUTTONS = Object.freeze({
	add: 'Add watermark',
	change: 'Change watermark',
});

/**
 * The messages shown when a file cannot be used as a watermark, by the error code readWatermark gives.
 * @type {Readonly<{unreadable: string, wrongType: string}>}
 */
export const WATERMARK_ERRORS = Object.freeze({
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
