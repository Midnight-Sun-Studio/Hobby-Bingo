/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-lists.spec.js
 * Description: Browser tests for choosing and mixing goal lists on a new card, and for making, changing and deleting the user's own lists.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { CHALLENGING_GOALS, DEFAULT_GOALS, FREE_GOAL } from '../../src/card/default-goals.js';
import { PRESET_CARDS } from '../../src/card/preset-cards.js';
import { CATEGORY_LISTS } from '../../src/goal-list/category-lists.js';
import { makerField, openSection, openSquare, squareDialog, turnOnEditMode } from './card-actions.js';
import { cardSquares, expectGoalsFit } from './card-squares.js';
import { press } from './press.js';

const DEFAULT_CENTRE_GOALS = [FREE_GOAL, ...CHALLENGING_GOALS];
const DEFAULT_TEXTS = DEFAULT_GOALS.map(({ text }) => text);
const NARROWEST_PHONE = { height: 568, width: 320 };
const OWN_GOALS = ['Paint a dragon', 'Build a barn', 'Finish a ship', 'Paint a cat', 'Rust a tank', 'Sculpt a tree'];
// The smallest text allowed for a goal with a long word on a phone, in pixels.
const SMALLEST_FONT_PX = 10;

test.beforeEach(async ({ page }) => {
	await page.goto('./');
});

test.describe('the Use custom lists setting', () => {
	test('it is off to begin with, so only the built-in lists show', async ({ page }) => {
		await expect(page.getByRole('button', { name: 'New goal list' })).toBeHidden();
		await press(page.getByRole('button', { exact: true, name: 'Settings' }));
		await expect(customListsSetting(page)).not.toBeChecked();
	});

	test('turning it on shows the custom lists straight away, and they are still there after a reload', async ({ page }) => {
		await setCustomLists(page, true);
		await expect(page.getByRole('button', { name: 'New goal list' })).toBeVisible();

		await page.reload();

		await expect(page.getByRole('button', { name: 'New goal list' })).toBeVisible();
	});

	test('turning it off hides a ticked list and leaves it out of the card, and turning it on brings it back', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await goalListBox(page, 'My ideas').check();

		await setCustomLists(page, false);

		await expect(goalListBox(page, 'My ideas')).toHaveCount(0);
		await makeCard(page);
		expect((await readGoals(page)).others.filter((goal) => !DEFAULT_TEXTS.includes(goal))).toEqual([]);

		await setCustomLists(page, true);
		await openSection(page, 'Make a card');
		await expect(goalListBox(page, 'My ideas')).toBeChecked();
	});

	test('turning it off clears a message about a custom list that is too short', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'Short list', OWN_GOALS.slice(0, 1));
		await chooseOnly(page, 'Short list');
		await press(page.getByRole('button', { name: 'Make card' }));
		await expect(page.getByText(/can fill only/)).toBeVisible();

		await setCustomLists(page, false);

		await expect(page.getByText(/can fill only/)).toBeHidden();
	});
});

test.describe('choosing a goal for a square', () => {
	test('Change goal offers every built-in list by name, and saves a category goal', async ({ page }) => {
		await makeCard(page);
		await turnOnEditMode(page);
		await openGoalStep(page, 0);

		await expect(goalChoice(page).locator('optgroup')).toHaveCount(CATEGORY_LISTS.length + 1);
		await expect(goalChoice(page).locator('optgroup[label="Scale Models"] option')).toHaveText(CATEGORY_LISTS.at(-1).goals.map(({ text }) => text));
		await goalChoice(page).selectOption('Weathering');
		await press(squareDialog(page).getByRole('button', { name: 'Save goal' }));

		await expect(cardSquares(page).first()).toHaveText('Weathering');
		await openGoalStep(page, 0);
		await expect(goalChoice(page)).toHaveValue('Weathering');
	});

	test('Change goal offers the user\'s own lists only while custom lists are on', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await makeCard(page);
		await turnOnEditMode(page);
		await openGoalStep(page, 0);
		await expect(goalChoice(page).locator('optgroup[label="My ideas"] option')).toHaveText(OWN_GOALS);
		await press(squareDialog(page).getByRole('button', { name: 'Cancel' }));

		await setCustomLists(page, false);
		await openGoalStep(page, 0);

		await expect(goalChoice(page).locator('optgroup[label="My ideas"]')).toHaveCount(0);
	});
});

test.describe('choosing lists for a card', () => {
	test.beforeEach(async ({ page }) => {
		await setCustomLists(page, true);
	});

	test('the form offers the default list, which is chosen, and the category lists', async ({ page }) => {
		await expect(goalListBoxes(page)).toHaveCount(CATEGORY_LISTS.length + 1);
		await expect(goalListBox(page, 'Default goals')).toBeChecked();

		for (const { name } of CATEGORY_LISTS) {
			await expect(goalListBox(page, name)).not.toBeChecked();
		}
	});

	test('a card made from a category list has only its goals, with its own centre goal', async ({ page }) => {
		const [{ centreGoals, goals, name }] = CATEGORY_LISTS;

		await chooseOnly(page, name);
		await makeCard(page);

		const { centre, others } = await readGoals(page);

		expect(centre).toBe(centreGoals[0]);
		expect(others.filter((goal) => !goals.some(({ text }) => text === goal))).toEqual([]);
	});

	test('a card can mix a custom list with the default list', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);
		await goalListBox(page, 'My ideas').check();
		await makeCard(page);

		const { others } = await readGoals(page);

		expect(others.some((goal) => OWN_GOALS.includes(goal))).toBe(true);
		expect(others.some((goal) => DEFAULT_TEXTS.includes(goal))).toBe(true);
		expect(others.filter((goal) => ![...OWN_GOALS, ...DEFAULT_TEXTS].includes(goal))).toEqual([]);
	});

	test('a card is not made with no list chosen, and the message goes once one is', async ({ page }) => {
		await goalListBox(page, 'Default goals').uncheck();
		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByText('Choose at least one goal list.')).toBeVisible();
		await expect(goalListGroup(page)).toBeFocused();
		await expect(cardSquares(page)).toHaveCount(0);

		await goalListBox(page, 'Default goals').check();

		await expect(page.getByText('Choose at least one goal list.')).toBeHidden();
	});

	test('the form says why a list cannot fill the card, and how many more goals it needs', async ({ page }) => {
		await makeList(page, 'Short list', OWN_GOALS.slice(0, 3));
		await chooseOnly(page, 'Short list');
		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(goalListGroup(page)).toHaveAccessibleDescription(/can fill only 15 of the card's 25 squares.*2 more goals/);
		await expect(cardSquares(page)).toHaveCount(0);
	});

	test('changing the grid size clears the message about a list that cannot fill the card', async ({ page }) => {
		await makeList(page, 'Five goals', OWN_GOALS.slice(0, 5));
		await chooseOnly(page, 'Five goals');
		await makerField(page, 'Grid size').selectOption('9');
		await press(page.getByRole('button', { name: 'Make card' }));
		await expect(page.getByText(/can fill only 75 of the card's 81 squares/)).toBeVisible();

		await makerField(page, 'Grid size').selectOption('7');
		await expect(page.getByText(/can fill only/)).toBeHidden();
		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(cardSquares(page)).toHaveCount(49);
	});

	test('the lists cannot be changed for a preset card, which keeps its own goals', async ({ page }) => {
		await goalListBox(page, 'Default goals').uncheck();
		await makerField(page, 'Grid size').selectOption({ label: PRESET_CARDS[0].title });
		await expect(goalListBox(page, 'Default goals')).toBeDisabled();
		await expect(page.getByRole('button', { name: 'New goal list' })).toBeHidden();
		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(cardSquares(page)).toHaveText([...PRESET_CARDS[0].goals]);
	});

	for (const { name } of CATEGORY_LISTS) {
		test(`every goal of a ${name} card fits its square on this screen and on the narrowest phone`, async ({ page }) => {
			await chooseOnly(page, name);
			await makeCard(page);
			await expectGoalsFit(page, SMALLEST_FONT_PX);

			await page.setViewportSize(NARROWEST_PHONE);

			await expectGoalsFit(page, SMALLEST_FONT_PX);
		});
	}
});

test.describe('the tooltip on a goal list', () => {
	test('each built-in list\'s name shows its goals, without their ranges', async ({ page }) => {
		for (const { goals, name } of [{ goals: DEFAULT_GOALS, name: 'Default goals' }, ...CATEGORY_LISTS]) {
			await expect(goalListName(page, name)).toHaveAttribute('title', goals.map(({ text }) => text).join(', '));
		}
	});

	test('a custom list\'s name shows its goals, and its new ones once it is changed', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await expect(goalListName(page, 'My ideas')).toHaveAttribute('title', OWN_GOALS.join(', '));

		await changeGoals(page, 'My ideas', ['One', 'Two']);

		await expect(goalListName(page, 'My ideas')).toHaveAttribute('title', 'One, Two');
	});
});

test.describe('the button that shows a goal list\'s goals', () => {
	test('each built-in list has one, which shows its goals without ticking it', async ({ page }) => {
		for (const { goals, name } of [{ goals: DEFAULT_GOALS, name: 'Default goals' }, ...CATEGORY_LISTS]) {
			const isTicked = await goalListBox(page, name).isChecked();

			await press(goalsButton(page, name));
			await expect(goalsDialog(page, name).getByRole('listitem')).toHaveText(goals.map(({ text }) => text));
			await press(goalsDialog(page, name).getByRole('button', { name: 'Close' }));

			await expect(goalsDialog(page, name)).toBeHidden();
			await expect(goalListBox(page, name)).toBeChecked({ checked: isTicked });
		}
	});

	test('a custom list has one, which shows its new goals once it is changed', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await changeGoals(page, 'My ideas', ['One', 'Two']);
		await press(goalsButton(page, 'My ideas'));

		await expect(goalsDialog(page, 'My ideas').getByRole('listitem')).toHaveText(['One', 'Two']);
	});

	test('pressing outside the goals closes them, and focus goes back to the button', async ({ page }) => {
		await press(goalsButton(page, 'Scale Models'));
		await goalsDialog(page, 'Scale Models').getByRole('listitem').first().click();
		await expect(goalsDialog(page, 'Scale Models')).toBeVisible();

		await page.mouse.click(2, 2);

		await expect(goalsDialog(page, 'Scale Models')).toBeHidden();
		await expect(goalsButton(page, 'Scale Models')).toBeFocused();
	});

	test('pressing the space at the edge of the goals does not close them', async ({ page }) => {
		await press(goalsButton(page, 'Scale Models'));
		await goalsDialog(page, 'Scale Models').click({ position: { x: 6, y: 6 } });

		await expect(goalsDialog(page, 'Scale Models')).toBeVisible();
	});

	test('it can be used with the keyboard', async ({ page }) => {
		await goalsButton(page, 'Scale Models').focus();
		await page.keyboard.press('Enter');
		await expect(goalsDialog(page, 'Scale Models')).toBeVisible();

		await page.keyboard.press('Escape');

		await expect(goalsDialog(page, 'Scale Models')).toBeHidden();
	});
});

test.describe('the centre square of a card made from goal lists', () => {
	const [terrain] = CATEGORY_LISTS;
	const scaleModels = CATEGORY_LISTS.find(({ name }) => name === 'Scale Models');

	test('each ticked list adds its goal to the default list\'s choices', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await goalListBox(page, 'My ideas').check();
		await goalListBox(page, terrain.name).check();

		await expect(centreField(page).locator('option')).toHaveText([...DEFAULT_CENTRE_GOALS, ...terrain.centreGoals, OWN_GOALS[0]]);
		await expect(centreField(page)).toHaveValue('Any Model');
	});

	test('without the default list, only the ticked lists\' goals can be chosen, starting on the first', async ({ page }) => {
		await goalListBox(page, 'Scale Models').check();
		await chooseOnly(page, terrain.name);

		await expect(centreField(page).locator('option')).toHaveText([...terrain.centreGoals, ...scaleModels.centreGoals]);
		await expect(centreField(page)).toHaveValue(terrain.centreGoals[0]);
		await expect(centreField(page)).toBeEnabled();
		await expect(centreField(page)).toHaveAccessibleDescription(/Each goal list you ticked offers one goal/);
	});

	test('the goal chosen from a ticked list goes in the centre of the card', async ({ page }) => {
		await goalListBox(page, 'Scale Models').check();
		await chooseOnly(page, terrain.name);
		await centreField(page).selectOption(scaleModels.centreGoals[0]);
		await makeCard(page);

		expect((await readGoals(page)).centre).toBe(scaleModels.centreGoals[0]);
	});

	test('ticking another list keeps the goal already chosen', async ({ page }) => {
		await centreField(page).selectOption('Lord of War or Behemoth');
		await goalListBox(page, 'Scale Models').check();

		await expect(centreField(page)).toHaveValue('Lord of War or Behemoth');
	});

	test('a chosen goal goes when its list is unticked, and comes back with it', async ({ page }) => {
		await centreField(page).selectOption('Lord of War or Behemoth');
		await chooseOnly(page, 'Scale Models');
		await expect(centreField(page)).toHaveValue(scaleModels.centreGoals[0]);

		await goalListBox(page, 'Default goals').check();

		await expect(centreField(page)).toHaveValue('Lord of War or Behemoth');
	});

	test('the choices follow a change to a custom list, and the list being hidden', async ({ page }) => {
		await setCustomLists(page, true);
		await makeList(page, 'My ideas', OWN_GOALS);
		await goalListBox(page, 'Scale Models').check();
		await chooseOnly(page, 'My ideas');
		await changeGoals(page, 'My ideas', ['One', 'Two']);
		await expect(centreField(page).locator('option')).toHaveText([...scaleModels.centreGoals, 'One']);

		await setCustomLists(page, false);

		await expect(centreField(page).locator('option')).toHaveText([...scaleModels.centreGoals]);
	});

	test('the choices and the goal chosen come back after a preset card was chosen', async ({ page }) => {
		await goalListBox(page, 'Scale Models').check();
		await centreField(page).selectOption(scaleModels.centreGoals[0]);
		await makerField(page, 'Grid size').selectOption({ label: PRESET_CARDS[0].title });
		await expect(centreField(page)).toHaveValue(PRESET_CARDS[0].goals[12]);

		await makerField(page, 'Grid size').selectOption('5');

		await expect(centreField(page).locator('option')).toHaveText([...DEFAULT_CENTRE_GOALS, ...scaleModels.centreGoals]);
		await expect(centreField(page)).toHaveValue(scaleModels.centreGoals[0]);
	});

	test('hiding a custom list while a preset card is chosen leaves the preset\'s centre square', async ({ page }) => {
		await setCustomLists(page, true);
		await makerField(page, 'Grid size').selectOption({ label: PRESET_CARDS[0].title });
		await setCustomLists(page, false);

		await expect(centreField(page)).toHaveValue(PRESET_CARDS[0].goals[12]);
		await expect(centreField(page)).toBeDisabled();
	});
});

test.describe('the user\'s own lists', () => {
	test.beforeEach(async ({ page }) => {
		await setCustomLists(page, true);
	});

	test('a new list is listed and offered for a card, and is still there after a reload', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);

		await expect(listItem(page, 'My ideas')).toContainText('6 goals');
		await expect(goalListBox(page, 'My ideas')).not.toBeChecked();

		await page.reload();

		await expect(listItem(page, 'My ideas')).toBeVisible();
		await expect(goalListBox(page, 'My ideas')).toBeVisible();
	});

	test('focus goes back to the New goal list button once a list is made', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);

		await expect(page.getByRole('button', { name: 'New goal list' })).toBeFocused();
	});

	test('a list with too few goals for a card by itself says so', async ({ page }) => {
		await makeList(page, 'Short list', OWN_GOALS.slice(0, 1));

		await expect(listItem(page, 'Short list')).toContainText('1 goal, too few to fill a card by itself');
	});

	test('a list with no name or goals is not saved, and says what is missing', async ({ page }) => {
		await press(page.getByRole('button', { name: 'New goal list' }));
		await press(listDialog(page).getByRole('button', { name: 'Save list' }));

		await expect(listDialog(page).getByText('Enter a name for your list.')).toBeVisible();
		await expect(listDialog(page).getByText('Enter at least one goal.')).toBeVisible();
		await expect(listDialog(page).getByLabel('List name')).toBeFocused();
	});

	test('a list cannot have the name of another list, even a built-in one', async ({ page }) => {
		await fillNewList(page, 'scale models', OWN_GOALS);
		await press(listDialog(page).getByRole('button', { name: 'Save list' }));

		await expect(listDialog(page).getByText('You already have a list with this name.')).toBeVisible();
	});

	test('a goal that is too long is named in the message', async ({ page }) => {
		await fillNewList(page, 'My ideas', ['Paint a dragon', `Build ${'x'.repeat(40)}`]);
		await press(listDialog(page).getByRole('button', { name: 'Save list' }));

		await expect(listDialog(page).getByText(/“Build x+” is too long/)).toBeVisible();
		await expect(listDialog(page).getByLabel('Goals')).toBeFocused();
	});

	test('changing a list keeps it chosen for the card, and its new goals are used', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);
		await chooseOnly(page, 'My ideas');
		await press(listItem(page, 'My ideas').getByRole('button', { name: 'Change My ideas' }));
		await expect(listDialog(page).getByLabel('Goals')).toHaveValue(OWN_GOALS.join('\n'));

		await listDialog(page).getByLabel('List name').fill('New ideas');
		await listDialog(page).getByLabel('Goals').fill('One\nTwo\nThree\nFour\nFive');
		await press(listDialog(page).getByRole('button', { name: 'Save list' }));

		await expect(goalListBox(page, 'My ideas')).toHaveCount(0);
		await expect(goalListBox(page, 'New ideas')).toBeChecked();
		await expect(page.getByRole('button', { name: 'Change New ideas' })).toBeFocused();
		await makeCard(page);
		expect((await readGoals(page)).others.filter((goal) => !['One', 'Two', 'Three', 'Four', 'Five'].includes(goal))).toEqual([]);
	});

	test('cancelling leaves the list as it was, and the next new list starts empty', async ({ page }) => {
		await fillNewList(page, 'My ideas', OWN_GOALS);
		await press(listDialog(page).getByRole('button', { name: 'Cancel' }));

		await expect(listItem(page, 'My ideas')).toHaveCount(0);
		await press(page.getByRole('button', { name: 'New goal list' }));
		await expect(listDialog(page).getByLabel('List name')).toHaveValue('');
		await expect(listDialog(page).getByLabel('Goals')).toHaveValue('');
	});

	test('deleting a list asks first, and keeping it changes nothing', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);
		await press(page.getByRole('button', { name: 'Delete My ideas' }));
		await press(page.getByRole('dialog', { name: 'Delete this goal list?' }).getByRole('button', { name: 'Keep list' }));

		await expect(listItem(page, 'My ideas')).toBeVisible();
	});

	test('a deleted list is no longer offered, and a card made from it keeps its goals', async ({ page }) => {
		await makeList(page, 'My ideas', OWN_GOALS);
		await chooseOnly(page, 'My ideas');
		await makeCard(page);
		const goals = await cardSquares(page).allTextContents();

		await openSection(page, 'Make a card');
		await press(page.getByRole('button', { name: 'Delete My ideas' }));
		await press(page.getByRole('dialog', { name: 'Delete this goal list?' }).getByRole('button', { name: 'Delete list' }));

		await expect(listItem(page, 'My ideas')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'New goal list' })).toBeFocused();
		await expect(goalListBox(page, 'My ideas')).toHaveCount(0);
		await page.reload();
		// Waits for the saved card to open, which allTextContents does not.
		await expect(cardSquares(page)).toHaveText(goals);
	});

	test('a list that cannot be saved says so and keeps what was typed', async ({ page }) => {
		await fillNewList(page, 'My ideas', OWN_GOALS);
		await page.evaluate(() => {
			Object.getPrototypeOf(window.localStorage).setItem = () => {
				throw new DOMException('Blocked', 'SecurityError');
			};
		});
		await press(listDialog(page).getByRole('button', { name: 'Save list' }));

		await expect(listDialog(page).getByRole('alert')).toContainText('could not be saved');
		await expect(listDialog(page).getByLabel('List name')).toHaveValue('My ideas');
	});

	test('a goal that looks like HTML is shown as text', async ({ page }) => {
		await makeList(page, '<b>Bold</b>', ['<i>1</i>', 'B', 'C', 'D', 'E']);

		await expect(listItem(page, '<b>Bold</b>')).toContainText('<b>Bold</b>');
		await expect(goalListBox(page, '<b>Bold</b>')).toBeVisible();
	});
});

/**
 * Finds the form's Centre square list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The list.
 */
function centreField(page) {
	return makerField(page, 'Centre square');
}

/**
 * Replaces the goals of one of the user's own lists.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @param {string[]} goals - Its new goals.
 */
async function changeGoals(page, name, goals) {
	await press(page.getByRole('button', { name: `Change ${name}` }));
	await listDialog(page).getByLabel('Goals').fill(goals.join('\n'));
	await press(listDialog(page).getByRole('button', { name: 'Save list' }));
	await expect(listDialog(page)).toBeHidden();
}

/**
 * Chooses a goal list for the card, and not the default one.
 * @param {import('@playwright/test').Page} page - The app page, with the form open.
 * @param {string} name - The list's name.
 */
async function chooseOnly(page, name) {
	await goalListBox(page, name).check();
	await goalListBox(page, 'Default goals').uncheck();
}

/**
 * Finds the Use custom lists tick-box in the Settings dialog.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The tick-box.
 */
function customListsSetting(page) {
	return page.getByRole('dialog', { name: 'Settings' }).getByRole('checkbox', { name: 'Use custom lists' });
}

/**
 * Opens the dialog for a new list and fills it in, without saving it.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @param {string[]} goals - Its goals.
 */
async function fillNewList(page, name, goals) {
	await press(page.getByRole('button', { name: 'New goal list' }));
	await listDialog(page).getByLabel('List name').fill(name);
	await listDialog(page).getByLabel('Goals').fill(goals.join('\n'));
}

/**
 * Finds the list of goals in the open square's Change goal step.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The list.
 */
function goalChoice(page) {
	return squareDialog(page).getByRole('combobox', { name: 'Goal' });
}

/**
 * Finds the tick-box for one goal list in the Make a card form.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The tick-box.
 */
function goalListBox(page, name) {
	return goalListGroup(page).getByRole('checkbox', { exact: true, name });
}

/**
 * Finds every goal list tick-box in the Make a card form.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The tick-boxes.
 */
function goalListBoxes(page) {
	return goalListGroup(page).getByRole('checkbox');
}

/**
 * Finds the group that holds the goal list tick-boxes.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The group.
 */
function goalListGroup(page) {
	return page.getByRole('group', { name: 'Goal lists' });
}

/**
 * Finds the name of a goal list in the Make a card form, which shows a tooltip.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The name, without its tick-box or the space around it.
 */
function goalListName(page, name) {
	return goalListGroup(page).getByText(name, { exact: true });
}

/**
 * Finds the button that shows the goals in a list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The button.
 */
function goalsButton(page, name) {
	return page.getByRole('button', { exact: true, name: `Show the goals in ${name}` });
}

/**
 * Finds the dialog that shows the goals in a list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function goalsDialog(page, name) {
	return page.getByRole('dialog', { exact: true, name });
}

/**
 * Finds the dialog that makes or changes a list.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {import('@playwright/test').Locator} The dialog.
 */
function listDialog(page) {
	return page.locator('.goal-list-dialog');
}

/**
 * Finds one of the user's own lists in the Make a card form.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @returns {import('@playwright/test').Locator} The list item.
 */
function listItem(page, name) {
	return page.locator('.goal-list-items').getByRole('listitem').filter({ hasText: name });
}

/**
 * Presses Make card and waits for the 5x5 card to show.
 * @param {import('@playwright/test').Page} page - The app page, with the form open.
 */
async function makeCard(page) {
	await press(page.getByRole('button', { name: 'Make card' }));
	await expect(cardSquares(page)).toHaveCount(25);
}

/**
 * Makes a goal list and waits for the dialog to close.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {string} name - The list's name.
 * @param {string[]} goals - Its goals.
 */
async function makeList(page, name, goals) {
	await fillNewList(page, name, goals);
	await press(listDialog(page).getByRole('button', { name: 'Save list' }));
	await expect(listDialog(page)).toBeHidden();
}

/**
 * Opens the Change goal step for a square.
 * @param {import('@playwright/test').Page} page - The app page, with Edit Mode on.
 * @param {number} index - The square's place, counting from 0 in reading order.
 */
async function openGoalStep(page, index) {
	await openSquare(page, index);
	await press(squareDialog(page).getByRole('button', { name: 'Change goal' }));
}

/**
 * Reads the goals of the 5x5 card on show.
 * @param {import('@playwright/test').Page} page - The app page.
 * @returns {Promise<{centre: string, others: string[]}>} The centre square's goal, and the rest.
 */
async function readGoals(page) {
	const goals = (await cardSquares(page).allTextContents()).map((goal) => goal.trim());

	return { centre: goals[12], others: goals.filter((_, index) => index !== 12) };
}

/**
 * Turns the Use custom lists setting on or off, and closes the settings.
 * @param {import('@playwright/test').Page} page - The app page.
 * @param {boolean} isOn - True to turn it on.
 */
async function setCustomLists(page, isOn) {
	await press(page.getByRole('button', { exact: true, name: 'Settings' }));
	await press(customListsSetting(page));
	await expect(customListsSetting(page)).toBeChecked({ checked: isOn });
	await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { exact: true, name: 'Close' }));
}
