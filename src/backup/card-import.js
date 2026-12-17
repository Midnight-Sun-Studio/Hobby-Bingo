/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-import.js
 * Description: Connects the Import card button, which opens a card file to restore a backup or open a shared card.
 *
 * This file is part of Hobby Bingo.
 */

import { askToReplace } from '../card/card-maker.js';
import { saveImportedCard } from '../card/card-saver.js';
import { CARD_FILE_TEXT } from '../strings/en.js';
import { showBackupMessages } from './backup-messages.js';
import { cardToImport, DataFileError, readDataFile } from './data-file.js';

/**
 * Reads the card to import from a file, checking all of it before anything is saved.
 * @param {File} file - The file the user picked.
 * @returns {Promise<{errorCode: string|null, imported: ReturnType<typeof cardToImport>|null}>} The card and its
 *     photos, or a code from CARD_FILE_ERRORS when the file cannot be used.
 */
async function readCardFile(file) {
	try {
		return { errorCode: null, imported: cardToImport(readDataFile(await file.text())) };
	}
	catch (error) {
		return { errorCode: error instanceof DataFileError ? error.reason : 'unreadable', imported: null };
	}
}

/**
 * Imports a card file: checks it, asks before the card on show is replaced, then saves the card and shows it.
 * @param {File} file - The file the user picked.
 * @param {object} importer - What the import uses.
 * @param {import('../card/card-panel.js').CardPanel} importer.cardPanel - Shows the card.
 * @param {Promise<void>} importer.opening - Settles once any saved card is on show.
 * @param {HTMLDialogElement} importer.replaceDialogEl - The dialog that asks before a card is replaced.
 * @returns {Promise<{errorCode: string|null, isImported: boolean}>} Whether the card was imported, or a code from
 *     CARD_FILE_ERRORS. Neither is set when the user chose to keep the card on show.
 */
async function importCardFile(file, { cardPanel, opening, replaceDialogEl }) {
	const { errorCode: readErrorCode, imported } = await readCardFile(file);

	if (readErrorCode) {
		return { errorCode: readErrorCode, isImported: false };
	}

	// Waits for any saved card to show, so it is never replaced without asking.
	await opening;

	if (cardPanel.cardId && !await askToReplace(replaceDialogEl)) {
		return { errorCode: null, isImported: false };
	}

	const { card, errorCode } = await saveImportedCard(imported.card, imported.photos, cardPanel.cardId);

	if (errorCode) {
		return { errorCode, isImported: false };
	}

	const showing = cardPanel.show(card);

	cardPanel.focusTitle();
	await showing;

	return { errorCode: null, isImported: true };
}

/**
 * Starts the Import card button, which is offered even before there is a card, so a backup can be restored on a new
 * device (FR-38) and a card shared by someone else can be opened (FR-39). A file that cannot be used is refused with a
 * message, and a card on show is only replaced once the user agrees.
 * @param {object} elements - The page elements the import uses.
 * @param {HTMLDialogElement} elements.replaceDialogEl - The dialog that asks before a card is replaced.
 * @param {HTMLElement} elements.sectionEl - The section that holds the button and its messages.
 * @param {import('../card/card-panel.js').CardPanel} cardPanel - Shows the card.
 * @param {Promise<void>} opening - Settles once any saved card is on show. It must not reject.
 */
export function startCardImport({ replaceDialogEl, sectionEl }, cardPanel, opening) {
	const fileInputEl = sectionEl.querySelector('.backup-file-input');
	// True while a file is being imported, so a second file cannot be imported over it.
	let isImporting = false;

	sectionEl.querySelector('.backup-import').addEventListener('click', () => fileInputEl.click());
	fileInputEl.addEventListener('change', async () => {
		const [file] = fileInputEl.files;

		// Forgets the choice, so choosing the same file again still counts as a change.
		fileInputEl.value = '';

		if (!file || isImporting) {
			return;
		}

		isImporting = true;
		showBackupMessages(sectionEl);

		const { errorCode, isImported } = await importCardFile(file, { cardPanel, opening, replaceDialogEl });

		isImporting = false;
		showBackupMessages(sectionEl, { errorCode, status: isImported ? CARD_FILE_TEXT.imported : '' });
	});
}
