/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-list-format.test.js
 * Description: Unit tests for the stored goal lists record, and for checking a goal list the user has entered.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
	createGoalList,
	GOAL_LIST_FORMAT_VERSION,
	LIST_MAX_GOALS,
	LIST_NAME_MAX_LENGTH,
	parseGoalLists,
	readGoalListFields,
	serialiseGoalLists,
	withGoalList,
	withoutGoalList,
} from '../../../src/goal-list/goal-list-format.js';

const DRAGONS = { goals: ['Paint a dragon'], id: 'a', name: 'Dragons', updatedAt: '2026-12-27T12:00:00.000Z' };
const EMPTY = { damaged: [], isNewer: false, lists: [] };
const NOW = new Date('2026-12-28T09:30:00Z');
const SHIPS = { goals: ['Build a ship', 'Rig a ship'], id: 'b', name: 'Ships', updatedAt: '2026-12-27T12:00:00.000Z' };

describe('createGoalList', () => {
	test('createGoalList gives a new list a unique ID and the time it was made', () => {
		assert.deepEqual(createGoalList({ goals: ['Paint a dragon'], name: 'Dragons' }, { createId: () => 'new', now: NOW }), {
			goals: ['Paint a dragon'], id: 'new', name: 'Dragons', updatedAt: NOW.toISOString(),
		});
	});

	test('createGoalList keeps the ID of a list that is being changed', () => {
		assert.equal(createGoalList({ goals: ['Paint a dragon'], name: 'Dragons' }, { id: 'a', now: NOW }).id, 'a');
	});

	test('createGoalList makes its own IDs unless told otherwise', () => {
		const details = { goals: ['Paint a dragon'], name: 'Dragons' };

		assert.notEqual(createGoalList(details).id, createGoalList(details).id);
	});
});

describe('parseGoalLists', () => {
	test('parseGoalLists gives no lists when nothing has been saved', () => {
		assert.deepEqual(parseGoalLists(null), EMPTY);
	});

	test('parseGoalLists reads back what serialiseGoalLists wrote', () => {
		const record = { ...EMPTY, lists: [DRAGONS, SHIPS] };

		assert.deepEqual(parseGoalLists(serialiseGoalLists(record)), record);
	});

	test('serialiseGoalLists writes the format version', () => {
		assert.equal(JSON.parse(serialiseGoalLists(EMPTY)).formatVersion, GOAL_LIST_FORMAT_VERSION);
	});

	test('parseGoalLists gives no lists when the text is not a goal lists record', () => {
		for (const text of ['not JSON', '[]', '"text"', '{}', `{"formatVersion":${GOAL_LIST_FORMAT_VERSION},"lists":"none"}`]) {
			assert.deepEqual(parseGoalLists(text), EMPTY, text);
		}
	});

	test('parseGoalLists tells when the lists were saved by a newer version of the app', () => {
		const text = JSON.stringify({ formatVersion: GOAL_LIST_FORMAT_VERSION + 1, lists: [DRAGONS] });

		assert.deepEqual(parseGoalLists(text), { ...EMPTY, isNewer: true });
	});

	for (const [problem, damaged] of [
		['no ID', { ...SHIPS, id: '' }],
		['no name', { ...SHIPS, name: undefined }],
		['no goals', { ...SHIPS, goals: [] }],
		['goals that are not a list', { ...SHIPS, goals: 'Build a ship' }],
		['a goal that is not text', { ...SHIPS, goals: [7] }],
		['a goal that is too long', { ...SHIPS, goals: ['x'.repeat(41)] }],
		['no details at all', null],
	]) {
		test(`parseGoalLists sets aside a list with ${problem}, and it is kept when the lists are saved again`, () => {
			const record = parseGoalLists(JSON.stringify({ formatVersion: GOAL_LIST_FORMAT_VERSION, lists: [DRAGONS, damaged] }));

			assert.deepEqual(record.lists, [DRAGONS]);
			assert.equal(record.damaged.length, 1);
			assert.deepEqual(JSON.parse(serialiseGoalLists(record)).lists, JSON.parse(JSON.stringify([DRAGONS, damaged])));
		});
	}
});

describe('readGoalListFields', () => {
	test('readGoalListFields gives the name and one goal for each line, without spare spaces or blank lines', () => {
		const { details, errors } = readGoalListFields({ goals: '  Paint a   dragon \n\n Build a ship\r\n', name: ' Dragons ' }, []);

		assert.deepEqual(details, { goals: ['Paint a dragon', 'Build a ship'], name: 'Dragons' });
		assert.deepEqual(errors, {});
	});

	test('readGoalListFields keeps one copy of a goal entered twice, ignoring capitals', () => {
		assert.deepEqual(readGoalListFields({ goals: 'Dragon\ndragon\nShip', name: 'A' }, []).details.goals, ['Dragon', 'Ship']);
	});

	test('readGoalListFields reports a missing name and missing goals together', () => {
		assert.deepEqual(readGoalListFields({ goals: ' \n ', name: ' ' }, []), {
			details: null, errors: { goals: { code: 'missing' }, name: { code: 'missing' } },
		});
	});

	test('readGoalListFields accepts a name of the longest length and refuses a longer one', () => {
		const name = 'x'.repeat(LIST_NAME_MAX_LENGTH);

		assert.equal(readGoalListFields({ goals: 'Dragon', name }, []).details.name, name);
		assert.deepEqual(readGoalListFields({ goals: 'Dragon', name: `${name}x` }, []).errors, { name: { code: 'tooLong' } });
	});

	test('readGoalListFields refuses a name another list has, ignoring capitals', () => {
		assert.deepEqual(readGoalListFields({ goals: 'Dragon', name: 'dragons' }, ['Dragons']).errors, { name: { code: 'taken' } });
	});

	test('readGoalListFields says which goal is too long', () => {
		const goal = 'x'.repeat(41);

		assert.deepEqual(readGoalListFields({ goals: `Dragon\n${goal}`, name: 'A' }, []).errors, { goals: { code: 'tooLong', goal } });
	});

	test('readGoalListFields accepts the most goals a list can hold and refuses more', () => {
		const lines = Array.from({ length: LIST_MAX_GOALS }, (_, index) => `Goal ${index}`);

		assert.equal(readGoalListFields({ goals: lines.join('\n'), name: 'A' }, []).details.goals.length, LIST_MAX_GOALS);
		assert.deepEqual(readGoalListFields({ goals: [...lines, 'One more'].join('\n'), name: 'A' }, []).errors, { goals: { code: 'tooMany' } });
	});
});

describe('withGoalList', () => {
	test('withGoalList adds a new list after the others', () => {
		assert.deepEqual(withGoalList({ ...EMPTY, lists: [DRAGONS] }, SHIPS).lists, [DRAGONS, SHIPS]);
	});

	test('withGoalList puts a changed list in its old place', () => {
		const changed = { ...DRAGONS, name: 'Big dragons' };

		assert.deepEqual(withGoalList({ ...EMPTY, lists: [DRAGONS, SHIPS] }, changed).lists, [changed, SHIPS]);
	});
});

describe('withoutGoalList', () => {
	test('withoutGoalList removes only the list with that ID', () => {
		assert.deepEqual(withoutGoalList({ ...EMPTY, lists: [DRAGONS, SHIPS] }, 'a').lists, [SHIPS]);
	});
});
