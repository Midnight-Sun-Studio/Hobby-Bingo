/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        layout.spec.js
 * Description: Browser tests that the layout fits phone, tablet and desktop screens without sideways scrolling.
 *
 * This file is part of Hobby Bingo.
 */

import { expect, test } from '@playwright/test';

import { makeFirstCard, turnOnEditMode } from './card-actions.js';

// The narrowest phone still in common use, a portrait tablet, a landscape tablet and a large desktop screen.
const SCREENS = [
	{ height: 568, name: 'small phone', width: 320 },
	{ height: 1024, name: 'portrait tablet', width: 768 },
	{ height: 768, name: 'landscape tablet', width: 1024 },
	{ height: 1080, name: 'large desktop', width: 1920 },
];

test.describe('layout', () => {
	for (const screen of SCREENS) {
		test(`the page fits a ${screen.name} screen without scrolling sideways`, async ({ page }) => {
			await page.setViewportSize({ height: screen.height, width: screen.width });
			await page.goto('./');

			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

			expect(overflow).toBeLessThanOrEqual(0);
		});
	}

	test('the card comes straight after the introduction, then what works on it, from top to bottom', async ({ page }) => {
		await page.goto('./');
		await makeFirstCard(page);
		await turnOnEditMode(page);

		const order = ['.app-intro', '.bingo-card', '.edit-mode', '.card-edit', '.card-maker', '.card-list', '.card-downloads', '.card-backup', '.app-footer'];
		const tops = await Promise.all(order.map(async (selector) => (await page.locator(selector).boundingBox()).y));

		expect(tops).toEqual(tops.toSorted((first, second) => first - second));
	});

	test('the content stays a readable width on a large desktop screen', async ({ page }) => {
		await page.setViewportSize({ height: 1080, width: 1920 });
		await page.goto('./');

		const introWidth = await page.locator('.app-intro').evaluate((element) => element.getBoundingClientRect().width);

		// 60rem at the default 16px font size; wider lines are hard to read.
		expect(introWidth).toBeLessThanOrEqual(960);
	});

	test('the content is centred on a large desktop screen', async ({ page }) => {
		await page.setViewportSize({ height: 1080, width: 1920 });
		await page.goto('./');

		const { left, right } = await page.locator('.app-intro').evaluate((element) => {
			const box = element.getBoundingClientRect();

			return { left: box.left, right: window.innerWidth - box.right };
		});

		expect(Math.abs(left - right)).toBeLessThanOrEqual(2);
	});
});
