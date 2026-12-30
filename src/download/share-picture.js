/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        share-picture.js
 * Description: Offers a card's picture to the share sheet on iPhones and iPads, whose Save Image puts it in Photos.
 *
 * This file is part of Hobby Bingo.
 */

import { isAppleMobile } from '../shared/apple-mobile.js';

/**
 * What can come of offering a picture to the share sheet. It is finished whether the user chose something or closed the
 * sheet. It needs a tap when the last one was too long ago for the browser to open the sheet, or the sheet was already
 * open.
 * @type {Readonly<{finished: string, needsTap: string, unavailable: string}>}
 */
export const SHARE_RESULTS = Object.freeze({ finished: 'finished', needsTap: 'needsTap', unavailable: 'unavailable' });

/**
 * Tells whether to offer a picture to the share sheet instead of downloading it. A web page cannot save to Photos
 * itself, and a download on an iPhone opens a blank page that hides the way there. Other devices download well.
 * @param {File} file - The picture.
 * @param {Navigator} navigator - The browser's navigator. It has no canShare at an address that is not secure.
 * @returns {boolean} True on an iPhone or iPad that can share the picture.
 */
export function canSharePicture(file, navigator) {
	return isAppleMobile(navigator) && Boolean(navigator.canShare?.({ files: [file] }));
}

/**
 * Opens the share sheet with a picture, and waits for it to close.
 * @param {File} file - The picture.
 * @param {Navigator} navigator - The browser's navigator.
 * @returns {Promise<string>} One of SHARE_RESULTS. Some versions of iOS 15 never settle it after Save Image.
 */
export async function sharePicture(file, navigator) {
	try {
		// The picture goes alone, because the share sheet can leave out Save Image when there is a title or text too.
		await navigator.share({ files: [file] });

		return SHARE_RESULTS.finished;
	}
	catch ({ name }) {
		if (name === 'AbortError') {
			return SHARE_RESULTS.finished;
		}

		return ['InvalidStateError', 'NotAllowedError'].includes(name) ? SHARE_RESULTS.needsTap : SHARE_RESULTS.unavailable;
	}
}
