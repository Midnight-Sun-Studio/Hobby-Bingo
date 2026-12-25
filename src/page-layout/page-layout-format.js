/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        page-layout-format.js
 * Description: The versioned record of how the user left the page: which sections are open, whether Edit Mode is on and which card was open.
 *
 * This file is part of Hobby Bingo.
 */

import { isPlainObject, isReadableVersion } from '../shared/record-checks.js';

/**
 * The version of the page layout record. Raise it, and convert older records when reading, whenever the shape changes.
 * @type {number}
 */
export const PAGE_LAYOUT_FORMAT_VERSION = 1;

/**
 * The sections that can be collapsed, as named by the data-section attributes in index.html: "Back up or share your
 * card", "Your cards", "Download your card", "Edit your card" and "Make a card".
 * @type {readonly string[]}
 */
export const SECTION_NAMES = Object.freeze(['backup', 'cards', 'downloads', 'edit', 'maker']);

/**
 * How the user left the page.
 * @typedef {object} PageLayout
 * @property {number} formatVersion - The PAGE_LAYOUT_FORMAT_VERSION the record was written with.
 * @property {boolean} isEditMode - True when Edit Mode is on (FR-54).
 * @property {string|null} openCardId - The ID of the card that was on show last (FR-5), or null when that is not known. The
 *     card may have been deleted since.
 * @property {Object<string, boolean>} sections - Whether each section was left open, by its name in SECTION_NAMES. A
 *     section the user has not opened or collapsed yet is left out.
 */

/**
 * Tells whether a section should be open (FR-52, FR-53). Make a card is always open when there is no card. Otherwise a
 * section is as it was left, and the first time only Make a card is collapsed.
 * @param {PageLayout} layout - How the user left the page.
 * @param {string} name - One of SECTION_NAMES.
 * @param {boolean|null} hasCard - Whether there is a card on show, or null while the saved card is still being opened.
 * @returns {boolean} True when the section should be open.
 */
export function isSectionOpen({ sections }, name, hasCard) {
	if (name !== 'maker') {
		return sections[name] ?? true;
	}

	return hasCard === false || (sections.maker ?? !hasCard);
}

/**
 * Reads a stored page layout. Anything missing or damaged is left as it is the first time the app opens.
 * @param {string|null} text - The stored JSON text, or null when nothing has been saved.
 * @returns {PageLayout} The page layout, always valid.
 */
export function parsePageLayout(text) {
	const { isEditMode, openCardId, sections } = readRecord(text);
	const storedSections = isPlainObject(sections) ? sections : {};
	const knownNames = SECTION_NAMES.filter((name) => typeof storedSections[name] === 'boolean');

	return {
		formatVersion: PAGE_LAYOUT_FORMAT_VERSION,
		isEditMode: isEditMode === true,
		openCardId: typeof openCardId === 'string' ? openCardId : null,
		sections: Object.fromEntries(knownNames.map((name) => [name, storedSections[name]])),
	};
}

/**
 * Parses JSON text that should hold a page layout.
 * @param {string|null} text - The text to parse.
 * @returns {object} The record, or an empty object when this version of the app cannot read it.
 */
function readRecord(text) {
	try {
		const record = JSON.parse(text);

		return isPlainObject(record) && isReadableVersion(record.formatVersion, PAGE_LAYOUT_FORMAT_VERSION) ? record : {};
	}
	catch {
		// A damaged record only means the page opens as it did the first time, which does no harm.
		return {};
	}
}

/**
 * Writes a page layout as text for storage.
 * @param {PageLayout} layout - The page layout to write.
 * @returns {string} JSON text that parsePageLayout reads back.
 */
export function serialisePageLayout(layout) {
	return JSON.stringify(layout);
}

/**
 * Gives a copy of the page layout for when there is a card, leaving the original unchanged. If the user has not opened or
 * collapsed Make a card yet, it is recorded as collapsed, so it does not show open while the card is opened next time.
 * @param {PageLayout} layout - The current page layout.
 * @returns {PageLayout} The new page layout.
 */
export function withCardFound(layout) {
	return { ...layout, sections: { maker: false, ...layout.sections } };
}

/**
 * Gives a copy of the page layout with Edit Mode turned on or off, leaving the original unchanged.
 * @param {PageLayout} layout - The current page layout.
 * @param {boolean} isEditMode - True to turn Edit Mode on.
 * @returns {PageLayout} The new page layout.
 */
export function withEditMode(layout, isEditMode) {
	return { ...layout, isEditMode };
}

/**
 * Gives a copy of the page layout that remembers a different card as the one on show, leaving the original unchanged.
 * @param {PageLayout} layout - The current page layout.
 * @param {string} openCardId - The card's ID.
 * @returns {PageLayout} The new page layout.
 */
export function withOpenCard(layout, openCardId) {
	return { ...layout, openCardId };
}

/**
 * Gives a copy of the page layout with one section opened or collapsed, leaving the original unchanged.
 * @param {PageLayout} layout - The current page layout.
 * @param {string} name - One of SECTION_NAMES.
 * @param {boolean} isOpen - True when the section is open.
 * @returns {PageLayout} The new page layout.
 * @throws {RangeError} If there is no section with that name.
 */
export function withSection(layout, name, isOpen) {
	if (!SECTION_NAMES.includes(name)) {
		throw new RangeError(`There is no section called ${name}.`);
	}

	return { ...layout, sections: { ...layout.sections, [name]: isOpen } };
}
