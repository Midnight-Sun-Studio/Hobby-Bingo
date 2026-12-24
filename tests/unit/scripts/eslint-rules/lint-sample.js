/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        lint-sample.js
 * Description: Shared unit test helpers that check a short code sample with the project's own ESLint settings.
 *
 * This file is part of Hobby Bingo.
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';

const REPO_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
// One checker for every sample, because reading the settings takes far longer than checking a sample.
const ESLINT = new ESLint({ cwd: REPO_DIR });

/**
 * Checks a code sample as if it were a file in the project.
 * @param {string} code - The sample.
 * @param {object} [options] - How to check it.
 * @param {string} [options.filePath] - The file it stands for, from the repository's top folder. The file does not have to exist.
 * @param {string} options.rules - How the names of the rules to report start, such as 'jsdoc/'. Other rules are left out, because
 *     a short sample breaks many that are not being tested.
 * @returns {Promise<{line: number, message: string, rule: string}[]>} The problems found, in the order they appear.
 * @throws {SyntaxError} If the sample is not valid JavaScript, which would otherwise look like a sample with no problems.
 */
export async function lintSample(code, { filePath = 'src/sample.js', rules }) {
	const [{ messages }] = await ESLINT.lintText(code, { filePath: join(REPO_DIR, filePath) });
	const fatal = messages.find((message) => message.fatal);

	if (fatal) {
		throw new SyntaxError(fatal.message);
	}

	return messages
		.filter(({ ruleId }) => ruleId?.startsWith(rules))
		.map(({ line, message, ruleId }) => ({ line, message, rule: ruleId }));
}

/**
 * Checks a code sample and gives only the names of the rules it breaks.
 * @param {string} code - The sample.
 * @param {string} rules - How the names of the rules to report start, such as 'jsdoc/'.
 * @returns {Promise<string[]>} Each rule's name, once for each problem.
 */
export async function rulesBroken(code, rules) {
	return (await lintSample(code, { rules })).map(({ rule }) => rule);
}
