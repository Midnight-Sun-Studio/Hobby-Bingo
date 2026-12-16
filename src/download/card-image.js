/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-image.js
 * Description: Makes a PNG image of a card in the browser, in the theme the page is showing, so photos never leave the device (NFR-10).
 *
 * This file is part of Hobby Bingo.
 */

import { listPhotoIds } from '../card/card-format.js';
import { openPhoto } from '../card/card-saver.js';
import { openImage } from '../photo/photo-image.js';
import { CardPainter } from './card-painter.js';

// The theme's colours the image uses, which theme.css defines, by the names CardPainter knows them by.
const COLOUR_VARIABLES = {
	accent: '--colour-accent',
	accentText: '--colour-accent-text',
	background: '--colour-background',
	border: '--colour-border',
	muted: '--colour-text-muted',
	surface: '--colour-surface',
	text: '--colour-text',
};

/**
 * Turns what a canvas shows into a PNG file. Not toDataURL, which photo-image.js uses for small images, because at this
 * size it would freeze the page and need far more memory.
 * @param {HTMLCanvasElement} canvasEl - The canvas.
 * @returns {Promise<Blob>} The PNG file.
 * @throws {DOMException} EncodingError if the browser cannot make the file, for example because memory has run out.
 */
async function encodePng(canvasEl) {
	const blob = await new Promise((resolve) => {
		canvasEl.toBlob(resolve, 'image/png');
	});

	if (!blob) {
		throw new DOMException('The image could not be made.', 'EncodingError');
	}

	return blob;
}

/**
 * Makes an image of a card. Pass the card through withoutMarks first for a blank one.
 * @param {import('../card/card-format.js').Card} card - The card.
 * @returns {Promise<{blob: Blob, isMissingPictures: boolean}>} The PNG file, and whether it leaves out a photo or
 *     watermark that could no longer be opened.
 * @throws {DOMException|TypeError} If the browser cannot make the image, for example because memory has run out.
 */
export async function makeCardImage(card) {
	const canvasEl = document.createElement('canvas');
	const photoIds = listPhotoIds(card);
	const photos = await openPictures(photoIds);

	try {
		new CardPainter(canvasEl, readTheme()).drawCard(card, photos);

		return { blob: await encodePng(canvasEl), isMissingPictures: photos.size < photoIds.length };
	}
	finally {
		photos.forEach(({ close }) => close());
		// An empty canvas lets go of its memory straight away, which phones are short of.
		canvasEl.width = 0;
	}
}

/**
 * Opens one of a card's photos, ready to draw.
 * @param {string} photoId - The photo's ID.
 * @returns {Promise<import('../photo/photo-image.js').OpenedImage|null>} The photo, or null when it cannot be opened.
 */
async function openPicture(photoId) {
	const photo = await openPhoto(photoId);

	try {
		return photo && await openImage(photo.blob);
	}
	catch {
		// The rest of the card is still worth having. makeCardImage reports that something is missing.
		return null;
	}
}

/**
 * Opens a card's photos and watermark.
 * @param {string[]} photoIds - Their IDs.
 * @returns {Promise<Map<string, import('../photo/photo-image.js').OpenedImage>>} Those that could be opened, by ID.
 */
async function openPictures(photoIds) {
	const entries = await Promise.all(photoIds.map(async (photoId) => [photoId, await openPicture(photoId)]));

	return new Map(entries.filter(([, picture]) => picture));
}

/**
 * Reads one of the theme's colours as the page is showing it now. A canvas does not understand CSS variables or
 * light-dark(), so the browser works the colour out on an element.
 * @param {string} variable - The colour's CSS variable.
 * @returns {string} The colour, in a form a canvas understands.
 */
function readColour(variable) {
	// A new element each time, because changing the colour of one already on the page can start a transition, and the
	// colour read would then be the old one.
	const probeEl = document.createElement('span');

	probeEl.style.color = `var(${variable})`;
	document.body.append(probeEl);

	const { color } = getComputedStyle(probeEl);

	probeEl.remove();
	return color;
}

/**
 * Reads the colours and fonts the page is using.
 * @returns {import('./card-painter.js').ImageTheme} The theme to draw in.
 */
function readTheme() {
	const colours = Object.fromEntries(Object.entries(COLOUR_VARIABLES).map(([name, variable]) => [name, readColour(variable)]));

	return { colours, fontFamily: getComputedStyle(document.body).fontFamily };
}
