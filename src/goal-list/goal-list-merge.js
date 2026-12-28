/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-merge.js
 * Description: Adds imported goal lists to the user's own: finds the ones to ask about, and keeps every name different.
 *
 * This file is part of Hobby Bingo.
 */

import { LIST_NAME_MAX_LENGTH } from './goal-list-format.js';
import { BUILT_IN_LISTS } from './goal-lists.js';

/**
 * A list in a file that differs from the saved list with the same ID.
 * @typedef {object} ChangedList
 * @property {import('./goal-list-format.js').CustomGoalList} imported - The list in the file.
 * @property {import('./goal-list-format.js').CustomGoalList} saved - The list in the app.
 */

/**
 * What an import does.
 * @typedef {object} MergedLists
 * @property {number} added - How many lists are new.
 * @property {number} left - How many lists in the file were already in the app and are left as they were.
 * @property {import('./goal-list-format.js').CustomGoalList[]} lists - All the user's lists afterwards.
 * @property {number} replaced - How many saved lists are replaced.
 */

/**
 * Finds the lists in a file that would change a list already in the app, so the user can be asked about each.
 * @param {import('./goal-list-format.js').CustomGoalList[]} savedLists - The user's lists.
 * @param {import('./goal-list-format.js').CustomGoalList[]} importedLists - The lists in the file.
 * @returns {ChangedList[]} The lists that differ, in the file's order.
 */
export function findChangedLists(savedLists, importedLists) {
	// Compared with what replacing would give rather than with the file, so a list that was given a number when it was
	// first imported does not look changed when the same file is imported again.
	const { lists } = mergeGoalLists(savedLists, importedLists, new Set(importedLists.map(({ id }) => id)));
	const mergedById = new Map(lists.map((list) => [list.id, list]));
	const savedById = new Map(savedLists.map((list) => [list.id, list]));

	return importedLists
		.map((imported) => ({ imported, saved: savedById.get(imported.id) }))
		.filter(({ imported, saved }) => saved && !hasSameContent(saved, mergedById.get(imported.id)));
}

/**
 * Gives a name that no other list has, by putting a number after it when it is taken.
 * @param {string} name - The name wanted.
 * @param {Set<string>} takenNames - The names in use, in lower case.
 * @returns {string} The name, shortened if need be to leave room for the number.
 */
function freeName(name, takenNames) {
	let number = 1;
	let candidate = name;

	while (takenNames.has(candidate.toLowerCase())) {
		number += 1;

		const suffix = ` ${number}`;
		// An emoji is two characters long, so the cut can leave the first half of one, which would show as a box.
		const start = name.slice(0, LIST_NAME_MAX_LENGTH - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd();

		candidate = `${start}${suffix}`;
	}

	return candidate;
}

/**
 * Tells whether two lists have the same name, and the same goals in the same order.
 * @param {import('./goal-list-format.js').CustomGoalList} first - One list.
 * @param {import('./goal-list-format.js').CustomGoalList} second - The other list.
 * @returns {boolean} True when they do, even if they were last changed at different times.
 */
function hasSameContent(first, second) {
	return first.name === second.name && first.goals.length === second.goals.length && first.goals.every((goal, index) => goal === second.goals[index]);
}

/**
 * Adds the lists in a file to the user's own (FR-61). A list whose name is taken is given a number.
 * @param {import('./goal-list-format.js').CustomGoalList[]} savedLists - The user's lists.
 * @param {import('./goal-list-format.js').CustomGoalList[]} importedLists - The lists in the file, each with its own ID.
 * @param {Set<string>} replacedIds - The IDs of the saved lists the user agreed to replace. Other saved lists are kept.
 * @returns {MergedLists} The lists afterwards, and what was done. The lists passed in are left unchanged.
 */
export function mergeGoalLists(savedLists, importedLists, replacedIds) {
	const savedIds = new Set(savedLists.map(({ id }) => id));
	const usedLists = importedLists.filter(({ id }) => !savedIds.has(id) || replacedIds.has(id));
	const usedIds = new Set(usedLists.map(({ id }) => id));
	const takenNames = new Set([...BUILT_IN_LISTS, ...savedLists.filter(({ id }) => !usedIds.has(id))].map(({ name }) => name.toLowerCase()));
	const newById = new Map();

	for (const list of usedLists) {
		const name = freeName(list.name, takenNames);

		takenNames.add(name.toLowerCase());
		newById.set(list.id, { ...list, name });
	}

	const addedLists = [...newById.values()].filter(({ id }) => !savedIds.has(id));

	return {
		added: addedLists.length,
		left: importedLists.length - usedLists.length,
		lists: [...savedLists.map((list) => newById.get(list.id) ?? list), ...addedLists],
		replaced: usedLists.length - addedLists.length,
	};
}
