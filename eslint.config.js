/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        eslint.config.js
 * Description: Tells ESLint which rules of the coding standard to check, and which built-in names each part of the code may use.
 *
 * This file is part of Hobby Bingo.
 */

import stylistic from '@stylistic/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import jsdoc from 'eslint-plugin-jsdoc';

import { fileHeaderRule } from './scripts/eslint-rules/file-header.js';
import { fileOrderRule } from './scripts/eslint-rules/file-order.js';

// BROWSER_NAMES, NODE_NAMES and PAGE_TEST_NAMES are the built-in names each kind of code uses. ESLint reports any other name as undefined, which catches typos.
// Add a name when the code first needs it, once it is checked against the supported browsers.
const BROWSER_NAMES = [
	'atob', 'Blob', 'btoa', 'cancelAnimationFrame', 'clearTimeout', 'crypto', 'document', 'DOMException', 'File', 'getComputedStyle', 'Image',
	'matchMedia', 'Request', 'requestAnimationFrame', 'setTimeout', 'URL',
];

// The "Formatting" section of docs/standards/javascript.md.
const FORMATTING_RULES = {
	'@stylistic/brace-style': ['error', 'stroustrup'],
	'@stylistic/indent': ['error', 'tab', { SwitchCase: 1 }],
	'@stylistic/quotes': ['error', 'single'],
	'@stylistic/semi': 'error',
};

// The "Comments" section of docs/standards/javascript.md. Only exported code must have JSDoc, but any JSDoc must be complete.
const JSDOC_RULES = {
	'jsdoc/check-param-names': 'error',
	'jsdoc/require-description': ['error', { contexts: ['any'] }],
	'jsdoc/require-jsdoc': ['error', {
		contexts: ['FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration'].map((type) => `ExportNamedDeclaration > ${type}`),
		require: { FunctionDeclaration: false },
	}],
	'jsdoc/require-param': ['error', { checkConstructors: true }],
	'jsdoc/require-param-description': 'error',
	'jsdoc/require-returns': 'error',
	'jsdoc/require-returns-description': 'error',
	'jsdoc/require-throws': 'error',
};

// The "File Header" and "File Structure" sections of docs/standards/javascript.md, checked by the project's own rules.
const LAYOUT_RULES = {
	'hobby-bingo/file-header': 'error',
	'hobby-bingo/file-order': 'error',
};

// Code that is almost certainly a mistake. ESLint publishes this as a ready-made list, but in a separate package.
const MISTAKE_RULES = [
	'constructor-super', 'for-direction', 'getter-return', 'no-async-promise-executor', 'no-case-declarations', 'no-class-assign',
	'no-compare-neg-zero', 'no-cond-assign', 'no-const-assign', 'no-constant-binary-expression', 'no-constant-condition',
	'no-control-regex', 'no-debugger', 'no-delete-var', 'no-dupe-args', 'no-dupe-class-members', 'no-dupe-else-if', 'no-dupe-keys',
	'no-duplicate-case', 'no-empty', 'no-empty-character-class', 'no-empty-pattern', 'no-empty-static-block', 'no-ex-assign',
	'no-extra-boolean-cast', 'no-fallthrough', 'no-func-assign', 'no-global-assign', 'no-import-assign', 'no-invalid-regexp',
	'no-irregular-whitespace', 'no-loss-of-precision', 'no-misleading-character-class', 'no-new-native-nonconstructor',
	'no-nonoctal-decimal-escape', 'no-obj-calls', 'no-octal', 'no-prototype-builtins', 'no-redeclare', 'no-regex-spaces',
	'no-self-assign', 'no-setter-return', 'no-shadow-restricted-names', 'no-sparse-arrays', 'no-this-before-super',
	'no-unassigned-vars', 'no-undef', 'no-unexpected-multiline', 'no-unreachable', 'no-unsafe-finally', 'no-unsafe-negation',
	'no-unsafe-optional-chaining', 'no-unused-labels', 'no-unused-private-class-members', 'no-unused-vars', 'no-useless-assignment',
	'no-useless-backreference', 'no-useless-catch', 'no-useless-escape', 'no-with', 'preserve-caught-error', 'require-yield',
	'use-isnan', 'valid-typeof',
];

const NODE_NAMES = ['Blob', 'Buffer', 'console', 'DOMException', 'File', 'process', 'setTimeout', 'structuredClone', 'URL'];
// Playwright tests hold functions that run in the page, so they use both kinds of name.
const PAGE_TEST_NAMES = [
	...BROWSER_NAMES, ...NODE_NAMES, 'caches', 'Event', 'HTMLCanvasElement', 'IDBFactory', 'IDBObjectStore', 'indexedDB',
	'localStorage', 'Navigator', 'navigator', 'sessionStorage', 'StorageManager', 'TextDecoder', 'window',
];

// Rules from docs/standards/javascript.md, web.md and general.md. Everything not listed here still needs a reviewer.
const STANDARD_RULES = {
	'camelcase': 'error',
	'default-case-last': 'error',
	'eqeqeq': 'error',
	'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
	'max-depth': ['error', 4],
	'new-cap': 'error',
	'no-alert': 'error',
	'no-else-return': 'error',
	'no-eval': 'error',
	'no-implied-eval': 'error',
	'no-new-func': 'error',
	'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true, named: true, defaultFrom: true, namedFrom: true, namespaceFrom: true } }],
	'no-restricted-properties': ['error', { object: 'document', property: 'write' }, { object: 'document', property: 'writeln' }],
	'no-unneeded-ternary': 'error',
	'no-unused-expressions': 'error',
	'no-use-before-define': ['error', { functions: false }],
	'no-useless-return': 'error',
	'no-var': 'error',
	'object-shorthand': 'error',
	'one-var': ['error', 'never'],
	'prefer-const': 'error',
	'prefer-template': 'error',
	'radix': 'error',
	// The standard gives this as guidance, so it warns without failing the check.
	'max-params': ['warn', 4],
};

export default defineConfig([
	globalIgnores(['src/photo/libheif/']),
	{
		files: ['**/*.js'],
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		// ES2022 because the classes use private #fields, which every supported browser has.
		languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
		plugins: {
			'@stylistic': stylistic,
			'hobby-bingo': { rules: { 'file-header': fileHeaderRule, 'file-order': fileOrderRule } },
			jsdoc,
		},
		// The JSDoc uses import('./file.js') to name a type from another file, which is TypeScript's way of writing one.
		settings: { jsdoc: { mode: 'typescript' } },
		rules: {
			...FORMATTING_RULES,
			...JSDOC_RULES,
			...LAYOUT_RULES,
			...Object.fromEntries(MISTAKE_RULES.map((rule) => [rule, 'error'])),
			...STANDARD_RULES,
			// Destructuring is how the code copies an object without one of its fields.
			'no-unused-vars': ['error', { ignoreRestSiblings: true }],
		},
	},
	{
		files: ['src/**/*.js'],
		languageOptions: { globals: allowNames(BROWSER_NAMES) },
		rules: {
			'no-restricted-syntax': ['error', { selector: 'CallExpression[callee.property.name="then"]', message: 'Use async and await instead of .then().' }],
		},
	},
	{
		// The service worker is the one script that may use the network.
		files: ['src/service-worker.js'],
		languageOptions: { globals: allowNames(['fetch']) },
	},
	{
		files: ['src/**/*.js', 'scripts/**/*.js'],
		rules: {
			// Guidance, so a warning. Tests are left out because a describe block holds many short tests.
			'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
		},
	},
	{
		files: ['*.js', 'scripts/**/*.js', 'tests/**/*.js'],
		languageOptions: { globals: allowNames(NODE_NAMES) },
	},
	{
		files: ['tests/e2e/**/*.js'],
		languageOptions: { globals: allowNames(PAGE_TEST_NAMES) },
		// Playwright only accepts a destructured object as a fixture's first parameter, even when it needs nothing from it.
		rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
	},
	{
		files: ['*.config.js'],
		// Playwright and ESLint each load their settings as a default export.
		rules: { 'no-restricted-exports': 'off' },
	},
]);

/**
 * Lists built-in names in the form ESLint expects.
 * @param {string[]} names - The names the code may use.
 * @returns {Object<string, string>} Each name marked as readable but not replaceable.
 */
function allowNames(names) {
	return Object.fromEntries(names.map((name) => [name, 'readonly']));
}
