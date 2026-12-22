/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        version.js
 * Description: The app's version number, shown in the page footer.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * The app version as VERSION.BUILD.ISSUE. VERSION is the requirements release being built towards, and is changed by
 * hand, here and in service-worker.js. The deploy workflow stamps the real BUILD and ISSUE into its own copies of both
 * files, so the repository always reads 1.0.0 locally. Keep this exact form: scripts/release/release-logic.js finds and
 * replaces the quoted value.
 * @type {string}
 */
export const APP_VERSION = '1.0.0';
