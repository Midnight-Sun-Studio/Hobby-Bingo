/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        preset-cards.test.js
 * Description: Unit tests for the preset cards: their goals and positions, and the details the Make a card form shows for them.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { formatCardTitle, TITLE_MAX_LENGTH } from '../../../src/card/card-details.js';
import { isValidCard } from '../../../src/card/card-format.js';
import { DEFAULT_GOALS } from '../../../src/card/default-goals.js';
import { createPresetCard, findPresetCard, formValuesFor, PRESET_CARDS } from '../../../src/card/preset-cards.js';
import { GOAL_MAX_LENGTH } from '../../../src/square/square-fields.js';

const [PAINTING, GAMING] = PRESET_CARDS;
// The printed cards, read down each column (A1 to A5, then B1 to B5 and so on) as a check on the rows in the module.
const PRINTED_COLUMNS = {
	'White Dwarf Bunker Gaming Bingo 2026': [
		['Bunker Scenario of the Month', 'Matched Play Game', 'Event or Tournament Game', 'Narrative Game', 'Multiplayer Game'],
		['Event or Tournament Game', 'League or Campaign Game', 'Narrative Game', 'Matched Play Game', 'Bunker Scenario of the Month'],
		['Narrative Game', 'Bunker Scenario of the Month', 'Play Any Game', 'League or Campaign Game', 'Matched Play Game'],
		['League or Campaign Game', 'Event or Tournament Game', 'Matched Play Game', 'Bunker Scenario of the Month', 'A Game Against a New Opponent'],
		['A Game with a New Faction', 'A Game You\'ve Never Played Before', 'League or Campaign Game', 'Narrative Game', 'Event or Tournament Game'],
	],
	'White Dwarf Bunker Painting Bingo 2026': [
		['Rank and File', 'Elite Units', 'Rank and File', 'Psykers, Sorcerers and the Supernatural', 'Leaders and Heroes'],
		['Leaders and Heroes', 'Monsters and Machines', 'Psykers, Sorcerers and the Supernatural', 'Leaders and Heroes', 'Monsters and Machines'],
		['Monsters and Machines', 'Leaders and Heroes', 'Paint Anything', 'Elite Units', 'Rank and File'],
		['Psykers, Sorcerers and the Supernatural', 'Rank and File', 'Elite Units', 'Gods of War', 'Monsters and Machines'],
		['Gods of War', 'Psykers, Sorcerers and the Supernatural', 'Leaders and Heroes', 'Rank and File', 'Elite Units'],
	],
};
const TYPED = Object.freeze({ centreGoal: 'Any Model', title: 'Pile of shame', year: '2027' });

describe('preset cards', () => {
	test('the presets are the painting card, then the gaming card', () => {
		assert.deepEqual(PRESET_CARDS.map(({ title }) => title), ['White Dwarf Bunker Painting Bingo 2026', 'White Dwarf Bunker Gaming Bingo 2026']);
	});

	for (const preset of PRESET_CARDS) {
		test(`every goal of ${preset.title} is in its printed square`, () => {
			const printedRows = [0, 1, 2, 3, 4].flatMap((row) => PRINTED_COLUMNS[preset.title].map((column) => column[row]));

			assert.deepEqual(preset.goals, printedRows);
		});

		test(`the goals and title of ${preset.title} are within the lengths a user can type`, () => {
			assert.ok(preset.goals.every((goal) => goal.length <= GOAL_MAX_LENGTH));
			assert.ok(preset.title.length <= TITLE_MAX_LENGTH);
		});

		test(`${preset.title} is for 2026, so its title does not get the year twice`, () => {
			assert.equal(preset.year, 2026);
			assert.equal(formatCardTitle(preset), preset.title);
		});

		test(`${preset.title} cannot be changed by the code that uses it`, () => {
			assert.ok(Object.isFrozen(preset) && Object.isFrozen(preset.goals));
		});
	}

	test('no preset goal is in the default goal list', () => {
		const presetGoals = PRESET_CARDS.flatMap(({ goals }) => goals);

		assert.ok(DEFAULT_GOALS.every(({ text }) => !presetGoals.includes(text)));
	});
});

describe('findPresetCard', () => {
	test('findPresetCard finds each preset by its ID', () => {
		assert.deepEqual(PRESET_CARDS.map(({ id }) => findPresetCard(id)), [PAINTING, GAMING]);
	});

	test('findPresetCard gives null for a grid size', () => {
		assert.equal(findPresetCard('5'), null);
	});
});

describe('createPresetCard', () => {
	test('createPresetCard makes a card with the details entered and the preset\'s goals in order', () => {
		const card = createPresetCard({ name: 'Nick', title: 'My bunker card', year: 2026 }, PAINTING);

		assert.deepEqual([card.name, card.title, card.year], ['Nick', 'My bunker card', 2026]);
		assert.deepEqual(card.squares.map(({ goal }) => goal), PAINTING.goals);
		assert.ok(isValidCard(card));
	});

	test('two cards made from one preset have different IDs', () => {
		const details = { title: GAMING.title, year: 2026 };

		assert.notEqual(createPresetCard(details, GAMING).id, createPresetCard(details, GAMING).id);
	});
});

describe('formValuesFor', () => {
	test('choosing a preset shows its title, year and centre goal, and remembers what was there', () => {
		assert.deepEqual(formValuesFor(PAINTING, TYPED, null), {
			remembered: TYPED,
			shown: { centreGoal: 'Paint Anything', title: PAINTING.title, year: '2026' },
		});
	});

	test('changing from one preset to the other still remembers what was there before the first', () => {
		const first = formValuesFor(PAINTING, TYPED, null);

		assert.deepEqual(formValuesFor(GAMING, first.shown, first.remembered), {
			remembered: TYPED,
			shown: { centreGoal: 'Play Any Game', title: GAMING.title, year: '2026' },
		});
	});

	test('going back to an ordinary grid size brings back what was there before', () => {
		const { remembered, shown } = formValuesFor(PAINTING, TYPED, null);

		assert.deepEqual(formValuesFor(null, shown, remembered), { remembered: null, shown: TYPED });
	});

	test('changing between ordinary grid sizes changes nothing', () => {
		assert.deepEqual(formValuesFor(null, TYPED, null), { remembered: null, shown: TYPED });
	});
});
