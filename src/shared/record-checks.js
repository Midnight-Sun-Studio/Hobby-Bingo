/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        record-checks.js
 * Description: Checks shared by every versioned record the app stores or reads from a file: cards, photos and data files.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Tells whether a record has a usable ID.
 * @param {object} record - The record to check.
 * @returns {boolean} True when the record's id is text that is not empty.
 */
export function hasId(record) {
	return typeof record.id === 'string' && record.id !== '';
}

/**
 * Tells whether a value is an object that can hold a record's fields, as opposed to null, a list or a plain value.
 * @param {*} value - The value to check.
 * @returns {boolean} True for objects other than arrays and null.
 */
export function isPlainObject(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Tells whether this version of the app can read a record written with a given format version.
 * A newer version is refused, because reading and saving it again could lose data this version does not understand.
 * @param {*} version - The record's formatVersion.
 * @param {number} currentVersion - The newest format version this app writes.
 * @returns {boolean} True for whole numbers from 1 up to currentVersion.
 */
export function isReadableVersion(version, currentVersion) {
	return Number.isInteger(version) && version >= 1 && version <= currentVersion;
}
