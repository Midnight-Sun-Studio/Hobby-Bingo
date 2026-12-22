/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        playwright.config.js
 * Description: Runs the browser tests in Chromium, Firefox and WebKit at phone and desktop sizes, plus installed Chrome and Edge when asked.
 *
 * This file is part of Hobby Bingo.
 */

import { defineConfig } from '@playwright/test';

// Branded browsers Playwright can drive through Chromium's engine, keyed by Playwright channel name.
const BRANDED_CHANNELS = { chrome: 'chrome', msedge: 'edge' };
const ENGINES = ['chromium', 'firefox', 'webkit'];
const PORT = 4173;
// Phone size matches a typical current phone; desktop matches a small laptop screen.
const SCREENS = {
	desktop: { hasTouch: false, viewport: { height: 800, width: 1280 } },
	phone: { hasTouch: true, viewport: { height: 844, width: 390 } },
};

// Playwright loads its config as a default export, so this file cannot use a named export.
export default defineConfig({
	forbidOnly: Boolean(process.env.CI),
	fullyParallel: true,
	projects: [...engineProjects(), ...brandedProjects(process.env.HOBBY_BINGO_CHANNELS)],
	reporter: process.env.CI ? 'github' : 'list',
	retries: process.env.CI ? 2 : 0,
	testDir: 'tests/e2e',
	use: {
		// The app is served from the site root, as on the custom domain; tests open './'.
		baseURL: `http://localhost:${PORT}/`,
		// The app would otherwise download all its files again in every test. offline.spec.js turns this back on.
		serviceWorkers: 'block',
		trace: 'on-first-retry',
	},
	// Every test gets a fresh browser context, so storage always starts empty.
	webServer: {
		command: 'node tests/e2e/static-server.js',
		env: { PORT: String(PORT) },
		reuseExistingServer: !process.env.CI,
		url: `http://localhost:${PORT}/`,
	},
});

/**
 * Builds a project for each installed branded browser named in a comma-separated list, at each screen size.
 * Chrome and Edge are only added on request because they must be installed on the machine running the tests.
 * @param {string|undefined} channelList - Channel names such as 'chrome,msedge'. Unknown names are ignored.
 * @returns {object[]} Playwright project definitions.
 */
function brandedProjects(channelList) {
	const channels = (channelList || '').split(',').map((channel) => channel.trim()).filter((channel) => channel in BRANDED_CHANNELS);

	return channels.flatMap((channel) => screenProjects(BRANDED_CHANNELS[channel], { browserName: 'chromium', channel }));
}

/**
 * Builds a project for each of Playwright's own browser engines, at each screen size.
 * @returns {object[]} Playwright project definitions.
 */
function engineProjects() {
	return ENGINES.flatMap((browserName) => screenProjects(browserName, { browserName }));
}

/**
 * Builds one project per screen size for a browser.
 * @param {string} label - The browser's name in the project name, such as 'firefox'.
 * @param {object} browserOptions - Playwright 'use' options that pick the browser.
 * @returns {object[]} Playwright project definitions named label-screen.
 */
function screenProjects(label, browserOptions) {
	return Object.entries(SCREENS).map(([screenName, screen]) => ({
		name: `${label}-${screenName}`,
		use: { ...browserOptions, ...screen },
	}));
}
