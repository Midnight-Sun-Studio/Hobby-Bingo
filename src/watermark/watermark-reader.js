/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-reader.js
 * Description: Reads an image file the user chose for a watermark, checking that this browser can open it and shrinking it.
 *
 * This file is part of Hobby Bingo.
 */

import { fitWithin, MAX_PHOTO_SIZE_PX } from '../photo/crop.js';
import { createPhoto } from '../photo/photo-format.js';
import { encodeArea, openImage } from '../photo/photo-image.js';
import { isWatermarkType } from './watermark-file.js';

/**
 * Reads the file chosen for a watermark. It never throws: a file that cannot be used gives an error code instead,
 * which WATERMARK_ERRORS in the strings module turns into a message.
 * @param {File|undefined} file - The chosen file, or undefined when none was chosen.
 * @returns {Promise<{errorCode: 'unreadable'|'wrongType'|null, photo: import('../photo/photo-format.js').Photo|null}>}
 *     The whole image as a new photo record, shrunk to the size the app stores (FR-30), or what is wrong with it. Both
 *     are null when no file was chosen.
 */
export async function readWatermark(file) {
	if (!file) {
		return { errorCode: null, photo: null };
	}

	if (!isWatermarkType(file.type)) {
		return { errorCode: 'wrongType', photo: null };
	}

	try {
		return { errorCode: null, photo: createPhoto(await shrinkImage(file)) };
	}
	catch {
		return { errorCode: 'unreadable', photo: null };
	}
}

/**
 * Makes a copy of a whole image that is small enough to store.
 * @param {File} file - The image's file.
 * @returns {Promise<Blob>} The copy. A JPEG stays a JPEG. Anything else may be see-through, which a JPEG cannot be, so it
 *     becomes a WebP, or a PNG in browsers that cannot write WebP.
 * @throws {DOMException} If the browser cannot open the image.
 */
async function shrinkImage(file) {
	const { close, imageEl, size } = await openImage(file);

	try {
		const type = file.type === 'image/jpeg' ? file.type : 'image/webp';

		return encodeArea(imageEl, { ...size, left: 0, top: 0 }, fitWithin(size, MAX_PHOTO_SIZE_PX), type);
	}
	finally {
		close();
	}
}
