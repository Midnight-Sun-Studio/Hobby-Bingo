/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-image.js
 * Description: Opens, draws, shrinks and shows images in the browser.
 *
 * This file is part of Hobby Bingo.
 */

import { fillsSquare } from './crop.js';
import { isHeicFile } from './heic-file.js';
import { drawHeic } from './heic-reader.js';

// How closely a JPEG or WebP keeps to the original, from 0 to 1. This keeps a 1,000 pixel photo at around 100 to 250 KB.
const IMAGE_QUALITY = 0.85;

/**
 * An image file that has been opened, ready to draw.
 * @typedef {object} OpenedImage
 * @property {function(): void} close - Gives up the file's memory. Call it once the image is no longer needed.
 * @property {HTMLImageElement|HTMLCanvasElement} imageEl - The image, turned the right way up.
 * @property {import('./crop.js').Size} size - The image's size.
 */

/**
 * Draws part of an image so that it fills a canvas.
 * @param {HTMLCanvasElement} canvasEl - The canvas.
 * @param {HTMLImageElement|HTMLCanvasElement} imageEl - The image.
 * @param {import('./crop.js').Area} area - The part of the image to draw.
 */
export function drawArea(canvasEl, imageEl, { height, left, top, width }) {
	const context = canvasEl.getContext('2d');

	context.imageSmoothingQuality = 'high';
	context.clearRect(0, 0, canvasEl.width, canvasEl.height);
	context.drawImage(imageEl, left, top, width, height, 0, 0, canvasEl.width, canvasEl.height);
}

/**
 * Makes a new image file from part of an image. Drawing it afresh also leaves out everything the camera wrote in the
 * original file, such as where the photo was taken, so that is never saved or shared with the card.
 * @param {HTMLImageElement|HTMLCanvasElement} imageEl - The image.
 * @param {import('./crop.js').Area} area - The part of the image to keep.
 * @param {import('./crop.js').Size} size - The size to draw it at.
 * @param {string} type - The MIME type to write. A browser that cannot write it gives a PNG instead.
 * @returns {Blob} The new image.
 * @throws {DOMException} EncodingError if the browser cannot make the image.
 */
export function encodeArea(imageEl, area, size, type) {
	const canvasEl = document.createElement('canvas');

	canvasEl.width = size.width;
	canvasEl.height = size.height;
	drawArea(canvasEl, imageEl, area);

	if (type === 'image/jpeg') {
		const context = canvasEl.getContext('2d');

		// A JPEG cannot be see-through, and browsers would fill the see-through parts with black. This is image data, so
		// it is white in both themes rather than a theme colour.
		context.globalCompositeOperation = 'destination-over';
		context.fillStyle = 'white';
		context.fillRect(0, 0, canvasEl.width, canvasEl.height);
	}

	// Not canvas.toBlob, because Chrome puts that off until the page is idle, which took nearly 7 seconds on a busy
	// computer. At the sizes the app stores, making the image straight away is too quick to notice.
	return readDataUrl(canvasEl.toDataURL(type, IMAGE_QUALITY));
}

/**
 * Opens a HEIC photo in a browser that cannot open it by itself.
 * @param {ArrayBuffer} file - The photo's file.
 * @returns {Promise<OpenedImage>} The opened photo.
 * @throws {DOMException|TypeError} If the photo is damaged, or the library that opens it cannot be loaded.
 */
async function openHeic(file) {
	const canvasEl = await drawHeic(file);

	return {
		// An empty canvas lets go of the photo's memory straight away, which phones are short of.
		close: () => {
			canvasEl.width = 0;
		},
		imageEl: canvasEl,
		size: { height: canvasEl.height, width: canvasEl.width },
	};
}

/**
 * Opens an image file without showing it. Every browser is asked to open the file itself first. Safari can open HEIC
 * photos, and the others fall back to a library (FR-31).
 * @param {Blob} blob - The file.
 * @returns {Promise<OpenedImage>} The opened image.
 * @throws {DOMException|TypeError} If the file is damaged, is not really an image, or is a kind that cannot be opened.
 */
export async function openImage(blob) {
	try {
		return await openInBrowser(blob);
	}
	catch (error) {
		const file = await blob.arrayBuffer();

		if (!isHeicFile(file)) {
			throw error;
		}

		return openHeic(file);
	}
}

/**
 * Opens an image file that the browser can read by itself.
 * @param {Blob} blob - The file.
 * @returns {Promise<OpenedImage>} The opened image.
 * @throws {DOMException} If the file is damaged, is not really an image, or is a kind this browser cannot open.
 */
async function openInBrowser(blob) {
	const url = URL.createObjectURL(blob);
	const imageEl = new Image();

	try {
		imageEl.src = url;
		await imageEl.decode();
	}
	catch (error) {
		URL.revokeObjectURL(url);
		throw error;
	}

	return {
		close: () => URL.revokeObjectURL(url),
		imageEl,
		size: { height: imageEl.naturalHeight, width: imageEl.naturalWidth },
	};
}

/**
 * Places a photo in a square. square.css shows a photo that fills the square behind the date banner, and any other
 * whole, above the banner.
 * @param {HTMLElement} photoEl - The element showing the photo, with the square-photo class.
 * @param {import('./crop.js').Size} size - The cropped photo's size.
 */
export function placePhoto(photoEl, size) {
	photoEl.dataset.fit = fillsSquare(size) ? 'fill' : 'whole';
}

/**
 * Turns the text a canvas gives for its image into an image file.
 * @param {string} dataUrl - The text, from toDataURL.
 * @returns {Blob} The image file.
 * @throws {DOMException} EncodingError if the canvas could not make an image.
 */
function readDataUrl(dataUrl) {
	const [, type, base64] = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl) ?? [];

	// A canvas that cannot make an image gives 'data:,' rather than throwing.
	if (!base64) {
		throw new DOMException('The image could not be made.', 'EncodingError');
	}

	return new Blob([Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))], { type });
}

/**
 * Shows a photo in an image element, or hides the element when there is none.
 * @param {HTMLImageElement} imageEl - The image element.
 * @param {import('./photo-format.js').Photo|null} photo - The photo, or null for none.
 */
export function setImagePhoto(imageEl, photo) {
	const oldUrl = imageEl.getAttribute('src');

	if (photo) {
		imageEl.src = URL.createObjectURL(photo.blob);
	}
	else {
		imageEl.removeAttribute('src');
	}

	// The browser keeps an image in memory until its address is given up.
	if (oldUrl) {
		URL.revokeObjectURL(oldUrl);
	}

	imageEl.hidden = !photo;
}
