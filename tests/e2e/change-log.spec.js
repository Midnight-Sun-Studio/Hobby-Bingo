/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        change-log.spec.js
 * Description: Browser tests for the change log window, opened from the page footer.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { stampReleaseHistory } from '../../scripts/release/release-logic.js';
import { APP_VERSION } from '../../src/version.js';
import { press } from './press.js';
import { watchRequests } from './watch-requests.js';

const HISTORY_PATH = 'change-log/release-history.js';
const RELEASES = [
	{ date: '2027-03-04', notes: '- #120 A later change\n', version: '9.9.120' },
	{ date: '2026-12-23', notes: '- #99 Check the code\n- #57 Edit <b>cards</b>\n', version: APP_VERSION },
	{ date: '2026-12-14', notes: 'No changes to list.\n', version: '1.4.83' },
];

test.describe('change log', () => {
	test('the footer opens a change log that lists every release, in order', async ({ page }) => {
		await openChangeLog(page, RELEASES);

		await expect(changeLog(page).getByRole('heading', { level: 3 })).toHaveText(['Version 9.9.120', `Version ${APP_VERSION}`, 'Version 1.4.83']);
	});

	test('a release shows each change in its notes', async ({ page }) => {
		await openChangeLog(page, RELEASES);

		await expect(releaseEntry(page, APP_VERSION).getByRole('listitem')).toHaveText(['#99 Check the code', '#57 Edit <b>cards</b>']);
	});

	test('notes that are not a list show as they were written', async ({ page }) => {
		await openChangeLog(page, RELEASES);

		await expect(releaseEntry(page, '1.4.83').getByText('No changes to list.')).toBeVisible();
	});

	test('only the version in use is marked', async ({ page }) => {
		await openChangeLog(page, RELEASES);

		await expect(changeLog(page).getByText('The version you are using').filter({ visible: true })).toHaveCount(1);
		await expect(releaseEntry(page, APP_VERSION).getByText('The version you are using')).toBeVisible();
	});

	test('release dates follow the date format in the settings, even when it has just changed', async ({ page }) => {
		await openChangeLog(page, RELEASES);
		await press(changeLog(page).getByRole('button', { name: 'Close' }));

		await press(page.getByRole('button', { exact: true, name: 'Settings' }));
		await page.getByLabel('Date format').selectOption('day-first');
		await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }));
		await press(changeLogButton(page));

		await expect(releaseEntry(page, '9.9.120').getByRole('time')).toHaveText('04/03/2027');
	});

	test('Close shuts the change log and returns to the footer', async ({ page }) => {
		await openChangeLog(page, RELEASES);

		await press(changeLog(page).getByRole('button', { name: 'Close' }));

		await expect(changeLog(page)).toBeHidden();
		await expect(changeLogButton(page)).toBeFocused();
	});

	test('a long change log scrolls by keyboard and keeps Close on the screen', async ({ page }) => {
		await openChangeLog(page, manyReleases());
		const list = changeLog(page).getByRole('region', { name: 'Change log' });

		await expect(list).toBeFocused();
		await page.keyboard.press('End');

		await expect(changeLog(page).getByText('Version 1.1.1', { exact: true })).toBeInViewport();
		await expect(changeLog(page).getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
	});

	test('opening the change log asks the network for nothing', async ({ page }) => {
		await page.goto('./');
		const requests = watchRequests(page);

		await press(changeLogButton(page));

		await expect(releaseEntry(page, APP_VERSION)).toBeVisible();
		expect(requests).toEqual([]);
	});
});

/**
 * Finds the change log window.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function changeLog(page) {
	return page.getByRole('dialog', { name: 'Change log' });
}

/**
 * Finds the footer button that opens the change log.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function changeLogButton(page) {
	return page.getByRole('contentinfo').getByRole('button', { name: 'Change log' });
}

/**
 * Makes a history much longer than any screen.
 * @returns {object[]} Sixty releases, newest first, ending with version 1.1.1.
 */
function manyReleases() {
	return Array.from({ length: 60 }, (_, index) => ({ date: '2026-12-14', notes: '- #1 A change\n', version: `1.${60 - index}.1` }));
}

/**
 * Opens the app as if it had been deployed with these releases, then opens the change log.
 * @param {import('@playwright/test').Page} page - A new page.
 * @param {object[]} releases - The releases, newest first.
 */
async function openChangeLog(page, releases) {
	const source = await readFile(new URL(`../../src/${HISTORY_PATH}`, import.meta.url), 'utf8');

	await page.route(`**/${HISTORY_PATH}`, (route) => route.fulfill({ body: stampReleaseHistory(source, releases), contentType: 'text/javascript' }));
	await page.goto('./');
	await press(changeLogButton(page));
	await expect(changeLog(page)).toBeVisible();
}

/**
 * Finds one release in the change log.
 * @param {import('@playwright/test').Page} page - The app page, with the change log open.
 * @param {string} version - The release's version.
 * @returns {import('@playwright/test').Locator} The release's part of the list.
 */
function releaseEntry(page, version) {
	return changeLog(page).getByRole('article', { name: `Version ${version}` });
}
