/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-view.js
 * Description: Gives the watermark on a card, or on a copy of one, its size and transparency.
 *
 * This file is part of Hobby Bingo.
 */

import { needsGoalOutline, watermarkOpacity } from './watermark-look.js';

/**
 * Shows a card's watermark at a size and transparency. watermark.css and square.css do the drawing.
 * @param {HTMLElement} boardEl - The element that holds the card's grid and watermark.
 * @param {import('./watermark-look.js').WatermarkLook} look - The size and transparency.
 * @param {boolean} hasWatermark - Whether the card has a watermark. Without one its goals never need an outline.
 */
export function showWatermarkLook(boardEl, look, hasWatermark) {
	boardEl.style.setProperty('--watermark-size', `${look.size}%`);
	boardEl.style.setProperty('--watermark-opacity', String(watermarkOpacity(look)));
	boardEl.dataset.watermark = hasWatermark && needsGoalOutline(look) ? 'solid' : 'plain';
}
