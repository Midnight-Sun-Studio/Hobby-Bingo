/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        category-lists.js
 * Description: The extra goal lists the app offers, each built around one area of the hobby.
 *
 * This file is part of Hobby Bingo.
 */

// How many squares of a 5x5 card a goal fills. Each list has 4 common, 4 usual and 2 rare goals, which fill 8 to 34 squares,
// so every list can fill a card of any size by itself. The centre goal is one of the common ones, to keep it an easy win.
const COMMON = { max: 5, min: 1 };
const RARE = { max: 1, min: 0 };
const USUAL = { max: 3, min: 1 };

/**
 * The category lists, in the order they are offered (FR-27). The text lives here rather than in the strings module
 * because, like the default goals, it is data copied into each card.
 * @type {ReadonlyArray<Readonly<import('./goal-lists.js').GoalList>>}
 */
export const CATEGORY_LISTS = Object.freeze([
	{
		centreGoals: ['Scatter Terrain'],
		common: ['Ruined Building', 'Scatter Terrain', 'Trees or Plants', 'Walls or Fences'],
		id: 'terrain-and-scenery',
		name: 'Terrain and Scenery',
		rare: ['Bridge or Tower', 'Full Terrain Board'],
		usual: ['Objective Marker', 'Hill or Rocks', 'Intact Building', 'Scenic Base'],
	},
	{
		centreGoals: ['Bike or Light Vehicle'],
		common: ['Battle Tank', 'Transport Vehicle', 'Walker or Mech', 'Bike or Light Vehicle'],
		id: 'vehicles-and-machines',
		name: 'Vehicles and Machines',
		rare: ['Super-heavy Vehicle', 'Vehicle with a Full Interior'],
		usual: ['Aircraft', 'Artillery Piece', 'Cart or Chariot', 'Battle-damaged Vehicle'],
	},
	{
		centreGoals: ['Warrior Hero'],
		common: ['Warrior Hero', 'Wizard or Psyker', 'Rogue or Scout', 'Villain\'s Henchman'],
		id: 'heroes-and-villains',
		name: 'Heroes and Villains',
		rare: ['Main Villain', 'Two Heroes in a Duel'],
		usual: ['Mounted Hero', 'Army Leader', 'Standard Bearer', 'Monster Hunter'],
	},
	{
		centreGoals: ['Textured Base'],
		common: ['Weathering', 'Edge Highlights', 'Painted Eyes', 'Textured Base'],
		id: 'skills-and-techniques',
		name: 'Skills and Techniques',
		rare: ['Non-metallic Metal', 'Sculpted Detail'],
		usual: ['Freehand Design', 'Glow Effect', 'Wet Blending', 'New Colour Scheme'],
	},
	{
		centreGoals: ['Military Figure'],
		common: ['Aircraft Kit', 'Tank or Armour Kit', 'Car or Truck Kit', 'Military Figure'],
		id: 'scale-models',
		name: 'Scale Models',
		rare: ['Large-scale Kit', 'Kit with Etched Parts'],
		usual: ['Ship or Submarine', 'Small Diorama', 'Motorbike Kit', 'Kit with Decals'],
	},
].map(({ centreGoals, common, id, name, rare, usual }) => {
	const goals = [...withRange(common, COMMON), ...withRange(usual, USUAL), ...withRange(rare, RARE)];

	return Object.freeze({ centreGoals: Object.freeze(centreGoals), goals: Object.freeze(goals), id, name });
}));

/**
 * Gives some goals the same range.
 * @param {string[]} texts - The goals.
 * @param {{max: number, min: number}} range - How many squares of a 5x5 card each one fills.
 * @returns {Readonly<import('../card/default-goals.js').GoalRange>[]} The goals with their ranges.
 */
function withRange(texts, range) {
	return texts.map((text) => Object.freeze({ ...range, text }));
}
