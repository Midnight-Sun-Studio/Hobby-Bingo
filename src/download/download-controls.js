/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        download-controls.js
 * Description: Connects the buttons that download the card as an image, blank or with its progress.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle } from '../card/card-details.js';
import { withoutMarks } from '../card/card-format.js';
import { safeFileName } from '../shared/file-name.js';
import { saveFile } from '../shared/save-file.js';
import { DOWNLOAD_ERRORS, DOWNLOAD_TEXT } from '../strings/en.js';
import { makeCardImage } from './card-image.js';

/**
 * Starts the download buttons, which stay hidden until there is a card.
 * @param {HTMLElement} sectionEl - The section that holds the buttons and their messages.
 * @param {function(): import('../card/card-format.js').Card} getCard - Gives the card on show.
 * @returns {function(boolean): void} Call this with true whenever a different card is shown or the card on show changes,
 *     and with false when there is no longer a card. It shows or hides the buttons and clears the messages, which were
 *     about the card as it was.
 */
export function startDownloadControls(sectionEl, getCard) {
	const errorEl = sectionEl.querySelector('.download-error');
	const statusEl = sectionEl.querySelector('.download-status');
	// True while an image is being made, so a second press cannot make two.
	let isMaking = false;

	const showMessages = ({ error = '', status = '' } = {}) => {
		errorEl.textContent = error;
		errorEl.hidden = !error;
		statusEl.textContent = status;
	};
	const download = async (makeCard, makeTitle) => {
		if (isMaking) {
			return;
		}

		const shownCard = getCard();
		const fileName = safeFileName(makeTitle(formatCardTitle(shownCard)), 'png');

		isMaking = true;
		showMessages({ status: DOWNLOAD_TEXT.making });

		try {
			const { blob, isMissingPictures } = await makeCardImage(makeCard(shownCard));

			saveFile(blob, fileName);
			showMessages({
				error: isMissingPictures ? DOWNLOAD_ERRORS.missingPictures : '',
				// A card changed while its picture was being made no longer matches it, so the picture is not called ready.
				status: getCard() === shownCard ? DOWNLOAD_TEXT.ready(fileName) : '',
			});
		}
		catch {
			showMessages({ error: DOWNLOAD_ERRORS.failed });
		}
		finally {
			isMaking = false;
		}
	};

	sectionEl.querySelector('.download-card').addEventListener('click', () => download((card) => card, (title) => title));
	sectionEl.querySelector('.download-blank').addEventListener('click', () => download(withoutMarks, DOWNLOAD_TEXT.blankTitle));

	return (hasCard) => {
		sectionEl.hidden = !hasCard;
		showMessages();
	};
}
