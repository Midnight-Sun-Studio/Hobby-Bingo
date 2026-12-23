/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        edit-square.spec.js
 * Description: Browser tests for changing a square after the card is made: its goal and date, undoing it, and replacing or moving its photo.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { DEFAULT_GOALS } from '../../src/card/default-goals.js';
import { addPhoto, crossOff, makeFirstCard, openSquare, squareDialog, turnOnEditMode } from './card-actions.js';
import { cardSquares, dateBanner, squareButton, squarePhoto } from './card-squares.js';
import { datedPhoto, middleColour, stripedImage } from './image-files.js';
import { press } from './press.js';

const NOW = new Date('2027-03-10T12:00:00');
// Playwright's browsers use US English unless told otherwise, so dates show the month first.
const TODAY_TEXT = 'Mar 10, 2027';

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	await page.goto('./');
	await makeFirstCard(page);
	await turnOnEditMode(page);
});

test.describe('changing a goal', () => {
	test('a goal can be changed to another one from the list, and stays changed after a reload', async ({ page }) => {
		const otherGoal = DEFAULT_GOALS.map(({ text }) => text).find((text) => text !== 'Any Model');
		await startEdit(page, 12, 'Change goal');
		await expect(squareDialog(page).getByLabel('Goal', { exact: true })).toHaveValue('Any Model');

		await squareDialog(page).getByLabel('Goal', { exact: true }).selectOption(otherGoal);
		await pressInDialog(page, 'Save goal');

		await expect(squareDialog(page)).toBeHidden();
		await expect(goalOf(page, 12)).toHaveText(otherGoal);
		await page.reload();
		await expect(goalOf(page, 12)).toHaveText(otherGoal);
	});

	test('the user can write their own goal', async ({ page }) => {
		await writeGoal(page, 3, 'Paint a dragon');

		await expect(goalOf(page, 3)).toHaveText('Paint a dragon');
		await expect(squareButton(page, 3)).toBeFocused();
	});

	test('the box for the user\'s own goal only shows when they choose to write one', async ({ page }) => {
		await startEdit(page, 12, 'Change goal');

		await expect(squareDialog(page).getByLabel('Your own goal')).toBeHidden();
		await squareDialog(page).getByLabel('Goal', { exact: true }).selectOption('Write my own goal');

		await expect(squareDialog(page).getByLabel('Your own goal')).toBeVisible();
	});

	test('a goal the user wrote is filled in when they change it again', async ({ page }) => {
		await writeGoal(page, 3, 'Paint a dragon');

		await startEdit(page, 3, 'Change goal');

		await expect(squareDialog(page).getByLabel('Your own goal')).toHaveValue('Paint a dragon');
	});

	test('an empty goal shows a message and changes nothing', async ({ page }) => {
		const goal = await goalOf(page, 3).textContent();
		await startEdit(page, 3, 'Change goal');
		await squareDialog(page).getByLabel('Goal', { exact: true }).selectOption('Write my own goal');

		await pressInDialog(page, 'Save goal');

		await expect(squareDialog(page).getByLabel('Your own goal')).toHaveAccessibleDescription('Enter a goal for this square.');
		await expect(squareDialog(page).getByLabel('Your own goal')).toBeFocused();
		await expect(goalOf(page, 3)).toHaveText(goal);
	});

	test('changing one goal leaves completed squares as they are', async ({ page }) => {
		await crossOff(page, 4);

		await writeGoal(page, 3, 'Paint a dragon');

		await expect(squareButton(page, 4)).toHaveAttribute('data-mark', 'cross');
		await expect(dateBanner(page, 3)).toBeHidden();
	});

	test('a long goal with no spaces fits its square on the narrowest phone', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });

		await writeGoal(page, 3, 'W'.repeat(40));
		await expect(goalOf(page, 3)).toHaveText('W'.repeat(40));

		const overflow = await squareButton(page, 3).evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);

		expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
	});

	test('a completed square does not offer to change its goal', async ({ page }) => {
		await crossOff(page, 3);

		await openSquare(page, 3);

		await expect(squareDialog(page).getByRole('button', { name: 'Change goal' })).toBeHidden();
	});
});

test.describe('changing a completion date', () => {
	test('a completed square\'s date can be changed, and stays changed after a reload', async ({ page }) => {
		await crossOff(page, 3);
		await startEdit(page, 3, 'Change date');
		await expect(squareDialog(page).getByLabel('Completion date')).toHaveValue('2027-03-10');

		await squareDialog(page).getByLabel('Completion date').fill('2027-02-14');
		await pressInDialog(page, 'Save date');

		await expect(squareDialog(page)).toBeHidden();
		await expect(dateBanner(page, 3)).toContainText('Feb 14, 2027');
		await page.reload();
		await expect(dateBanner(page, 3)).toContainText('Feb 14, 2027');
	});

	test('changing the date of a photo square keeps its photo', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await startEdit(page, 3, 'Change date');

		await squareDialog(page).getByLabel('Completion date').fill('2027-02-14');
		await pressInDialog(page, 'Save date');

		await expect(dateBanner(page, 3)).toContainText('Feb 14, 2027');
		await expect.poll(() => middleColour(squarePhoto(page, 3))).toBe('green');
	});

	for (const { description, message, value } of [
		{ description: 'a date after today', message: 'Choose today or an earlier date.', value: '2027-03-11' },
		{ description: 'an empty date', message: 'Enter a full date, with the day, month and year.', value: '' },
	]) {
		test(`${description} shows a message and changes nothing`, async ({ page }) => {
			await crossOff(page, 3);
			await startEdit(page, 3, 'Change date');

			await squareDialog(page).getByLabel('Completion date').fill(value);
			await pressInDialog(page, 'Save date');

			await expect(squareDialog(page).getByLabel('Completion date')).toHaveAccessibleDescription(message);
			await expect(dateBanner(page, 3)).toContainText(TODAY_TEXT);
		});
	}
});

test.describe('undoing a square', () => {
	test('a crossed-off square is unfinished again once confirmed, and after a reload', async ({ page }) => {
		await crossOff(page, 3);
		await startEdit(page, 3, 'Undo square');

		await pressInDialog(page, 'Undo square');

		await expect(squareDialog(page)).toBeHidden();
		await expect(squareButton(page, 3)).not.toHaveAttribute('data-mark');
		await expect(dateBanner(page, 3)).toBeHidden();
		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);
		await expect(dateBanner(page, 3)).toBeHidden();
	});

	test('choosing Keep square leaves it complete', async ({ page }) => {
		await crossOff(page, 3);
		await startEdit(page, 3, 'Undo square');

		await pressInDialog(page, 'Keep square');

		await expect(squareDialog(page)).toBeHidden();
		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
	});

	test('undoing a photo square warns about its photo, then deletes it from the device', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await startEdit(page, 3, 'Undo square');
		await expect(squareDialog(page)).toContainText('its photo and date will be deleted');

		await pressInDialog(page, 'Undo square');

		await expect(squarePhoto(page, 3)).toBeHidden();
		expect(await countSavedPhotos(page)).toBe(0);
	});

	test('an undone square can be marked again', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await startEdit(page, 3, 'Undo square');
		await pressInDialog(page, 'Undo square');
		await expect(squareDialog(page)).toBeHidden();

		await crossOff(page, 3);

		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
	});

	test('a square that was changed in another tab is not undone, and a message says why', async ({ context, page }) => {
		await crossOff(page, 3);
		await startEdit(page, 3, 'Undo square');
		const otherTab = await context.newPage();
		await otherTab.goto('./');
		await expect(cardSquares(otherTab)).toHaveCount(25);
		await addPhoto(otherTab, 3, await stripedImage(otherTab));

		await pressInDialog(page, 'Undo square');

		await expect(squareDialog(page).getByRole('alert')).toContainText('changed in another tab');
		await page.reload();
		await expect(squarePhoto(page, 3)).toBeVisible();
	});
});

test.describe('replacing a photo', () => {
	test('a photo is replaced once confirmed, keeping its date and deleting the old photo', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await startReplacing(page, 3, await datedPhoto(page));
		await expect(squareDialog(page)).toContainText(`This square keeps its date, ${TODAY_TEXT}.`);
		// Moves the crop to the red stripe, so the new photo can be told from the old one.
		await squareDialog(page).getByLabel('Left and right').press('Home');

		await pressInDialog(page, 'Use photo');
		await pressInDialog(page, 'Replace photo');

		await expect(squareDialog(page)).toBeHidden();
		await expect.poll(() => middleColour(squarePhoto(page, 3))).toBe('red');
		await expect(dateBanner(page, 3)).toContainText(TODAY_TEXT);
		expect(await countSavedPhotos(page)).toBe(1);
	});

	test('choosing Keep old photo leaves the square as it was', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await startReplacing(page, 3, await stripedImage(page));
		await squareDialog(page).getByLabel('Left and right').press('Home');

		await pressInDialog(page, 'Use photo');
		await pressInDialog(page, 'Keep old photo');

		await expect(squareDialog(page)).toBeHidden();
		await page.reload();
		await expect(squarePhoto(page, 3)).toBeVisible();
		await expect.poll(() => middleColour(squarePhoto(page, 3))).toBe('green');
	});

	test('a new photo that is slow to open does not interrupt another change started meanwhile', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		const file = await stripedImage(page);
		await holdPhotos(page);
		const picker = page.waitForEvent('filechooser');
		await startEdit(page, 3, 'Change photo');
		await (await picker).setFiles(file);
		await expect(squareDialog(page).getByRole('status')).toHaveText('Opening your photo…');

		await pressInDialog(page, 'Undo square');
		await releasePhotos(page);

		await expect(squareDialog(page)).toContainText('Undo this square?');
		await expect(squareDialog(page).getByRole('button', { name: 'Use photo' })).toBeHidden();
	});

	test('a photo can be added to a crossed-off square, which keeps its date', async ({ page }) => {
		await crossOff(page, 3);

		await addPhoto(page, 3, await datedPhoto(page));

		await expect(squarePhoto(page, 3)).toBeVisible();
		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'photo');
		await expect(dateBanner(page, 3)).toContainText(TODAY_TEXT);
	});
});

test.describe('moving a photo', () => {
	test('a photo and its date move to a square still to do, and stay there after a reload', async ({ page }) => {
		await addPhoto(page, 3, await datedPhoto(page));
		await startEdit(page, 3, 'Move photo');

		await chooseTarget(page, 'row 3, column 3');

		await expect(squareDialog(page)).toBeHidden();
		await expect(squarePhoto(page, 12)).toBeVisible();
		await expect(dateBanner(page, 12)).toContainText('Jan 31, 2027');
		await expect(squarePhoto(page, 3)).toBeHidden();
		await expect(dateBanner(page, 3)).toBeHidden();
		await page.reload();
		await expect(squarePhoto(page, 12)).toBeVisible();
		await expect(dateBanner(page, 3)).toBeHidden();
	});

	test('moving to a completed square swaps the two once confirmed, so nothing is lost', async ({ page }) => {
		await crossOff(page, 12);
		await addPhoto(page, 3, await datedPhoto(page));
		await startEdit(page, 3, 'Move photo');

		await chooseTarget(page, 'row 3, column 3, complete');
		await expect(squareDialog(page)).toContainText('“Any Model” is already complete.');
		await pressInDialog(page, 'Swap squares');

		await expect(squareDialog(page)).toBeHidden();
		await expect(squarePhoto(page, 12)).toBeVisible();
		await expect(dateBanner(page, 12)).toContainText('Jan 31, 2027');
		await expect(squareButton(page, 3)).toHaveAttribute('data-mark', 'cross');
		await expect(dateBanner(page, 3)).toContainText(TODAY_TEXT);
	});

	test('choosing Keep as they are swaps nothing', async ({ page }) => {
		await crossOff(page, 12);
		await addPhoto(page, 3, await stripedImage(page));
		await startEdit(page, 3, 'Move photo');

		await chooseTarget(page, 'row 3, column 3, complete');
		await pressInDialog(page, 'Keep as they are');

		await expect(squareDialog(page)).toBeHidden();
		await expect(squarePhoto(page, 3)).toBeVisible();
		await expect(squareButton(page, 12)).toHaveAttribute('data-mark', 'cross');
	});

	test('a crossed-off square has no photo to move', async ({ page }) => {
		await crossOff(page, 3);

		await openSquare(page, 3);

		await expect(squareDialog(page).getByRole('button', { name: 'Undo square' })).toBeVisible();
		await expect(squareDialog(page).getByRole('button', { name: 'Move photo' })).toBeHidden();
	});

	test('a photo can be moved with the keyboard alone', async ({ page }) => {
		await addPhoto(page, 3, await stripedImage(page));
		await squareButton(page, 3).press('Enter');
		await squareDialog(page).getByRole('button', { name: 'Move photo' }).press('Enter');
		await expect(squareDialog(page).getByLabel('Move to')).toBeFocused();

		await squareDialog(page).getByRole('button', { name: 'Move photo' }).press('Enter');

		// The list starts on the first square.
		await expect(squarePhoto(page, 0)).toBeVisible();
		await expect(squareButton(page, 3)).toBeFocused();
	});
});

/**
 * Chooses the square a photo moves to and presses Move photo.
 * @param {import('@playwright/test').Page} page - The app page, with the Move photo step showing.
 * @param {string} place - The square's place, as the list gives it after the goal.
 */
async function chooseTarget(page, place) {
	const listEl = squareDialog(page).getByLabel('Move to');
	const value = await listEl.locator('option', { hasText: `(${place})` }).getAttribute('value');

	await listEl.selectOption(value);
	await pressInDialog(page, 'Move photo');
}

/**
 * Counts the photos saved on the device, whether or not a card uses them.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<number>} The number of photos.
 */
function countSavedPhotos(page) {
	return page.evaluate(() => new Promise((resolve, reject) => {
		const opening = indexedDB.open('hobby-bingo');

		opening.onerror = () => reject(opening.error);
		opening.onsuccess = () => {
			const counting = opening.result.transaction('photos').objectStore('photos').count();

			counting.onerror = () => reject(counting.error);
			counting.onsuccess = () => {
				opening.result.close();
				resolve(counting.result);
			};
		};
	}));
}

/**
 * Finds a square's goal.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @returns {import('@playwright/test').Locator} The goal.
 */
function goalOf(page, index) {
	return cardSquares(page).nth(index).locator('.card-square-goal');
}

/**
 * Makes photos wait to open until releasePhotos is called, as a large HEIC photo does on a slow phone.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function holdPhotos(page) {
	await page.evaluate(() => {
		const { decode } = Image.prototype;
		const released = new Promise((resolve) => {
			window.addEventListener('release-photos', resolve, { once: true });
		});

		Image.prototype.decode = async function decodeOnceReleased() {
			await released;

			return decode.call(this);
		};
	});
}

/**
 * Presses a button in the open square's dialog.
 * @param {import('@playwright/test').Page} page - The app page, with a square's dialog open.
 * @param {string} name - The button's name.
 */
async function pressInDialog(page, name) {
	await press(squareDialog(page).getByRole('button', { name }));
}

/**
 * Lets photos held by holdPhotos open, and gives them time to.
 * @param {import('@playwright/test').Page} page - The app page.
 */
async function releasePhotos(page) {
	await page.evaluate(() => new Promise((resolve) => {
		window.dispatchEvent(new Event('release-photos'));
		// Nothing on the page shows that a photo was opened and then dropped, so the test can only wait a moment.
		setTimeout(resolve, 500);
	}));
}

/**
 * Opens a square and presses one of the buttons that change it.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {string} name - The button's name.
 */
async function startEdit(page, index, name) {
	await openSquare(page, index);
	await pressInDialog(page, name);
}

/**
 * Opens a square that has a photo and picks another, ready to crop.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {{buffer: Buffer, mimeType: string, name: string}} file - The new photo.
 */
async function startReplacing(page, index, file) {
	const picker = page.waitForEvent('filechooser');

	await startEdit(page, index, 'Change photo');
	await (await picker).setFiles(file);
	await expect(squareDialog(page).getByRole('button', { name: 'Use photo' })).toBeVisible();
}

/**
 * Gives a square a goal of the user's own and saves it.
 * @param {import('@playwright/test').Page} page - The app page, showing a card.
 * @param {number} index - The square's place, counting from 0 in reading order.
 * @param {string} goal - The goal.
 */
async function writeGoal(page, index, goal) {
	await startEdit(page, index, 'Change goal');
	await squareDialog(page).getByLabel('Goal', { exact: true }).selectOption('Write my own goal');
	await squareDialog(page).getByLabel('Your own goal').fill(goal);
	await pressInDialog(page, 'Save goal');
	await expect(squareDialog(page)).toBeHidden();
}
