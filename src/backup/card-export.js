/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-export.js
 * Description: Connects the Export card button, which saves the card on show and its photos to a card file.
 *
 * This file is part of Hobby Bingo.
 */

import { listPhotoIds } from '../card/card-format.js';
import { openPhoto } from '../card/card-saver.js';
import { saveFile } from '../shared/save-file.js';
import { CARD_FILE_TEXT } from '../strings/en.js';
import { showBackupMessages } from './backup-messages.js';
import { cardFileName, createCardFileText } from './data-file.js';

/**
 * Saves a card and its photos to a card file through the browser's download.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @returns {Promise<{errorCode: string|null, status: string}>} The messages to show: a code from CARD_FILE_ERRORS,
 *     or a line saying the file is ready. It never rejects.
 */
async function exportCard(card) {
	// openPhoto gives null for a photo that will not open. The file is not made without it, because the card would not
	// import from it.
	const photos = await Promise.all(listPhotoIds(card).map(openPhoto));

	if (photos.includes(null)) {
		return { errorCode: 'missingPhotos', status: '' };
	}

	try {
		const fileName = cardFileName(card);
		const text = await createCardFileText({ card, exportedAt: new Date(), photos });

		saveFile(new Blob([text], { type: 'application/json' }), fileName);
		return { errorCode: null, status: CARD_FILE_TEXT.exported(fileName) };
	}
	catch {
		return { errorCode: 'exportFailed', status: '' };
	}
}

/**
 * Starts the Export card button, which stays hidden until there is a card (FR-38, FR-39).
 * @param {HTMLElement} sectionEl - The section that holds the button and its messages.
 * @param {function(): import('../card/card-format.js').Card} getCard - Gives the card on show.
 * @returns {function(boolean): void} Call this with true whenever a different card is shown or the card on show changes,
 *     and with false when there is no longer a card. It shows or hides the button and clears the messages, which were
 *     about the card as it was.
 */
export function startCardExport(sectionEl, getCard) {
	const exportEl = sectionEl.querySelector('.backup-export');
	// True while a file is being made, so a second press cannot make two.
	let isExporting = false;

	exportEl.addEventListener('click', async () => {
		if (isExporting) {
			return;
		}

		isExporting = true;
		showBackupMessages(sectionEl);
		showBackupMessages(sectionEl, await exportCard(getCard()));
		isExporting = false;
	});

	return (hasCard) => {
		exportEl.hidden = !hasCard;
		showBackupMessages(sectionEl);
	};
}
