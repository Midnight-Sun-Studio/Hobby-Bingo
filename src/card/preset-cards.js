/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        preset-cards.js
 * Description: The preset cards, which have set goals in set squares, and what the Make a card form shows when one is chosen.
 *
 * This file is part of Hobby Bingo.
 */

import { createCard } from './card-format.js';
import { centreIndex } from './card-generator.js';
import { gridSizeOf } from './grid-size.js';

/**
 * A card with set goals in set squares, for one year.
 * @typedef {object} PresetCard
 * @property {string} id - Tells the preset apart from the others and from the grid sizes. It is not stored on a card.
 * @property {ReadonlyArray<string>} goals - The goal for each square, in reading order.
 * @property {string} title - The title a card made from it starts with.
 * @property {number} year - The calendar year it is for.
 */

/**
 * The values of the Make a card form's fields that a preset sets, as text.
 * @typedef {object} PresetFields
 * @property {string} centreGoal - The goal for the centre square.
 * @property {string} title - The title.
 * @property {string} year - The year.
 */

/**
 * The preset cards, in the order they are offered (FR-57). Each row of goals is a row of the printed card. The text lives
 * here rather than in the strings module because, like the default goals, it is data copied into each card.
 * @type {ReadonlyArray<Readonly<PresetCard>>}
 */
export const PRESET_CARDS = Object.freeze([
	{
		goals: [
			['Rank and File', 'Leaders and Heroes', 'Monsters and Machines', 'Psykers, Sorcerers and the Supernatural', 'Gods of War'],
			['Elite Units', 'Monsters and Machines', 'Leaders and Heroes', 'Rank and File', 'Psykers, Sorcerers and the Supernatural'],
			['Rank and File', 'Psykers, Sorcerers and the Supernatural', 'Paint Anything', 'Elite Units', 'Leaders and Heroes'],
			['Psykers, Sorcerers and the Supernatural', 'Leaders and Heroes', 'Elite Units', 'Gods of War', 'Rank and File'],
			['Leaders and Heroes', 'Monsters and Machines', 'Rank and File', 'Monsters and Machines', 'Elite Units'],
		],
		id: 'white-dwarf-bunker-painting-2026',
		title: 'White Dwarf Bunker Painting Bingo 2026',
		year: 2026,
	},
	{
		goals: [
			['Bunker Scenario of the Month', 'Event or Tournament Game', 'Narrative Game', 'League or Campaign Game', 'A Game with a New Faction'],
			['Matched Play Game', 'League or Campaign Game', 'Bunker Scenario of the Month', 'Event or Tournament Game', 'A Game You\'ve Never Played Before'],
			['Event or Tournament Game', 'Narrative Game', 'Play Any Game', 'Matched Play Game', 'League or Campaign Game'],
			['Narrative Game', 'Matched Play Game', 'League or Campaign Game', 'Bunker Scenario of the Month', 'Narrative Game'],
			['Multiplayer Game', 'Bunker Scenario of the Month', 'Matched Play Game', 'A Game Against a New Opponent', 'Event or Tournament Game'],
		],
		id: 'white-dwarf-bunker-gaming-2026',
		title: 'White Dwarf Bunker Gaming Bingo 2026',
		year: 2026,
	},
].map((preset) => Object.freeze({ ...preset, goals: Object.freeze(preset.goals.flat()) })));

/**
 * Creates a new card from a preset, with every goal in its set square (FR-57).
 * @param {import('./card-details.js').CardDetails} details - The card's title, year and name.
 * @param {PresetCard} preset - The preset.
 * @returns {import('./card-format.js').Card} The new card, not yet saved.
 */
export function createPresetCard(details, { goals }) {
	return createCard({ ...details, goals });
}

/**
 * Finds a preset from the value chosen in the Grid size list.
 * @param {string} id - The value.
 * @returns {PresetCard|null} The preset, or null when the value is a grid size.
 */
export function findPresetCard(id) {
	return PRESET_CARDS.find((preset) => preset.id === id) ?? null;
}

/**
 * Works out what the form shows after a choice in the Grid size list. A preset's own details take the place of what was
 * there, which is remembered and comes back with an ordinary grid size.
 * @param {PresetCard|null} preset - The preset now chosen, or null for an ordinary grid size.
 * @param {PresetFields} shown - What the form shows now.
 * @param {PresetFields|null} remembered - What it showed before a preset was chosen, or null when none was.
 * @returns {{remembered: PresetFields|null, shown: PresetFields}} What to remember, and what to show.
 */
export function formValuesFor(preset, shown, remembered) {
	const ordinary = remembered ?? shown;

	if (!preset) {
		return { remembered: null, shown: ordinary };
	}

	const { goals, title, year } = preset;

	return { remembered: ordinary, shown: { centreGoal: goals[centreIndex(gridSizeOf(goals))], title, year: String(year) } };
}
