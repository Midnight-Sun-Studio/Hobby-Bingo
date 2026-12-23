/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        change-log.js
 * Description: Opens and closes the change log from the page footer and lists every release in it (FR-51).
 *
 * This file is part of Hobby Bingo.
 */

import { displayDate } from '../settings/date-display.js';
import { openDialogFrom } from '../shared/open-dialog.js';
import { APP_VERSION } from '../version.js';
import { RELEASE_HISTORY } from './release-history.js';
import { readListItems } from './release-notes.js';

/**
 * Builds one line of a release's notes.
 * @param {string} text - The line. It is shown as plain text, never read as HTML.
 * @returns {HTMLLIElement} The list item.
 */
function buildItem(text) {
	const itemEl = document.createElement('li');

	itemEl.textContent = text;
	return itemEl;
}

/**
 * Builds one release's part of the change log.
 * @param {HTMLTemplateElement} templateEl - The markup for a release.
 * @param {import('./release-history.js').Release} release - The release.
 * @returns {DocumentFragment} The filled-in copy of the markup.
 */
function buildRelease(templateEl, { date, notes, version }) {
	const releaseEl = templateEl.content.cloneNode(true);
	const headingEl = releaseEl.querySelector('.change-log-version');
	const dateEl = releaseEl.querySelector('.change-log-date');
	const items = readListItems(notes);

	headingEl.id = `change-log-version-${version}`;
	headingEl.querySelector('.change-log-version-number').textContent = version;
	releaseEl.querySelector('.change-log-release').setAttribute('aria-labelledby', headingEl.id);
	releaseEl.querySelector('.change-log-current').hidden = version !== APP_VERSION;
	dateEl.dateTime = date;
	dateEl.textContent = displayDate(date);

	if (items) {
		releaseEl.querySelector('.change-log-items').append(...items.map(buildItem));
		releaseEl.querySelector('.change-log-text').remove();
	}
	else {
		releaseEl.querySelector('.change-log-text').textContent = notes;
		releaseEl.querySelector('.change-log-items').remove();
	}

	return releaseEl;
}

/**
 * Makes the footer's Change log button open the change log, and its Close button shut it.
 * @param {object} elements - The page elements the change log uses.
 * @param {HTMLButtonElement} elements.buttonEl - The footer button that opens it.
 * @param {HTMLDialogElement} elements.dialogEl - Its dialog, with a list to fill and a Close button.
 * @param {HTMLTemplateElement} elements.templateEl - The markup for one release.
 */
export function startChangeLog({ buttonEl, dialogEl, templateEl }) {
	const listEl = dialogEl.querySelector('.change-log-list');

	buttonEl.addEventListener('click', () => {
		// Listed again each time, because the date format may have changed in the settings.
		listEl.replaceChildren(...RELEASE_HISTORY.map((release) => buildRelease(templateEl, release)));
		openDialogFrom(buttonEl, dialogEl);
	});
	dialogEl.querySelector('.change-log-close').addEventListener('click', () => dialogEl.close());
}
