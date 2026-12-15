/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        heic-reader.js
 * Description: Opens HEIC photos with the libheif library, for browsers that cannot open them by themselves.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Draws a HEIC photo, turned the right way up. The library is about 2 MB, so it is only loaded the first time a photo
 * needs it. It runs on the device, so the photo is never sent anywhere.
 * @param {ArrayBuffer} file - The photo's file.
 * @returns {Promise<HTMLCanvasElement>} The photo, on a canvas of its own size.
 * @throws {DOMException} EncodingError if the photo is damaged or of a kind the library cannot open.
 * @throws {TypeError} If the library cannot be loaded.
 */
export async function drawHeic(file) {
	const { default: loadLibrary } = await import('./libheif/libheif.js');
	const images = new (loadLibrary().HeifDecoder)().decode(file);

	try {
		// A HEIC file can hold several images, such as a burst. One of them is marked as the photo to show.
		const image = images.find((candidate) => candidate.is_primary()) ?? images[0];

		if (!image) {
			throw new DOMException('The HEIC photo could not be opened.', 'EncodingError');
		}

		return await drawImage(image);
	}
	finally {
		images.forEach((image) => image.free());
	}
}

/**
 * Draws one image from a HEIC file.
 * @param {object} image - The image, a HeifImage from the library.
 * @returns {Promise<HTMLCanvasElement>} The image, on a canvas of its own size.
 * @throws {DOMException} If the image is damaged.
 */
async function drawImage(image) {
	const canvasEl = document.createElement('canvas');

	canvasEl.width = image.get_width();
	canvasEl.height = image.get_height();

	const context = canvasEl.getContext('2d');
	const pixels = context.createImageData(canvasEl.width, canvasEl.height);

	await new Promise((resolve, reject) => {
		image.display(pixels, (shown) => (shown ? resolve() : reject(new DOMException('The HEIC photo is damaged.', 'EncodingError'))));
	});
	context.putImageData(pixels, 0, 0);

	return canvasEl;
}
