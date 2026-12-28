/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        goal-lists.test.js
 * Description: Unit tests for the built-in goal lists, mixing lists and telling when they cannot fill a card.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { generateCard } from '../../../src/card/card-generator.js';
import { CHALLENGING_GOALS, DEFAULT_GOALS, FREE_GOAL } from '../../../src/card/default-goals.js';
import { GRID_SIZES } from '../../../src/card/grid-size.js';
import { CATEGORY_LISTS } from '../../../src/goal-list/category-lists.js';
import { BUILT_IN_LISTS, centreGoalsOf, combineGoals, DEFAULT_LIST_ID, findShortage, listGoalNames, offeredLists, readChosenGoals, toGoalList } from '../../../src/goal-list/goal-lists.js';
import { GOAL_MAX_LENGTH } from '../../../src/square/square-fields.js';

const DETAILS = { title: 'My Models', year: 2027 };

describe('built-in goal lists', () => {
	test('the default goal list comes first, then the category lists', () => {
		assert.equal(BUILT_IN_LISTS[0].id, DEFAULT_LIST_ID);
		assert.equal(BUILT_IN_LISTS[0].goals, DEFAULT_GOALS);
		assert.deepEqual(BUILT_IN_LISTS.slice(1), CATEGORY_LISTS);
	});

	test('the category lists are the ones in the requirements', () => {
		assert.deepEqual(CATEGORY_LISTS.map(({ name }) => name), [
			'Terrain and Scenery', 'Vehicles and Machines', 'Heroes and Villains', 'Skills and Techniques', 'Scale Models',
		]);
	});

	test('every built-in list has its own ID and name', () => {
		assert.equal(new Set(BUILT_IN_LISTS.map(({ id }) => id)).size, BUILT_IN_LISTS.length);
		assert.equal(new Set(BUILT_IN_LISTS.map(({ name }) => name)).size, BUILT_IN_LISTS.length);
	});

	test('no goal is in two built-in lists, or twice in one', () => {
		const goals = BUILT_IN_LISTS.flatMap((list) => list.goals.map(({ text }) => text.toLowerCase()));

		assert.equal(new Set(goals).size, goals.length);
	});

	test('every category goal fits in a square', () => {
		for (const { text } of CATEGORY_LISTS.flatMap(({ goals }) => goals)) {
			assert.ok(text === text.trim() && text !== '' && text.length <= GOAL_MAX_LENGTH, text);
		}
	});

	test('every built-in list offers one of its own goals first for the centre square', () => {
		for (const { centreGoals, goals, name } of BUILT_IN_LISTS) {
			assert.ok(goals.some(({ text }) => text === centreGoals[0]), name);
		}
	});

	test('the category lists cannot be changed by the code that uses them', () => {
		assert.ok(Object.isFrozen(CATEGORY_LISTS));
		assert.ok(CATEGORY_LISTS.every((list) => Object.isFrozen(list) && Object.isFrozen(list.goals) && list.goals.every(Object.isFrozen)));
	});

	for (const { goals, name } of BUILT_IN_LISTS) {
		test(`${name} can fill a card of every size by itself, with any centre goal`, () => {
			for (const size of GRID_SIZES) {
				for (const centreGoal of BUILT_IN_LISTS.flatMap((list) => list.centreGoals)) {
					assert.equal(findShortage(goals, size, centreGoal), null);
					assert.equal(generateCard(DETAILS, { centreGoal, createId: createCounter(), goals, size }).squares.length, size * size);
				}
			}
		});
	}
});

describe('toGoalList', () => {
	test('toGoalList lets each goal of a custom list fill from 0 to 5 squares, and offers its first goal for the centre', () => {
		const list = toGoalList({ goals: ['Paint a dragon', 'Build a barn'], id: 'a', name: 'Mine', updatedAt: '2026-12-27T12:00:00.000Z' });

		assert.deepEqual(list, {
			centreGoals: ['Paint a dragon'],
			goals: [{ max: 5, min: 0, text: 'Paint a dragon' }, { max: 5, min: 0, text: 'Build a barn' }],
			id: 'a',
			name: 'Mine',
		});
	});
});

describe('centreGoalsOf', () => {
	const [defaultList, terrain, vehicles] = BUILT_IN_LISTS;
	const own = toGoalList({ goals: ['Paint a dragon', 'Build a barn'], id: 'a', name: 'Mine' });

	test('centreGoalsOf offers the free goal and the challenging ones for the default list', () => {
		assert.deepEqual(centreGoalsOf([defaultList]), [FREE_GOAL, ...CHALLENGING_GOALS]);
	});

	test('centreGoalsOf adds a goal for each other list chosen, in the order shown', () => {
		assert.deepEqual(centreGoalsOf([defaultList, terrain, own]), [FREE_GOAL, ...CHALLENGING_GOALS, ...terrain.centreGoals, 'Paint a dragon']);
	});

	test('centreGoalsOf offers only the chosen lists\' own goals without the default list', () => {
		assert.deepEqual(centreGoalsOf([terrain, vehicles, own]), [...terrain.centreGoals, ...vehicles.centreGoals, 'Paint a dragon']);
	});

	test('centreGoalsOf offers a goal once when two lists have it, ignoring capitals', () => {
		const sameGoal = toGoalList({ goals: ['any model'], id: 'b', name: 'Same' });

		assert.deepEqual(centreGoalsOf([defaultList, sameGoal]), [FREE_GOAL, ...CHALLENGING_GOALS]);
	});

	test('centreGoalsOf offers the default list\'s goals while no list is chosen', () => {
		assert.deepEqual(centreGoalsOf([]), [FREE_GOAL, ...CHALLENGING_GOALS]);
	});
});

describe('combineGoals', () => {
	const first = { goals: [{ max: 4, min: 1, text: 'Tank' }, { max: 1, min: 0, text: 'Dragon' }] };
	const second = { goals: [{ max: 5, min: 0, text: 'Barn' }, { max: 5, min: 0, text: 'dragon' }] };

	test('combineGoals keeps the ranges of a list used by itself', () => {
		assert.deepEqual(combineGoals([first]), first.goals);
	});

	test('combineGoals drops the minimums of mixed lists, because together they could be more than the card holds', () => {
		assert.deepEqual(combineGoals([first, { goals: [{ max: 5, min: 2, text: 'Barn' }] }]), [
			{ max: 4, min: 0, text: 'Tank' }, { max: 1, min: 0, text: 'Dragon' }, { max: 5, min: 0, text: 'Barn' },
		]);
	});

	test('combineGoals lists a goal that is in two lists once, with the larger maximum, ignoring capitals', () => {
		assert.deepEqual(combineGoals([first, second]), [
			{ max: 4, min: 0, text: 'Tank' }, { max: 5, min: 0, text: 'Dragon' }, { max: 5, min: 0, text: 'Barn' },
		]);
	});

	test('combineGoals keeps the larger maximum when it comes first', () => {
		assert.deepEqual(combineGoals([second, first]).find(({ text }) => text === 'dragon'), { max: 5, min: 0, text: 'dragon' });
	});

	test('combineGoals gives no goals when there are no lists', () => {
		assert.deepEqual(combineGoals([]), []);
	});

	test('every built-in list mixed together can fill a card of every size', () => {
		for (const size of GRID_SIZES) {
			const card = generateCard(DETAILS, { createId: createCounter(), goals: combineGoals(BUILT_IN_LISTS), size });

			assert.equal(card.squares.length, size * size);
		}
	});

	test('a card made from the default list and a custom list has goals from both', () => {
		const custom = toGoalList({ goals: ['Paint a dragon', 'Build a barn', 'Finish a ship', 'Paint a cat', 'Build a boat'], id: 'a', name: 'Mine' });
		const { squares } = generateCard(DETAILS, { createId: createCounter(), goals: combineGoals([BUILT_IN_LISTS[0], custom]), random: () => 0.5 });
		const goals = squares.slice(0, 12).concat(squares.slice(13)).map(({ goal }) => goal);

		assert.ok(goals.some((goal) => custom.goals.some(({ text }) => text === goal)));
		assert.ok(goals.some((goal) => DEFAULT_GOALS.some(({ text }) => text === goal)));
	});
});

describe('findShortage', () => {
	const customGoals = (count) => toGoalList({ goals: Array.from({ length: count }, (_, index) => `Goal ${index}`), id: 'a', name: 'Mine' }).goals;

	test('findShortage finds nothing wrong when the goals can just fill the card', () => {
		assert.equal(findShortage(customGoals(5), 5, FREE_GOAL), null);
		assert.equal(findShortage(customGoals(5), 7, FREE_GOAL), null);
		assert.equal(findShortage(customGoals(6), 9, FREE_GOAL), null);
	});

	test('findShortage tells how many squares the goals can fill, counting the centre, and how many more goals are needed', () => {
		assert.deepEqual(findShortage(customGoals(3), 5, FREE_GOAL), { canFill: 16, moreGoals: 2, squareCount: 25 });
		assert.deepEqual(findShortage(customGoals(5), 9, FREE_GOAL), { canFill: 76, moreGoals: 1, squareCount: 81 });
	});

	test('findShortage counts a centre goal that is in the list once', () => {
		const goals = [...customGoals(3), { max: 5, min: 0, text: FREE_GOAL }];

		assert.deepEqual(findShortage(goals, 5, FREE_GOAL), { canFill: 20, moreGoals: 1, squareCount: 25 });
	});
});

describe('listGoalNames', () => {
	test('listGoalNames gives the goals\' names in order, with commas between them and no ranges', () => {
		assert.equal(listGoalNames(toGoalList({ goals: ['Paint a dragon', 'Build a barn'], id: 'a', name: 'Mine' })), 'Paint a dragon, Build a barn');
	});
});

describe('offeredLists', () => {
	const custom = { goals: ['Paint a dragon'], id: 'a', name: 'Mine', updatedAt: '2026-12-27T12:00:00.000Z' };

	test('offeredLists gives the built-in lists, then the user\'s own when custom lists are on', () => {
		assert.deepEqual(offeredLists([custom], true), [...BUILT_IN_LISTS, toGoalList(custom)]);
	});

	test('offeredLists leaves the user\'s own lists out when custom lists are off', () => {
		assert.deepEqual(offeredLists([custom], false), BUILT_IN_LISTS);
	});
});

describe('readChosenGoals', () => {
	const longList = toGoalList({ goals: Array.from({ length: 200 }, (_, index) => `Goal ${index}`), id: 'a', name: 'Long' });

	test('readChosenGoals gives the goals of one list with their ranges', () => {
		assert.deepEqual(readChosenGoals([BUILT_IN_LISTS[0]], { centreGoal: FREE_GOAL, size: 5 }), { error: null, goals: DEFAULT_GOALS });
	});

	test('readChosenGoals makes sure one goal of each mixed list is on the card, without counting the centre goal', () => {
		const { goals } = readChosenGoals([BUILT_IN_LISTS[0], longList], { centreGoal: FREE_GOAL, random: () => 0.999, size: 5 });

		// The last default goal is the centre goal, so the one before it is picked.
		assert.deepEqual(goals.filter(({ min }) => min > 0), [{ max: 2, min: 1, text: 'Kitbashed Model' }, { max: 5, min: 1, text: 'Goal 199' }]);
	});

	test('a card mixed with a very long list always has a goal from the other list outside the centre', () => {
		const defaultTexts = DEFAULT_GOALS.map(({ text }) => text);

		for (const size of GRID_SIZES) {
			for (let card = 0; card < 30; card += 1) {
				const { goals } = readChosenGoals([BUILT_IN_LISTS[0], longList], { centreGoal: FREE_GOAL, size });
				const { squares } = generateCard(DETAILS, { createId: createCounter(), goals, size });

				assert.ok(squares.some(({ goal }, index) => index !== Math.floor((size * size) / 2) && defaultTexts.includes(goal)));
			}
		}
	});

	test('readChosenGoals can still fill a card when more lists are chosen than it has squares', () => {
		const lists = Array.from({ length: 90 }, (_, index) => toGoalList({ goals: [`Goal ${index}`], id: `${index}`, name: `List ${index}` }));

		for (const size of GRID_SIZES) {
			const { goals } = readChosenGoals(lists, { centreGoal: FREE_GOAL, size });

			assert.equal(generateCard(DETAILS, { createId: createCounter(), goals, size }).squares.length, size * size);
		}
	});

	test('readChosenGoals mixes a list that holds only the centre goal', () => {
		const onlyCentre = toGoalList({ goals: [FREE_GOAL], id: 'b', name: 'Free' });

		assert.equal(readChosenGoals([BUILT_IN_LISTS[0], onlyCentre], { centreGoal: FREE_GOAL, size: 5 }).error, null);
	});

	test('readChosenGoals counts a goal as the centre goal whatever its capitals, and spells it as the centre does', () => {
		const list = toGoalList({ goals: ['any model', 'A', 'B', 'C', 'D'], id: 'a', name: 'Mine' });

		assert.deepEqual(readChosenGoals([list], { centreGoal: FREE_GOAL, size: 5 }).goals[0], { max: 5, min: 0, text: FREE_GOAL });
	});

	test('readChosenGoals reports when no list is chosen', () => {
		assert.deepEqual(readChosenGoals([], { centreGoal: FREE_GOAL, size: 5 }), { error: { code: 'none' }, goals: [] });
	});

	test('readChosenGoals reports what is missing when the lists cannot fill the card', () => {
		const short = toGoalList({ goals: ['Paint a dragon'], id: 'a', name: 'Mine' });

		assert.deepEqual(readChosenGoals([short], { centreGoal: FREE_GOAL, size: 5 }), {
			error: { canFill: 6, code: 'tooFew', moreGoals: 4, squareCount: 25 }, goals: [],
		});
	});
});

/**
 * Makes a stand-in for crypto.randomUUID.
 * @returns {function(): string} Gives a different ID each time.
 */
function createCounter() {
	let count = 0;

	return () => {
		count += 1;

		return `id-${count}`;
	};
}
