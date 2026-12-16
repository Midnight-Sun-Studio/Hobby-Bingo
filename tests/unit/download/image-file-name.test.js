/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        image-file-name.test.js
 * Description: Unit tests for the file name a downloaded card image gets.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { imageFileName } from '../../../src/download/image-file-name.js';

describe('imageFileName', () => {
	test('imageFileName keeps an ordinary title as it is', () => {
		assert.equal(imageFileName('My Models 2027'), 'My Models 2027.png');
	});

	test('imageFileName removes the characters Windows, macOS or Android do not allow', () => {
		assert.equal(imageFileName('A/B\\C:D*E?F"G<H>I|J 2027'), 'ABCDEFGHIJ 2027.png');
	});

	test('imageFileName removes characters that cannot be seen, which could disguise the file type', () => {
		assert.equal(imageFileName('My\u0000 ‮Models\n2027'), 'My Models2027.png');
	});

	test('imageFileName leaves one space where removed characters had spaces on both sides', () => {
		assert.equal(imageFileName('Paint / Build 2027'), 'Paint Build 2027.png');
	});

	test('imageFileName removes dots and spaces from the ends, so the file is not hidden', () => {
		assert.equal(imageFileName(' ..Models 2027. '), 'Models 2027.png');
	});

	test('imageFileName keeps accents, other alphabets and emoji', () => {
		assert.equal(imageFileName('Pâinting 模型 🎨 2027'), 'Pâinting 模型 🎨 2027.png');
	});
});
