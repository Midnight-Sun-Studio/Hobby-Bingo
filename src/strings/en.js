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
 * The messages shown under the Make a card form's fields, by field and then by the problem code readCardDetails gives.
 * @type {Readonly<Object<string, Object<string, string>>>}
 */
export const CARD_DETAIL_ERRORS = Object.freeze({
	name: { tooLong: `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.` },
	title: {
		missing: 'Enter a title for your card.',
		tooLong: `Keep the title to ${TITLE_MAX_LENGTH} characters or fewer.`,
	},
	year: { notOffered: 'Choose one of the years in the list.' },
});
