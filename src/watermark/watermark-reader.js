/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-reader.js
 * Description: Reads an image file the user chose for a watermark, checking that this browser can open it.
 *
 * This file is part of Hobby Bingo.
 */

import { createPhoto } from '../photo/photo-format.js';
import { isWatermarkType } from './watermark-file.js';

/**
 * Opens an image without showing it, to find out whether the browser can.
 * @param {Blob} blob - The image.
 * @returns {Promise<void>} Settles once the image has been opened.
 * @throws {DOMException} If the image is damaged or is not really an image.
 */
async function openImage(blob) {
	const url = URL.createObjectURL(blob);
	const imageEl = new Image();

	try {
		imageEl.src = url;
		await imageEl.decode();
	}
	finally {
		URL.revokeObjectURL(url);
	}
}

/**
 * Reads the file chosen for a watermark. It never throws: a file that cannot be used gives an error code instead,
 * which WATERMARK_ERRORS in the strings module turns into a message.
 * @param {File|undefined} file - The chosen file, or undefined when none was chosen.
 * @returns {Promise<{errorCode: 'unreadable'|'wrongType'|null, photo: import('../photo/photo-format.js').Photo|null}>}
 *     The image as a new photo record, or what is wrong with it. Both are null when no file was chosen.
 */
export async function readWatermark(file) {
	if (!file) {
		return { errorCode: null, photo: null };
	}

	if (!isWatermarkType(file.type)) {
		return { errorCode: 'wrongType', photo: null };
	}

	try {
		await openImage(file);

		return { errorCode: null, photo: createPhoto(file) };
	}
	catch {
		return { errorCode: 'unreadable', photo: null };
	}
}
