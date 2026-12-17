/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-name.test.js
 * Description: Unit tests for the names of the files the app saves, such as card images and card files.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { safeFileName } from '../../../src/shared/file-name.js';

describe('safeFileName', () => {
	test('safeFileName keeps an ordinary title as it is and adds the extension', () => {
		assert.equal(safeFileName('My Models 2027', 'png'), 'My Models 2027.png');
	});

	test('safeFileName adds the extension it is given', () => {
		assert.equal(safeFileName('My Models 2027', 'json'), 'My Models 2027.json');
	});

	test('safeFileName removes the characters Windows, macOS or Android do not allow', () => {
		assert.equal(safeFileName('A/B\\C:D*E?F"G<H>I|J 2027', 'png'), 'ABCDEFGHIJ 2027.png');
	});

	test('safeFileName removes characters that cannot be seen, which could disguise the file type', () => {
		assert.equal(safeFileName('My\u0000 \u202eModels\n2027', 'png'), 'My Models2027.png');
	});

	test('safeFileName leaves one space where removed characters had spaces on both sides', () => {
		assert.equal(safeFileName('Paint / Build 2027', 'png'), 'Paint Build 2027.png');
	});

	test('safeFileName removes dots and spaces from the ends, so the file is not hidden', () => {
		assert.equal(safeFileName(' ..Models 2027. ', 'png'), 'Models 2027.png');
	});

	test('safeFileName keeps accents, other alphabets and emoji', () => {
		assert.equal(safeFileName('Pâinting 模型 🎨 2027', 'png'), 'Pâinting 模型 🎨 2027.png');
	});
});
