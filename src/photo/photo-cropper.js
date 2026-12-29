/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        photo-cropper.js
 * Description: The crop step: shows the part of a photo that will be kept, and moves and zooms it by dragging or with sliders.
 *
 * This file is part of Hobby Bingo.
 */

import { showSquareDate } from '../square/square-date.js';
import { cropArea, dragShare, fitWithin, MAX_PHOTO_SIZE_PX, MAX_ZOOM, minZoom, moveCrop, START_CROP } from './crop.js';
import { drawArea, encodeArea, placePhoto } from './photo-image.js';

// The sliders work in whole percentages, which screen readers read out clearly.
const PERCENT = 100;
// The longest edge the preview is drawn at. It shows at up to 288 CSS pixels, so this keeps it sharp on a phone's screen.
const PREVIEW_SIZE_PX = 600;

/**
 * The controls that crop a photo to a square (FR-29). The sliders do everything dragging does, so a photo can be
 * cropped by keyboard, by screen reader, or by anyone who finds dragging hard.
 */
export class PhotoCropper {
	#canvasEl;
	#crop = START_CROP;
	#dateEl;
	#frameEl;
	#image = null;
	#sliderEls;

	/**
	 * Connects the crop controls.
	 * @param {HTMLElement} cropEl - The element holding the preview and the three sliders.
	 */
	constructor(cropEl) {
		this.#canvasEl = cropEl.querySelector('.photo-crop-preview');
		this.#dateEl = cropEl.querySelector('.photo-crop-banner .square-date');
		this.#frameEl = cropEl.querySelector('.photo-crop-frame');
		this.#sliderEls = {
			x: cropEl.querySelector('.photo-crop-x'),
			y: cropEl.querySelector('.photo-crop-y'),
			zoom: cropEl.querySelector('.photo-crop-zoom'),
		};
		this.#sliderEls.zoom.max = String(MAX_ZOOM * PERCENT);

		Object.entries(this.#sliderEls).forEach(([field, sliderEl]) => {
			sliderEl.addEventListener('input', () => this.#setCrop({ ...this.#crop, [field]: Number(sliderEl.value) / PERCENT }));
		});
		this.#startDragging();
	}

	/**
	 * Makes the cropped photo, shrunk to the size the app stores (FR-30).
	 * @returns {Blob} The photo, as a JPEG.
	 * @throws {DOMException} If the browser cannot make the image.
	 */
	cropPhoto() {
		const area = cropArea(this.#image.size, this.#crop);

		return encodeArea(this.#image.imageEl, area, fitWithin(area, MAX_PHOTO_SIZE_PX), 'image/jpeg');
	}

	/**
	 * Starts cropping a photo, from the middle and filling the square. Call this once the crop controls are on show.
	 * @param {import('./photo-image.js').OpenedImage} image - The opened photo.
	 * @param {object} square - The square the photo is for.
	 * @param {string} square.dateText - The date its banner will show.
	 * @param {number} square.gridSize - The number of squares along each side of its card, which sets its banner's text size.
	 * @param {number} square.width - Its width on the card, in CSS pixels.
	 */
	start(image, { dateText, gridSize, width }) {
		const zoomEl = this.#sliderEls.zoom;
		const step = Number(zoomEl.step);

		this.#image = image;
		// Rounded down to a whole step, so the slider's lowest stop always shows the whole photo. The crop maths stops there.
		zoomEl.min = String(Math.floor(minZoom(image.size) * PERCENT / step) * step);
		showSquareDate(this.#dateEl, dateText);
		// The preview is an enlarged square, so its banner is enlarged to match and covers as much of the photo.
		this.#frameEl.dataset.gridSize = String(gridSize);
		this.#frameEl.style.setProperty('--photo-crop-scale', String(this.#frameEl.clientWidth / width));
		this.#setCrop(START_CROP);
		zoomEl.focus();
	}

	/**
	 * Changes the crop, then brings the preview and the sliders up to date with it.
	 * @param {import('./crop.js').Crop} crop - The new crop.
	 */
	#setCrop(crop) {
		const { size } = this.#image;
		const area = cropArea(size, crop);
		// The preview takes the shape of the part that is kept, and its styles fit that inside the square, as a card does.
		const previewSize = fitWithin(area, PREVIEW_SIZE_PX);

		this.#crop = crop;
		this.#canvasEl.height = previewSize.height;
		this.#canvasEl.width = previewSize.width;
		placePhoto(this.#canvasEl, previewSize);
		drawArea(this.#canvasEl, this.#image.imageEl, area);
		Object.entries(this.#sliderEls).forEach(([field, sliderEl]) => {
			sliderEl.value = String(Math.round(crop[field] * PERCENT));
		});
		// A photo that already shows from edge to edge has nowhere to go in that direction.
		this.#sliderEls.x.disabled = area.width >= size.width;
		this.#sliderEls.y.disabled = area.height >= size.height;
	}

	/**
	 * Lets the photo be dragged under its frame with a finger, pen or mouse.
	 */
	#startDragging() {
		let last = null;

		this.#canvasEl.addEventListener('pointerdown', (event) => {
			// Only the first finger drags, so a second one cannot make the photo jump.
			if (!event.isPrimary) {
				return;
			}

			last = { x: event.clientX, y: event.clientY };
			this.#canvasEl.setPointerCapture(event.pointerId);
		});
		this.#canvasEl.addEventListener('pointermove', (event) => {
			if (!last || !event.isPrimary) {
				return;
			}

			const { size } = this.#image;
			const distance = { down: event.clientY - last.y, right: event.clientX - last.x };
			const drag = dragShare(cropArea(size, this.#crop), this.#canvasEl.getBoundingClientRect(), distance);

			last = { x: event.clientX, y: event.clientY };
			this.#setCrop(moveCrop(size, this.#crop, drag));
		});

		['pointerup', 'pointercancel'].forEach((type) => this.#canvasEl.addEventListener(type, () => {
			last = null;
		}));
	}
}
