/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        base64.js
 * Description: Turns bytes into Base64 text and back, so images can be kept in a JSON file.
 *
 * This file is part of Hobby Bingo.
 */

// String.fromCharCode takes each byte as an argument, and browsers limit how many arguments one call can have, so a
// photo is turned into text a piece at a time.
const CHUNK_SIZE = 0x8000;

/**
 * Reads Base64 text back into bytes.
 * @param {string} text - The Base64 text.
 * @returns {Uint8Array} The bytes.
 * @throws {TypeError} If the text is not Base64.
 */
export function base64ToBytes(text) {
	let binary;

	try {
		binary = atob(text);
	}
	catch {
		throw new TypeError('The text is not Base64.');
	}

	return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

/**
 * Writes bytes as Base64 text.
 * @param {Uint8Array} bytes - The bytes.
 * @returns {string} The Base64 text.
 */
export function bytesToBase64(bytes) {
	let binary = '';

	for (let start = 0; start < bytes.length; start += CHUNK_SIZE) {
		binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK_SIZE));
	}

	return btoa(binary);
}
