/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-order.js
 * Description: An ESLint rule that checks the code in a file is in the standard's order.
 *
 * This file is part of Hobby Bingo.
 */

const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/;
const FUNCTION_TYPES = ['ArrowFunctionExpression', 'FunctionExpression'];
// The sections of a file, in order. The names in a sorted section are in alphabetical order.
const SECTIONS = [
	{ isSorted: false, kind: 'import', plural: 'imports' },
	{ isSorted: true, kind: 'constant', plural: 'constants' },
	{ isSorted: false, kind: 'state', plural: 'module-level state' },
	{ isSorted: true, kind: 'class', plural: 'classes' },
	{ isSorted: true, kind: 'function', plural: 'functions' },
];

/**
 * The ESLint rule. It reports code that is not in the order imports, constants, module-level state, classes and functions,
 * and constants, classes or functions that are not in alphabetical order. Code that uses something which has to be defined
 * first may come after its place. Other statements, such as a call that starts the app or a test, may go anywhere.
 * @type {import('eslint').Rule.RuleModule}
 */
export const fileOrderRule = {
	create(context) {
		return {
			Program(programNode) {
				const items = programNode.body.map(readItem).filter(Boolean);
				const uses = findUses(items, context.sourceCode);

				checkSections(items, uses, context);
				SECTIONS.forEach(({ isSorted }, section) => {
					if (isSorted) {
						checkNames(items.filter((item) => item.section === section && !usesLaterSection(item, items, uses)), uses, context);
					}
				});
			},
		};
	},
	meta: {
		docs: { description: 'Check that the code in a file is in the standard order' },
		messages: {
			name: 'The {{kind}} {{name}} should come before {{other}}, in alphabetical order.',
			section: 'The {{kind}} {{name}} should come before the file\'s {{plural}}.',
		},
		schema: [],
		type: 'layout',
	},
};

/**
 * One import, constant, piece of state, class or function at the top level of a file.
 * @typedef {object} Item
 * @property {boolean} isHoisted - True for a function declaration, which can be used before the line that defines it.
 * @property {string} name - Its name, or the file an import is from.
 * @property {object} node - Its syntax node.
 * @property {number} section - Its section's place in SECTIONS.
 */

/**
 * Reports the first name in a section that is not in alphabetical order. The others often fall into place once it is moved.
 * @param {Item[]} items - The section's items, in the order they are in the file.
 * @param {Map<Item, Set<Item>>} uses - What each item uses, from findUses.
 * @param {import('eslint').Rule.RuleContext} context - The rule's context.
 */
function checkNames(items, uses, context) {
	for (const [index, item] of items.entries()) {
		const later = items.slice(index + 1);
		// An item that uses one still to come has to wait for it, so it is not out of place yet.
		const misplaced = later
			.filter((other) => compareNames(other, item) < 0)
			.filter((other) => ![item, ...later].some((unplaced) => unplaced !== other && uses.get(other).has(unplaced)))
			.sort(compareNames)[0];

		if (misplaced) {
			report(misplaced, { data: { other: item.name }, messageId: 'name' }, context);
			return;
		}
	}
}

/**
 * Reports each item that comes after a section it belongs before.
 * @param {Item[]} items - The file's items, in order.
 * @param {Map<Item, Set<Item>>} uses - What each item uses, from findUses.
 * @param {import('eslint').Rule.RuleContext} context - The rule's context.
 */
function checkSections(items, uses, context) {
	let current = 0;

	for (const item of items) {
		if (item.section >= current) {
			current = item.section;
		}
		else if (!usesLaterSection(item, items, uses)) {
			report(item, { data: { plural: SECTIONS[current].plural }, messageId: 'section' }, context);
		}
	}
}

/**
 * Compares two names for alphabetical order, ignoring capitals.
 * @param {Item} first - One item.
 * @param {Item} second - The other item.
 * @returns {number} Less than 0 when the first comes first, more than 0 when the second does, or 0 when they are the same.
 */
function compareNames(first, second) {
	const [firstName, secondName] = [first.name.toLowerCase(), second.name.toLowerCase()];

	if (firstName === secondName) {
		return 0;
	}

	return firstName < secondName ? -1 : 1;
}

/**
 * Finds what each item uses that has to be defined first, including through the functions it uses.
 * @param {Item[]} items - The file's items.
 * @param {import('eslint').SourceCode} sourceCode - The file's code.
 * @returns {Map<Item, Set<Item>>} The items each one uses, leaving out hoisted functions.
 */
function findUses(items, sourceCode) {
	const itemAt = ({ range: [position] }) => items.find(({ node }) => node.range[0] <= position && position < node.range[1]);
	const direct = new Map(items.map((item) => [item, new Set()]));

	for (const { defs, references } of sourceCode.scopeManager.globalScope.childScopes[0].variables) {
		const used = defs.length > 0 && itemAt(defs[0].name);

		for (const { identifier } of used ? references : []) {
			direct.get(itemAt(identifier))?.add(used);
		}
	}

	return new Map(items.map((item) => {
		const found = new Set([item]);

		// A Set also visits what is added to it while it is being looped over.
		found.forEach((usedItem) => direct.get(usedItem).forEach((next) => found.add(next)));
		found.delete(item);

		return [item, new Set([...found].filter(({ isHoisted }) => !isHoisted))];
	}));
}

/**
 * Finds the first name a declaration gives, which for a destructured one is its first field.
 * @param {object} pattern - The syntax node of the declaration's left-hand side.
 * @returns {string} The name.
 */
function firstName(pattern) {
	if (pattern.type === 'Identifier') {
		return pattern.name;
	}

	const [first] = pattern.properties ?? pattern.elements;

	return firstName(first.value ?? first.argument ?? first.left ?? first);
}

/**
 * Reads one top-level statement.
 * @param {object} node - The statement's syntax node.
 * @returns {Item|null} The item, or null for a statement that may go anywhere.
 */
function readItem(node) {
	const declaration = node.type === 'ExportNamedDeclaration' && node.declaration ? node.declaration : node;
	const toItem = (kind, name) => ({
		isHoisted: declaration.type === 'FunctionDeclaration', name, node, section: SECTIONS.findIndex((section) => section.kind === kind),
	});

	switch (declaration.type) {
		case 'ImportDeclaration':
			return toItem('import', declaration.source.value);
		case 'VariableDeclaration':
			return toItem(variableKind(declaration), firstName(declaration.declarations[0].id));
		case 'ClassDeclaration':
			return toItem('class', declaration.id.name);
		case 'FunctionDeclaration':
			return toItem('function', declaration.id.name);
		default:
			return null;
	}
}

/**
 * Reports an item that is out of place.
 * @param {Item} item - The item to move.
 * @param {{data: object, messageId: string}} problem - The message, and what to fill in apart from the item's kind and name.
 * @param {import('eslint').Rule.RuleContext} context - The rule's context.
 */
function report({ name, node, section }, { data, messageId }, context) {
	context.report({ data: { ...data, kind: SECTIONS[section].kind, name }, loc: node.loc.start, messageId });
}

/**
 * Tells whether an item uses something from a later section that is defined before it, so it cannot go in its own section.
 * @param {Item} item - The item.
 * @param {Item[]} items - The file's items, in order.
 * @param {Map<Item, Set<Item>>} uses - What each item uses, from findUses.
 * @returns {boolean} True when it has to come later.
 */
function usesLaterSection(item, items, uses) {
	return [...uses.get(item)].some((used) => used.section > item.section && items.indexOf(used) < items.indexOf(item));
}

/**
 * Tells what a variable is by how it is declared and named.
 * @param {object} declaration - The syntax node of its declaration.
 * @returns {'constant'|'function'|'state'} constant for a const named in capitals, function for any other const that holds a
 *     function, otherwise state.
 */
function variableKind(declaration) {
	const [{ id, init }] = declaration.declarations;

	if (declaration.kind !== 'const') {
		return 'state';
	}

	if (CONSTANT_NAME.test(firstName(id))) {
		return 'constant';
	}

	return FUNCTION_TYPES.includes(init.type) ? 'function' : 'state';
}
