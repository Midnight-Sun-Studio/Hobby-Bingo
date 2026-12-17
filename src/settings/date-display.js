/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        date-display.js
 * Description: Writes a completion date in the date format chosen in the settings, for every place the app shows one.
 *
 * This file is part of Hobby Bingo.
 */

import { loadSettings } from '../storage/settings-storage.js';
import { formatDate } from './date-format.js';

/**
 * Writes a calendar date for people to read, in the date format saved in the settings (FR-36). The setting is read
 * each time, so a date shown after it changes is always in the new format.
 * @param {string} date - The date as YYYY-MM-DD. It must pass isCalendarDate.
 * @returns {string} The date in the chosen format.
 */
export function displayDate(date) {
	return formatDate(date, loadSettings().dateFormat);
}
