/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        app-files.js
 * Description: Lists every file the app needs offline, and matches addresses to them.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Every file the app needs, by its path from the app's folder, with './' for the page itself. Add each new file here:
 * tests/unit/offline/app-files.test.js fails while this list and src/ differ.
 * @type {readonly string[]}
 */
export const APP_FILES = Object.freeze([
	'./',
	'app.js',
	'backup/backup-messages.js',
	'backup/backup.css',
	'backup/card-export.js',
	'backup/card-import.js',
	'backup/data-file.js',
	'base/base.css',
	'base/dialog.css',
	'base/forms.css',
	'base/theme.css',
	'bingo/bingo-lines.js',
	'bingo/bingo-message.js',
	'bingo/celebration.css',
	'bingo/celebration.js',
	'bingo/firework-canvas.js',
	'bingo/firework-show.js',
	'card/card-collection.js',
	'card/card-details-editor.js',
	'card/card-details-form.js',
	'card/card-details.js',
	'card/card-format.js',
	'card/card-generator.js',
	'card/card-list.css',
	'card/card-list.js',
	'card/card-maker.js',
	'card/card-options-form.js',
	'card/card-panel.js',
	'card/card-saver.js',
	'card/card-view.js',
	'card/card.css',
	'card/default-goals.js',
	'card/grid-size.js',
	'card/preset-cards.js',
	'change-log/change-log.css',
	'change-log/change-log.js',
	'change-log/release-history.js',
	'change-log/release-notes.js',
	'download/card-image-layout.js',
	'download/card-image.js',
	'download/card-painter.js',
	'download/download-controls.js',
	'download/download.css',
	'download/share-picture.js',
	'icons/app-icon-192.png',
	'icons/app-icon-512.png',
	'icons/app-icon-apple-180.png',
	'icons/app-icon-maskable-512.png',
	'icons/app-icon.svg',
	'goal-list/category-lists.js',
	'goal-list/goal-list-export.js',
	'goal-list/goal-list-file.js',
	'goal-list/goal-list-format.js',
	'goal-list/goal-list-import.js',
	'goal-list/goal-list-merge.js',
	'goal-list/goal-list-messages.js',
	'goal-list/goal-list-panel.js',
	'goal-list/goal-list-picker.js',
	'goal-list/goal-list-viewer.js',
	'goal-list/goal-list.css',
	'goal-list/goal-lists.js',
	'install/home-screen-tip.js',
	'install/home-screen.css',
	'install/home-screen.js',
	'manifest.webmanifest',
	'offline/app-files.js',
	'offline/offline-rules.js',
	'offline/offline-support.js',
	'page-layout/collapsible-sections.js',
	'page-layout/edit-mode.js',
	'page-layout/page-layout-format.js',
	'page-layout/page-layout.css',
	'photo/crop.js',
	'photo/heic-file.js',
	'photo/heic-reader.js',
	'photo/libheif/libheif.js',
	'photo/photo-crop.css',
	'photo/photo-cropper.js',
	'photo/photo-date.js',
	'photo/photo-format.js',
	'photo/photo-image.js',
	'privacy/privacy-notice.js',
	'privacy/privacy.css',
	'settings/date-display.js',
	'settings/date-format.js',
	'settings/settings-file.js',
	'settings/settings-format.js',
	'settings/settings-panel.js',
	'settings/settings.css',
	'settings/theme-picker.css',
	'settings/theme-picker.js',
	'settings/theme.js',
	'settings/year-end-lock.js',
	'shared/apple-mobile.js',
	'shared/ask-dialog.js',
	'shared/base64.js',
	'shared/calendar-date.js',
	'shared/field-error.js',
	'shared/file-name.js',
	'shared/open-dialog.js',
	'shared/record-checks.js',
	'shared/save-file.js',
	'shared/select-options.js',
	'shared/shuffle.js',
	'shared/theme-colour.js',
	'shell/shell.css',
	'square/long-words.js',
	'square/square-changes.js',
	'square/square-date.js',
	'square/square-dialog.js',
	'square/square-edits.js',
	'square/square-fields.js',
	'square/square-step.js',
	'square/square.css',
	'storage/card-storage.js',
	'storage/file-cache.js',
	'storage/goal-list-storage.js',
	'storage/page-layout-storage.js',
	'storage/persistent-storage.js',
	'storage/prompt-storage.js',
	'storage/save-error.js',
	'storage/settings-storage.js',
	'strings/en.js',
	'version.js',
	'watermark/watermark-adjuster.js',
	'watermark/watermark-controls.js',
	'watermark/watermark-file.js',
	'watermark/watermark-look.js',
	'watermark/watermark-reader.js',
	'watermark/watermark-view.js',
	'watermark/watermark.css',
]);

/**
 * How the names of all the app's caches start.
 * @type {string}
 */
export const CACHE_PREFIX = 'hobby-bingo-files-';

const PAGE = './';

/**
 * Finds which of the app's files an address is for.
 * @param {string} url - A full address. Its query and fragment are ignored.
 * @param {string} scope - The full address of the app's folder, ending in a slash.
 * @returns {string|null} The file as APP_FILES lists it, or null when it is not one of the app's files.
 */
export function appFileFor(url, scope) {
	const { origin, pathname } = new URL(url);
	const address = `${origin}${pathname}`;

	if (!address.startsWith(scope)) {
		return null;
	}

	const path = address.slice(scope.length);
	const file = path === '' || path === 'index.html' ? PAGE : path;

	return APP_FILES.includes(file) ? file : null;
}

/**
 * Names the cache that holds one version's files, so an update never mixes its files with those of the version before.
 * @param {string} version - The app version.
 * @returns {string} The name.
 */
export function cacheNameFor(version) {
	return `${CACHE_PREFIX}${version}`;
}
