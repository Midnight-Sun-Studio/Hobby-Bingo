/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        share-goal-lists.spec.js
 * Description: Browser tests for exporting the user's own goal lists to a file, and importing them again.
 *
 * This file is part of Hobby Bingo.
 */

import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { PRESET_CARDS } from '../../src/card/preset-cards.js';
import { GOAL_LIST_STORAGE_KEY } from '../../src/storage/goal-list-storage.js';
import { makerField } from './card-actions.js';
import { press } from './press.js';

const DRAGONS = { goals: ['Paint a dragon', 'Base a dragon'], id: '11111111-1111-4111-8111-111111111111', name: 'Dragons', updatedAt: '2026-12-27T12:00:00.000Z' };
const FILE_NAME = 'hobby-bingo-goal-lists.json';
const NEW_DRAGONS = { ...DRAGONS, goals: ['Paint a dragon', 'Sculpt a dragon'] };
const SHIPS = { goals: ['Build a ship', 'Rig a ship'], id: '22222222-2222-4222-8222-222222222222', name: 'Ships', updatedAt: '2026-12-26T12:00:00.000Z' };
// After SHIPS, which it is made from.
const NEW_SHIPS = { ...SHIPS, goals: ['Sink a ship'] };

test.beforeEach(async ({ page }) => {
	await page.goto('./');
	await press(page.getByRole('button', { exact: true, name: 'Settings' }));
	await press(page.getByRole('checkbox', { name: 'Use custom lists' }));
	await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { exact: true, name: 'Close' }));
});

test.describe('exporting goal lists', () => {
	test('Export lists shows only once there is a list', async ({ page }) => {
		await expect(importButton(page)).toBeVisible();
		await expect(exportButton(page)).toBeHidden();

		await saveLists(page, [DRAGONS]);

		await expect(exportButton(page)).toBeVisible();
	});

	test('every list is ticked to begin with, and all of them go in one file', async ({ page }) => {
		await saveLists(page, [DRAGONS, SHIPS]);
		await press(exportButton(page));
		await expect(exportDialog(page).getByRole('checkbox', { checked: true })).toHaveCount(2);

		const { contents, fileName } = await finishExport(page);

		expect(fileName).toBe(FILE_NAME);
		expect(contents.lists).toEqual([DRAGONS, SHIPS]);
		await expect(ownLists(page).getByRole('status')).toHaveText(`Your goal lists file is ready: ${FILE_NAME}`);
		await expect(exportButton(page)).toBeFocused();
	});

	test('a list that is unticked is left out of the file, and is ticked again next time', async ({ page }) => {
		await saveLists(page, [DRAGONS, SHIPS]);
		await press(exportButton(page));
		await press(exportDialog(page).getByRole('checkbox', { name: 'Dragons' }));

		expect((await finishExport(page)).contents.lists).toEqual([SHIPS]);

		await press(exportButton(page));
		await expect(exportDialog(page).getByRole('checkbox', { name: 'Dragons' })).toBeChecked();
	});

	test('with no list ticked, no file is made and a message says why until one is ticked', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await press(exportButton(page));
		await press(exportDialog(page).getByRole('checkbox', { name: 'Dragons' }));
		await press(exportDialog(page).getByRole('button', { name: 'Export lists' }));

		await expect(exportDialog(page).getByText('Choose at least one list.')).toBeVisible();
		await expect(exportDialog(page).getByRole('group')).toBeFocused();

		await press(exportDialog(page).getByRole('checkbox', { name: 'Dragons' }));

		await expect(exportDialog(page).getByText('Choose at least one list.')).toBeHidden();
	});

	test('a change made in another tab is in the file', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await storeLists(page, [NEW_DRAGONS, SHIPS]);
		await press(exportButton(page));

		expect((await finishExport(page)).contents.lists).toEqual([NEW_DRAGONS, SHIPS]);
		await expect(listNames(page)).toHaveText(['Dragons', 'Ships']);
	});

	test('when every list was deleted in another tab, there is nothing to export', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await storeLists(page, []);
		await press(exportButton(page));

		await expect(exportButton(page)).toBeHidden();
		await expect(exportDialog(page)).toBeHidden();
		await expect(page.getByRole('button', { name: 'New goal list' })).toBeFocused();
	});

	test('cancelling makes no file', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await press(exportButton(page));
		await press(exportDialog(page).getByRole('button', { name: 'Cancel' }));

		await expect(exportDialog(page)).toBeHidden();
		await expect(ownLists(page).getByRole('status')).toHaveText('');
	});

	test('the dialog can be used with the keyboard', async ({ page }) => {
		await saveLists(page, [DRAGONS, SHIPS]);
		await exportButton(page).focus();
		await page.keyboard.press('Enter');
		await exportDialog(page).getByRole('checkbox', { name: 'Dragons' }).focus();
		await page.keyboard.press('Space');

		const downloading = page.waitForEvent('download');

		await page.keyboard.press('Enter');

		expect(JSON.parse(await readFile(await (await downloading).path(), 'utf8')).lists).toEqual([SHIPS]);
	});
});

test.describe('importing goal lists', () => {
	test('an exported file brings the lists back in a browser that has none', async ({ page }) => {
		await saveLists(page, [DRAGONS, SHIPS]);
		await press(exportButton(page));

		const { buffer } = await finishExport(page);

		await saveLists(page, []);
		await importFile(page, { buffer, mimeType: 'application/json', name: FILE_NAME });

		await expectCounts(page, { added: 2, left: 0, replaced: 0 });
		expect(await savedLists(page)).toEqual([DRAGONS, SHIPS]);
		await expect(listNames(page)).toHaveText(['Dragons', 'Ships']);
		await page.reload();
		await expect(listNames(page)).toHaveText(['Dragons', 'Ships']);
	});

	test('lists already there are kept, and stay ticked for the card', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await listBox(page, 'Dragons').check();
		await importLists(page, [SHIPS]);

		await expect(listNames(page)).toHaveText(['Dragons', 'Ships']);
		await expect(listBox(page, 'Dragons')).toBeChecked();
	});

	test('importing the same file twice adds nothing and asks nothing, even when a list was given a number', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await importLists(page, [{ ...SHIPS, name: 'Dragons' }]);
		await expect(listNames(page)).toHaveText(['Dragons', 'Dragons 2']);

		await importLists(page, [{ ...SHIPS, name: 'Dragons' }]);

		await expectCounts(page, { added: 0, left: 1, replaced: 0 });
		await expect(listNames(page)).toHaveText(['Dragons', 'Dragons 2']);
	});

	test('a changed list replaces the one in the app once the user agrees', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await importLists(page, [NEW_DRAGONS]);
		await expect(replaceDialog(page)).toContainText('“Dragons”');
		expect(await savedLists(page)).toEqual([DRAGONS]);

		await press(replaceDialog(page).getByRole('button', { name: 'Replace list' }));

		await expectCounts(page, { added: 0, left: 0, replaced: 1 });
		expect(await savedLists(page)).toEqual([NEW_DRAGONS]);
		await expect(importButton(page)).toBeFocused();
	});

	test('a changed list is left as it was when the user keeps it, or presses Escape', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await importLists(page, [NEW_DRAGONS]);
		await press(replaceDialog(page).getByRole('button', { name: 'Keep list' }));
		await expectCounts(page, { added: 0, left: 1, replaced: 0 });

		await importLists(page, [NEW_DRAGONS]);
		// The file is read first, so the question takes a moment to open.
		await expect(replaceDialog(page)).toBeVisible();
		await page.keyboard.press('Escape');

		await expectCounts(page, { added: 0, left: 1, replaced: 0 });
		expect(await savedLists(page)).toEqual([DRAGONS]);
	});

	test('each changed list is asked about by itself, and the question gives its new name', async ({ page }) => {
		await saveLists(page, [DRAGONS, SHIPS]);
		await importLists(page, [{ ...NEW_DRAGONS, name: 'Big dragons' }, NEW_SHIPS]);
		await expect(replaceDialog(page)).toContainText('“Dragons”');
		await expect(replaceDialog(page)).toContainText('“Big dragons”');
		await press(replaceDialog(page).getByRole('button', { name: 'Keep list' }));
		await expect(replaceDialog(page)).toContainText('“Ships”');
		await press(replaceDialog(page).getByRole('button', { name: 'Replace list' }));

		await expectCounts(page, { added: 0, left: 1, replaced: 1 });
		expect(await savedLists(page)).toEqual([DRAGONS, NEW_SHIPS]);
	});

	for (const [kind, text, message] of [
		['is not a goal lists file', 'notes', 'This is not a Hobby Bingo goal lists file'],
		['is damaged', listFileText([SHIPS, { ...DRAGONS, goals: [] }]), 'This goal lists file is damaged'],
		['is from a newer version of the app', listFileText([SHIPS], 99), 'newer version of Hobby Bingo'],
		['holds no lists', listFileText([]), 'This file holds no goal lists'],
	]) {
		test(`a file that ${kind} is refused and changes nothing`, async ({ page }) => {
			await saveLists(page, [DRAGONS]);
			await importFile(page, textFile(text));

			await expect(ownLists(page).getByRole('alert')).toContainText(message);
			expect(await savedLists(page)).toEqual([DRAGONS]);
		});
	}

	test('a file that will not open is refused and changes nothing', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		// Stands in for a file that was moved or deleted after it was picked.
		await page.evaluate(() => {
			window.File.prototype.text = () => Promise.reject(new DOMException('Gone', 'NotFoundError'));
		});
		await importLists(page, [SHIPS]);

		await expect(ownLists(page).getByRole('alert')).toContainText('This file could not be opened');
		expect(await savedLists(page)).toEqual([DRAGONS]);
	});

	test('lists saved by a newer version of the app are not replaced by an import', async ({ page }) => {
		await storeLists(page, [DRAGONS], 99);
		await importLists(page, [SHIPS]);

		await expect(ownLists(page).getByRole('alert')).toContainText('Your goal lists were saved by a newer version of Hobby Bingo');
		expect(await savedLists(page)).toEqual([DRAGONS]);
	});

	test('importing a good file after a refused one clears the message', async ({ page }) => {
		await importFile(page, textFile('notes'));
		await expect(ownLists(page).getByRole('alert')).toBeVisible();
		await importLists(page, [SHIPS]);

		await expectCounts(page, { added: 1, left: 0, replaced: 0 });
		await expect(ownLists(page).getByRole('alert')).toBeHidden();
	});

	test('lists that do not fit on the device are not saved, and a message says so', async ({ page }) => {
		await saveLists(page, [DRAGONS]);
		await page.evaluate(() => {
			Object.getPrototypeOf(window.localStorage).setItem = () => {
				throw new DOMException('Full', 'QuotaExceededError');
			};
		});
		await importLists(page, [SHIPS]);

		await expect(ownLists(page).getByRole('alert')).toContainText('there is no room left');
		await expect(ownLists(page).getByRole('status')).toHaveText('');
		await expect(listNames(page)).toHaveText(['Dragons']);
		expect(await savedLists(page)).toEqual([DRAGONS]);
	});

	test('names and goals that look like HTML are shown as text', async ({ page }) => {
		const list = { ...DRAGONS, goals: ['<i>1</i>'], name: '<b>Bold</b>' };

		await importLists(page, [list]);
		await expect(listNames(page)).toHaveText(['<b>Bold</b>']);
		await press(exportButton(page));
		await expect(exportDialog(page).getByRole('checkbox', { name: '<b>Bold</b>' })).toBeVisible();
		await press(exportDialog(page).getByRole('button', { name: 'Cancel' }));

		await importLists(page, [{ ...list, goals: ['<i>2</i>'] }]);

		await expect(replaceDialog(page)).toContainText('“<b>Bold</b>”');
	});

	test('the message about an import goes once a list is deleted', async ({ page }) => {
		await importLists(page, [DRAGONS]);
		await expectCounts(page, { added: 1, left: 0, replaced: 0 });
		await press(page.getByRole('button', { name: 'Delete Dragons' }));
		await press(page.getByRole('dialog', { name: 'Delete this goal list?' }).getByRole('button', { name: 'Delete list' }));

		await expect(ownLists(page).getByRole('status')).toHaveText('');
		await expect(exportButton(page)).toBeHidden();
	});
});

test('the buttons are hidden for a preset card and while custom lists are off', async ({ page }) => {
	await saveLists(page, [DRAGONS]);
	await makerField(page, 'Grid size').selectOption({ label: PRESET_CARDS[0].title });
	await expect(importButton(page)).toBeHidden();
	await expect(exportButton(page)).toBeHidden();
	await makerField(page, 'Grid size').selectOption('5');
	await expect(importButton(page)).toBeVisible();

	await press(page.getByRole('button', { exact: true, name: 'Settings' }));
	await press(page.getByRole('checkbox', { name: 'Use custom lists' }));
	await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { exact: true, name: 'Close' }));

	await expect(importButton(page)).toBeHidden();
	await expect(exportButton(page)).toBeHidden();
});

/**
 * Checks what the app says an import did.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {{added: number, left: number, replaced: number}} counts - The number of lists expected for each.
 */
async function expectCounts(page, { added, left, replaced }) {
	await expect(ownLists(page).getByRole('status')).toHaveText(`Import finished. Lists added: ${added}. Replaced: ${replaced}. Left as they were: ${left}.`);
}

/**
 * Finds the button that opens the export dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function exportButton(page) {
	return ownLists(page).getByRole('button', { name: 'Export lists' });
}

/**
 * Finds the dialog that asks which lists to export.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function exportDialog(page) {
	return page.getByRole('dialog', { name: 'Export your goal lists' });
}

/**
 * Exports the lists ticked in the open dialog.
 * @param {import('@playwright/test').Page} page - The app page, with the export dialog open.
 * @returns {Promise<{buffer: Buffer, contents: object, fileName: string}>} The file, and what it holds.
 */
async function finishExport(page) {
	const downloading = page.waitForEvent('download');

	await press(exportDialog(page).getByRole('button', { name: 'Export lists' }));

	const download = await downloading;
	const buffer = await readFile(await download.path());

	return { buffer, contents: JSON.parse(buffer.toString('utf8')), fileName: download.suggestedFilename() };
}

/**
 * Finds the Import lists button.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function importButton(page) {
	return ownLists(page).getByRole('button', { name: 'Import lists' });
}

/**
 * Presses Import lists and picks a file.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The file to pick.
 */
async function importFile(page, file) {
	const picker = page.waitForEvent('filechooser');

	await press(importButton(page));
	await (await picker).setFiles(file);
}

/**
 * Imports a file that holds some lists.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {object[]} lists - The lists.
 */
async function importLists(page, lists) {
	await importFile(page, textFile(listFileText(lists)));
}

/**
 * Finds the tick-box that chooses one of the user's own lists for a card.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The tick-box.
 */
function listBox(page, name) {
	return ownLists(page).getByRole('checkbox', { exact: true, name });
}

/**
 * Writes the text of a goal lists file.
 * @param {object[]} lists - The lists in it.
 * @param {number} [formatVersion] - Its format version.
 * @returns {string} The text.
 */
function listFileText(lists, formatVersion = 1) {
	return JSON.stringify({ app: 'hobby-bingo-goal-lists', exportedAt: '2026-12-28T09:30:00.000Z', formatVersion, lists });
}

/**
 * Finds the names of the user's own lists.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The names, in order.
 */
function listNames(page) {
	return ownLists(page).locator('.goal-list-choice-name');
}

/**
 * Finds the part of the Make a card form that holds the user's own lists.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The part.
 */
function ownLists(page) {
	return page.locator('.own-goal-lists');
}

/**
 * Finds the dialog that asks before a list is replaced.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function replaceDialog(page) {
	return page.getByRole('dialog', { name: 'Replace this goal list?' });
}

/**
 * Reads the lists saved in the browser.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<object[]>} The lists.
 */
async function savedLists(page) {
	return page.evaluate((key) => JSON.parse(localStorage.getItem(key)).lists, GOAL_LIST_STORAGE_KEY);
}

/**
 * Puts lists straight into the browser's storage in place of any there, and opens the page again to show them.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {object[]} lists - The lists.
 */
async function saveLists(page, lists) {
	await storeLists(page, lists);
	await page.reload();
	await expect(listNames(page)).toHaveCount(lists.length);
}

/**
 * Puts lists straight into the browser's storage in place of any there, as another tab would, without showing them.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {object[]} lists - The lists.
 * @param {number} [formatVersion] - The format version they are saved with.
 */
async function storeLists(page, lists, formatVersion = 1) {
	await page.evaluate(([key, text]) => localStorage.setItem(key, text), [GOAL_LIST_STORAGE_KEY, JSON.stringify({ formatVersion, lists })]);
}

/**
 * Makes a file from text, ready to choose.
 * @param {string} text - What the file holds.
 * @returns {{buffer: Buffer, mimeType: string, name: string}} The file.
 */
function textFile(text) {
	return { buffer: Buffer.from(text), mimeType: 'application/json', name: FILE_NAME };
}
