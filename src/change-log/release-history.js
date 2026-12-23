/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        release-history.js
 * Description: Every release of the app with its notes, shown in the change log (FR-51).
 *
 * This file is part of Hobby Bingo.
 */

/**
 * One release of the app.
 * @typedef {object} Release
 * @property {string} date - The day it was released, as YYYY-MM-DD.
 * @property {string} notes - A copy of the notes on its GitHub release, in Markdown.
 * @property {string} version - Its version, such as "1.4.83".
 */

/**
 * Every release, newest first. The deploy workflow writes the real history into its own copy of this file, so the
 * repository only holds this placeholder for local runs and tests. Keep this exact form:
 * scripts/release/release-logic.js finds and replaces the list.
 * @type {readonly Release[]}
 */
export const RELEASE_HISTORY = Object.freeze([
	{
		date: '2026-12-23',
		notes: '- This is a local copy of the app. The published app lists every release here.\n',
		version: '2.0.0',
	},
]);
