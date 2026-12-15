/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        watermark-file.js
 * Description: Which kinds of image file can be used as a card's watermark.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The image types a watermark can be, as MIME types. Every supported browser can show all of them, so a card shared
 * with someone else looks the same there.
 * @type {readonly string[]}
 */
export const WATERMARK_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Tells whether a file's type can be used as a watermark.
 * @param {string} type - The file's MIME type, which is empty when the browser does not know it.
 * @returns {boolean} True for the types in WATERMARK_TYPES.
 */
export function isWatermarkType(type) {
	return WATERMARK_TYPES.includes(type);
}
