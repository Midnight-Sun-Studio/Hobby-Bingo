/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        image-files.js
 * Description: Shared browser test helpers that draw image files to upload, and read the colour an image shows.
 *
 * This file is part of Hobby Bingo.
 */

import { readFileSync } from 'node:fs';

import { addExif, buildExif } from '../exif-photo.js';

// A 300 by 100 image of red, green and blue stripes, made with the HEIC encoder in Windows. It is marked to be turned a
// quarter turn when it is shown, as iPhones mark upright photos, so it shows as 100 by 300 with red at the top.
const HEIC_PHOTO = new URL('striped-on-its-side.heic', import.meta.url);

/**
 * Draws a photo that says it was taken on 31 January 2027.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas draws the photo.
 * @returns {Promise<{buffer: Buffer, mimeType: string, name: string}>} The photo, ready to choose.
 */
export async function datedPhoto(page) {
	const file = await stripedImage(page);

	return { ...file, buffer: addExif(file.buffer, buildExif({ original: '2027:01:31 23:59:59' })) };
}

/**
 * Gives a HEIC photo like an iPhone's, which says it was taken on 31 January 2027.
 * @returns {{buffer: Buffer, mimeType: string, name: string}} The photo, ready to choose.
 */
export function heicPhoto() {
	const exif = buildExif({ original: '2027:01:31 23:59:59' });
	const size = Buffer.alloc(4);

	// A 'free' box is part of the file that image readers skip, so adding the details this way keeps the file valid.
	size.writeUInt32BE(exif.length + 8);

	return { buffer: Buffer.concat([readFileSync(HEIC_PHOTO), size, Buffer.from('free'), exif]), mimeType: 'image/heic', name: 'IMG_0001.HEIC' };
}

/**
 * Reads the main colour in the middle of an image or canvas.
 * @param {import('@playwright/test').Locator} locator - The img or canvas element.
 * @returns {Promise<'blue'|'green'|'red'>} The strongest of the three.
 */
export function middleColour(locator) {
	return locator.evaluate((el) => {
		const canvasEl = document.createElement('canvas');
		const context = canvasEl.getContext('2d');

		canvasEl.width = 3;
		canvasEl.height = 3;
		context.drawImage(el, 0, 0, 3, 3);

		const [red, green, blue] = context.getImageData(1, 1, 1, 1).data;
		const [[strongest]] = Object.entries({ blue, green, red }).sort(([, first], [, second]) => second - first);

		return strongest;
	});
}

/**
 * Draws an image of three equal upright stripes: red, then green, then blue.
 * @param {import('@playwright/test').Page} page - Any page, whose canvas draws the image.
 * @param {object} [options] - What to draw.
 * @param {number} [options.height] - The height in pixels.
 * @param {string} [options.type] - The MIME type.
 * @param {number} [options.width] - The width in pixels.
 * @returns {Promise<{buffer: Buffer, mimeType: string, name: string}>} The file, ready to choose.
 */
export async function stripedImage(page, { height = 100, type = 'image/jpeg', width = 300 } = {}) {
	const dataUrl = await page.evaluate((options) => {
		const canvasEl = document.createElement('canvas');

		canvasEl.width = options.width;
		canvasEl.height = options.height;

		const context = canvasEl.getContext('2d');

		['rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)'].forEach((colour, index) => {
			context.fillStyle = colour;
			context.fillRect(index * (options.width / 3), 0, options.width / 3, options.height);
		});

		return canvasEl.toDataURL(options.type);
	}, { height, type, width });

	return { buffer: Buffer.from(dataUrl.split(',')[1], 'base64'), mimeType: type, name: 'photo' };
}
