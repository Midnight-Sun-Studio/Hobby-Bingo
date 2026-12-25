/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        collapsible-sections.js
 * Description: Opens and collapses the page's sections from their headings, and remembers how each was left.
 *
 * This file is part of Hobby Bingo.
 */

import { loadPageLayout, savePageLayout } from '../storage/page-layout-storage.js';
import { isSectionOpen, withCardFound, withSection } from './page-layout-format.js';

/**
 * Finds the button in a section's heading.
 * @param {HTMLElement} sectionEl - The section.
 * @returns {HTMLButtonElement} The button that opens and collapses it.
 */
function findToggle(sectionEl) {
	return sectionEl.querySelector('.section-toggle');
}

/**
 * Opens or collapses a section, and remembers it.
 * @param {HTMLElement} sectionEl - The section.
 * @param {boolean} isOpen - True to open it.
 */
function setSection(sectionEl, isOpen) {
	showSection(sectionEl, isOpen);
	// If the browser blocks storage the section still changes until the page is closed, which is the best it can do.
	savePageLayout(withSection(loadPageLayout(), sectionEl.dataset.section, isOpen));
}

/**
 * Shows a section open or collapsed, without remembering it.
 * @param {HTMLElement} sectionEl - The section.
 * @param {boolean} isOpen - True to show it open.
 */
function showSection(sectionEl, isOpen) {
	// Screen readers read aria-expanded out with the button's name.
	findToggle(sectionEl).setAttribute('aria-expanded', String(isOpen));
	sectionEl.querySelector('.section-content').hidden = !isOpen;
}

/**
 * Starts the sections that can be collapsed (FR-52), each as the user left it.
 * @param {Iterable<HTMLElement>} sectionEls - The sections, each named by its data-section attribute.
 * @returns {{collapse: function(string): void, focus: function(string): void, showForCard: function(boolean): void}} Call
 *     showForCard once it is known whether there is a card, and when the last one is deleted, which decides whether Make a
 *     card is open (FR-53). Call collapse with a section's name to collapse it and remember that, and focus to move focus
 *     to its heading.
 */
export function startCollapsibleSections(sectionEls) {
	const sections = new Map([...sectionEls].map((sectionEl) => [sectionEl.dataset.section, sectionEl]));
	const showAll = (hasCard) => {
		const layout = loadPageLayout();

		sections.forEach((sectionEl, name) => showSection(sectionEl, isSectionOpen(layout, name, hasCard)));
	};

	showAll(null);
	sections.forEach((sectionEl) => {
		const toggleEl = findToggle(sectionEl);

		toggleEl.addEventListener('click', () => setSection(sectionEl, toggleEl.getAttribute('aria-expanded') === 'false'));
	});

	return {
		collapse: (name) => setSection(sections.get(name), false),
		focus: (name) => findToggle(sections.get(name)).focus(),
		showForCard: (hasCard) => {
			if (hasCard) {
				savePageLayout(withCardFound(loadPageLayout()));
			}

			showAll(hasCard);
		},
	};
}
