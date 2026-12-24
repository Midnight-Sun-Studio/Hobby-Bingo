/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        collapsible-sections.spec.js
 * Description: Browser tests for opening and collapsing the page's sections, and remembering how each was left.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { confirmReplace, crossOff, makeFirstCard, makerField, openSection, sectionToggle, turnOnEditMode } from './card-actions.js';
import { cardSquares } from './card-squares.js';
import { press } from './press.js';

const MAKER = 'Make a card';
// Each section with something in it that shows only while the section is open.
const SECTIONS = [
	{ content: 'Make card', name: 'Make a card' },
	{ content: 'Edit title, year or name', name: 'Edit your card' },
	{ content: 'Download blank card', name: 'Download your card' },
	{ content: 'Import card', name: 'Back up or share your card' },
];

test.beforeEach(async ({ page }) => {
	await page.goto('./');
});

test.describe('opening and collapsing', () => {
	for (const { content, name } of SECTIONS) {
		test(`${name} opens and collapses from its heading, and stays as it was left after a reload`, async ({ page }) => {
			const button = page.getByRole('button', { name: content });
			await makeFirstCard(page);
			await turnOnEditMode(page);
			await openSection(page, name);
			await expect(button).toBeVisible();

			await press(sectionToggle(page, name));

			await expect(button).toBeHidden();
			await expect(sectionToggle(page, name)).toHaveAttribute('aria-expanded', 'false');
			await page.reload();
			await expect(cardSquares(page)).toHaveCount(25);
			await expect(button).toBeHidden();

			await press(sectionToggle(page, name));

			await expect(button).toBeVisible();
			await page.reload();
			await expect(cardSquares(page)).toHaveCount(25);
			await expect(button).toBeVisible();
		});
	}

	test('a section opens and collapses with the keyboard, and keeps focus', async ({ page }) => {
		const toggle = sectionToggle(page, 'Back up or share your card');
		await toggle.focus();

		await page.keyboard.press('Enter');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await page.keyboard.press('Space');

		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(toggle).toBeFocused();
	});

	test('the sections still open and collapse when the browser blocks storage', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(window, 'localStorage', {
				get: () => {
					throw new DOMException('Blocked', 'SecurityError');
				},
			});
		});
		await page.reload();

		await press(sectionToggle(page, 'Back up or share your card'));

		await expect(page.getByRole('button', { name: 'Import card' })).toBeHidden();
	});

	test('the sections and the Edit Mode toggle fit the narrowest phone', async ({ page }) => {
		await page.setViewportSize({ height: 568, width: 320 });
		await makeFirstCard(page);
		await turnOnEditMode(page);
		await openSection(page, MAKER);

		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

		expect(overflow).toBeLessThanOrEqual(0);
	});
});

test.describe('the first time', () => {
	test('Make a card and the backup section are open when there is no card', async ({ page }) => {
		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'true');
		await expect(sectionToggle(page, 'Back up or share your card')).toHaveAttribute('aria-expanded', 'true');
	});

	test('someone with a card from before the update finds only Make a card collapsed', async ({ page }) => {
		await makeFirstCard(page);
		await page.evaluate(() => localStorage.clear());

		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);

		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'false');
		await expect(sectionToggle(page, 'Download your card')).toHaveAttribute('aria-expanded', 'true');
		await expect(sectionToggle(page, 'Back up or share your card')).toHaveAttribute('aria-expanded', 'true');
	});

	test('someone with a card from before the update finds Make a card collapsed from the start of their next visit', async ({ page }) => {
		await makeFirstCard(page);
		await page.evaluate(() => localStorage.clear());
		await page.reload();
		await expect(cardSquares(page)).toHaveCount(25);
		// The saved card never finishes opening, so the page stays as it is before the app knows there is a card.
		await page.addInitScript(() => {
			IDBFactory.prototype.open = () => ({});
		});

		await page.reload();

		await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'false');
	});
});

test.describe('Make a card', () => {
	test('it opens with the app when there is no card, even if it was left collapsed', async ({ page }) => {
		await press(sectionToggle(page, MAKER));
		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'false');

		await page.reload();

		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'true');
	});

	test('it collapses once a card is made, with focus on the card\'s title on screen', async ({ page }) => {
		await makeFirstCard(page);

		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('.bingo-card-title')).toBeFocused();
		await expect(page.locator('.bingo-card-title')).toBeInViewport();
	});

	test('it collapses once a card is replaced', async ({ page }) => {
		await makeFirstCard(page);
		await openSection(page, MAKER);

		await press(page.getByRole('button', { name: 'Make card' }));
		await confirmReplace(page);

		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'false');
	});

	test('it stays open when a field needs fixing', async ({ page }) => {
		await makerField(page, 'Title').fill('');

		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByText('Enter a title for your card.')).toBeVisible();
	});

	test('it stays open when the card cannot be saved', async ({ page }) => {
		await page.evaluate(() => {
			IDBObjectStore.prototype.put = () => {
				throw new DOMException('No room', 'QuotaExceededError');
			};
		});

		await press(page.getByRole('button', { name: 'Make card' }));

		await expect(page.getByRole('alert')).toContainText('no room left');
	});

	test('it stays open when the user keeps their card', async ({ page }) => {
		await makeFirstCard(page);
		await openSection(page, MAKER);

		await press(page.getByRole('button', { name: 'Make card' }));
		await press(page.getByRole('dialog').getByRole('button', { name: 'Keep card' }));

		await expect(page.getByRole('button', { name: 'Make card' })).toBeVisible();
	});

	test('changing the card leaves it open', async ({ page }) => {
		await makeFirstCard(page);
		await openSection(page, MAKER);

		await crossOff(page, 3);

		await expect(sectionToggle(page, MAKER)).toHaveAttribute('aria-expanded', 'true');
	});

	test('the message that the saved card could not be opened shows even once it is collapsed', async ({ page }) => {
		await page.addInitScript(() => {
			IDBFactory.prototype.open = () => {
				throw new DOMException('Blocked', 'SecurityError');
			};
		});
		await page.reload();
		await expect(page.getByRole('alert')).toContainText('could not be opened');

		await press(sectionToggle(page, MAKER));

		await expect(page.getByRole('button', { name: 'Make card' })).toBeHidden();
		await expect(page.getByRole('alert')).toContainText('could not be opened');
	});
});
