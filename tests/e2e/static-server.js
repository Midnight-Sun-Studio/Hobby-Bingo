/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        static-server.js
 * Description: Starts the app's site for local use and Playwright. With --offline-trial it serves a stamped copy that works offline.
 *
 * This file is part of Hobby Bingo.
 */

import { createSiteServer } from './site-server.js';

const DEFAULT_PORT = 4173;
// A different address from the ordinary site, because the browser goes on using the files it kept for an address.
const OFFLINE_TRIAL_PORT = 4174;

const isOfflineTrial = process.argv.includes('--offline-trial');
const port = Number(process.env.PORT) || (isOfflineTrial ? OFFLINE_TRIAL_PORT : DEFAULT_PORT);
// A new number on every start, so that restarting the trial acts as releasing an update.
const version = isOfflineTrial ? `1.0.${Date.now()}` : null;

createSiteServer({ version }).listen(port, () => {
	console.log(`Hobby Bingo is running at http://localhost:${port}/`);
});
