/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        download-controls.js
 * Description: Connects the buttons that download the card as an image, blank or with its progress, or share it on an iPhone or iPad.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle } from '../card/card-details.js';
import { withoutMarks } from '../card/card-format.js';
import { safeFileName } from '../shared/file-name.js';
import { saveFile } from '../shared/save-file.js';
import { DOWNLOAD_ERRORS, DOWNLOAD_TEXT } from '../strings/en.js';
import { makeCardImage } from './card-image.js';
import { canSharePicture, sharePicture, SHARE_RESULTS } from './share-picture.js';

/**
 * Makes the picture of a card, as a file ready to save or share.
 * @param {import('../card/card-format.js').Card} card - The card, without its marks for a blank one.
 * @param {string} title - The title to name the file after.
 * @returns {Promise<{error: string, file: File}|null>} The PNG file, and the message to show if it leaves something out.
 *     Null if the browser cannot make the image, for example because memory has run out.
 */
async function makePicture(card, title) {
	try {
		const { blob, isMissingPictures } = await makeCardImage(card);

		return {
			error: isMissingPictures ? DOWNLOAD_ERRORS.missingPictures : '',
			file: new File([blob], safeFileName(title, 'png'), { type: blob.type }),
		};
	}
	catch {
		return null;
	}
}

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
	const saveEl = sectionEl.querySelector('.download-save');
	const statusEl = sectionEl.querySelector('.download-status');
	// True while an image is being made, so a second press cannot make two.
	let isMaking = false;
	// The messages on show, and the picture that Save picture shares, if there is one.
	let shown = {};

	const show = (messages = {}) => {
		const { error = '', status = '', waiting = null } = messages;

		shown = messages;
		errorEl.textContent = error;
		errorEl.hidden = !error;
		statusEl.textContent = status;
		saveEl.hidden = !waiting;
	};
	const save = ({ error, file }, isCurrent = true) => {
		saveFile(file, file.name);
		// A card changed while its picture was being made no longer matches it, so the picture is not called ready.
		show({ error, status: isCurrent ? DOWNLOAD_TEXT.ready(file.name) : '' });
	};
	const offer = (picture) => {
		show({ error: picture.error, status: DOWNLOAD_TEXT.needsTap(picture.file.name), waiting: picture });
	};
	const share = async (picture, isSecondTry = false) => {
		const sharing = { error: picture.error, status: DOWNLOAD_TEXT.sharing };

		show(sharing);

		const result = await sharePicture(picture.file, globalThis.navigator);

		// The card has changed or another picture has been asked for, so this one no longer matters.
		if (shown !== sharing) {
			return;
		}

		if (result === SHARE_RESULTS.finished) {
			// The browser does not say what the user chose, so there is nothing to claim about the picture.
			show({ error: picture.error });
			return;
		}

		if (result === SHARE_RESULTS.needsTap && !isSecondTry) {
			offer(picture);
			return;
		}

		save(picture);
	};
	const deliver = async (picture, isCurrent) => {
		if (!canSharePicture(picture.file, globalThis.navigator)) {
			save(picture, isCurrent);
			return;
		}

		if (!isCurrent) {
			// The share sheet would cover whatever the user has moved on to, so it waits for them.
			offer(picture);
			return;
		}

		await share(picture);
	};
	const download = async (buttonEl, makeCard, makeTitle) => {
		if (isMaking) {
			return;
		}

		const shownCard = getCard();

		isMaking = true;
		show({ status: DOWNLOAD_TEXT.making });

		const picture = await makePicture(makeCard(shownCard), makeTitle(formatCardTitle(shownCard)));

		// Before the share sheet opens, because a browser that never says it has closed would leave the buttons stuck.
		isMaking = false;

		if (!picture) {
			show({ error: DOWNLOAD_ERRORS.failed });
			return;
		}

		await deliver({ ...picture, buttonEl }, getCard() === shownCard);
	};
	const connect = (selector, makeCard, makeTitle) => {
		const buttonEl = sectionEl.querySelector(selector);

		buttonEl.addEventListener('click', () => download(buttonEl, makeCard, makeTitle));
	};

	connect('.download-card', (card) => card, (title) => title);
	connect('.download-blank', withoutMarks, DOWNLOAD_TEXT.blankTitle);
	saveEl.addEventListener('click', () => {
		const { waiting } = shown;

		// Save picture is about to be hidden, which would lose the place of someone using a keyboard.
		waiting.buttonEl.focus();
		share(waiting, true);
	});

	return (hasCard) => {
		sectionEl.hidden = !hasCard;
		show();
	};
}
