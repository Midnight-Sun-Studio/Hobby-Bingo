/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        formatting.test.js
 * Description: Checks that ESLint reports code that breaks the standard's formatting rules.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { rulesBroken } from './lint-sample.js';

const RULES = '@stylistic/';
const TIDY_CODE = `const NAME = 'Hobby Bingo';

function show(isOpen) {
	if (isOpen) {
		return \`Open \${NAME}\`;
	}
	else if (NAME) {
		return 'It\\'s shut';
	}

	try {
		return NAME.trim();
	}
	catch {
		return null;
	}
	finally {
		show(true);
	}
}
`;
// Each sample breaks one rule.
const UNTIDY_SAMPLES = [
	{ code: 'function show() {\n    return 1;\n}\n', name: 'indentation with spaces', rule: 'indent' },
	{ code: 'function show() {\n\t\treturn 1;\n}\n', name: 'indentation that is too deep', rule: 'indent' },
	{ code: 'const NAME = 1\n', name: 'a missing semicolon', rule: 'semi' },
	{ code: 'const NAME = "Hobby Bingo";\n', name: 'a double-quoted string', rule: 'quotes' },
	{ code: 'function show()\n{\n\treturn 1;\n}\n', name: 'an opening brace on its own line', rule: 'brace-style' },
	{ code: 'if (a) {\n\tb();\n} else {\n\tc();\n}\n', name: 'else on the same line as the closing brace', rule: 'brace-style' },
	{ code: 'try {\n\tb();\n} catch {\n\tc();\n}\n', name: 'catch on the same line as the closing brace', rule: 'brace-style' },
	{ code: 'try {\n\tb();\n} finally {\n\tc();\n}\n', name: 'finally on the same line as the closing brace', rule: 'brace-style' },
];

describe('formatting', () => {
	test('ESLint accepts code that follows the formatting rules', async () => {
		assert.deepEqual(await rulesBroken(TIDY_CODE, RULES), []);
	});

	test('ESLint accepts Windows line endings, which Git gives files on Windows', async () => {
		assert.deepEqual(await rulesBroken(TIDY_CODE.replaceAll('\n', '\r\n'), RULES), []);
	});

	for (const { code, name, rule } of UNTIDY_SAMPLES) {
		test(`ESLint reports ${name}`, async () => {
			assert.deepEqual(await rulesBroken(code, RULES), [`${RULES}${rule}`]);
		});
	}
});
