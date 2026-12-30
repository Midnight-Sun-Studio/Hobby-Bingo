/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        en.js
 * Description: The English text the app's scripts show, kept in one place so the wording can change or be translated.
 *
 * This file is part of Hobby Bingo.
 */

import { NAME_MAX_LENGTH, TITLE_MAX_LENGTH } from '../card/card-details.js';
import { LIST_MAX_GOALS, LIST_NAME_MAX_LENGTH } from '../goal-list/goal-list-format.js';
import { GOAL_MAX_LENGTH } from '../square/square-fields.js';

/**
 * The message that celebrates a bingo, and the names of the lines in it. lines is given the names to join, and diagonals
 * is given how many diagonals were completed at once.
 * @type {Readonly<{column: function(number): string, diagonals: function(number): string, fullCard: string,
 *     lines: function(string[]): string, row: function(number): string}>}
 */
export const BINGO_TEXT = Object.freeze({
	column: (number) => `column ${number}`,
	diagonals: (count) => (count === 1 ? 'a diagonal' : 'both diagonals'),
	fullCard: 'Full card! You have completed every square.',
	// British English, because American English adds a comma before "and".
	lines: (names) => `Bingo! You have completed ${new Intl.ListFormat('en-GB').format(names)}.`,
	row: (number) => `row ${number}`,
});

/**
 * The messages shown as a card file is exported or imported.
 * replaceQuestion asks before an imported card replaces the saved copy of the same card.
 * @type {Readonly<{exported: function(string): string, imported: string, replaceQuestion: function(string): string}>}
 */
export const CARD_FILE_TEXT = Object.freeze({
	exported: (fileName) => `Your card file is ready: ${fileName}`,
	imported: 'Your card has been imported.',
	replaceQuestion: (label) => `You already have “${label}”. If you replace it, the photos and completed squares you have now are deleted, and the ones in the file take their place. This cannot be undone.`,
});

/**
 * The messages shown under the Your cards list when a card cannot be deleted or opened.
 * @type {Readonly<{deleteFailed: string, missing: string, openFailed: string}>}
 */
export const CARD_LIST_ERRORS = Object.freeze({
	deleteFailed: 'This card could not be deleted. Check that your browser allows this site to store data, then try again.',
	missing: 'This card is no longer saved. It may have been deleted in another tab or window.',
	openFailed: 'This card could not be opened. Check that your browser allows this site to store data, then try again.',
});

/**
 * The text of the Your cards list: the name screen readers give a card's Delete button, and the question asked before a
 * card is deleted.
 * @type {Readonly<{deleteButton: function(string): string, deleteQuestion: function(string): string}>}
 */
export const CARD_LIST_TEXT = Object.freeze({
	deleteButton: (label) => `Delete ${label}`,
	deleteQuestion: (label) => `“${label}”, its photos and all the squares you have completed will be deleted. This cannot be undone.`,
});

/**
 * The choices in the Make a card form's Grid size list, and the hints under the lists for an ordinary grid and a preset.
 * listCentreGoalHint takes the place of the centre square's hint when the free square is not on offer.
 * @type {Readonly<{gridHints: {centreGoal: string, goalLists: string, gridSize: string}, gridSize: function(number): string,
 *     listCentreGoalHint: string, presetHints: {centreGoal: string, goalLists: string, gridSize: string}}>}
 */
export const CARD_OPTION_TEXT = Object.freeze({
	gridHints: {
		centreGoal: 'Any Model is the free square, an easy win. For a harder card, choose another goal. Each other goal list you tick adds one.',
		goalLists: 'Choose where the goals come from. Choose more than one list to mix them.',
		gridSize: 'A larger grid is a bigger challenge. Its squares are small on a phone, so tap one to read its goal in full size.',
	},
	gridSize: (size) => `${size} by ${size} (${size * size} squares)`,
	listCentreGoalHint: 'Each goal list you ticked offers one goal for the centre.',
	presetHints: {
		centreGoal: 'This is part of the preset card you chose in Grid size.',
		goalLists: 'A preset card has its own goals, so these lists are not used.',
		gridSize: 'This is a 5 by 5 preset card. Its goals are always in the same squares, and its year and centre square cannot be changed here.',
	},
});

/**
 * The line under the card's title: how to use the card, or why it can no longer be changed (FR-46).
 * @type {Readonly<{hint: string, locked: function(number): string}>}
 */
export const CARD_TEXT = Object.freeze({
	hint: 'Choose a square to mark it complete.',
	locked: (year) => `${year} has ended, so this card is locked. To change it, choose Keep it editable in Settings.`,
});

/**
 * The messages shown when a completion date cannot be used, by the problem readCompletionDate gives.
 * @type {Readonly<{future: string, missing: string, tooEarly: string}>}
 */
export const DATE_ERRORS = Object.freeze({
	future: 'Choose today or an earlier date.',
	missing: 'Enter a full date, with the day, month and year.',
	tooEarly: 'Check the year. It must be 2000 or later.',
});

/**
 * The messages shown when a card cannot be downloaded as an image, or the image leaves something out.
 * @type {Readonly<{failed: string, missingPictures: string}>}
 */
export const DOWNLOAD_ERRORS = Object.freeze({
	failed: 'The picture of your card could not be made. Close some other tabs or apps to free up memory, then try again.',
	missingPictures: 'At least one of your photos, or your watermark, could not be opened, so it was left out of the picture.',
});

/**
 * The text shown while a card is downloaded as an image, and the title its blank version is named after.
 * @type {Readonly<{blankTitle: function(string): string, making: string, needsTap: function(string): string,
 *     ready: function(string): string, sharing: string}>}
 */
export const DOWNLOAD_TEXT = Object.freeze({
	blankTitle: (title) => `${title} blank`,
	making: 'Making your picture…',
	needsTap: (fileName) => `Your picture is ready: ${fileName}. Tap Save picture, then choose Save Image to put it in Photos.`,
	ready: (fileName) => `Your picture is ready: ${fileName}`,
	sharing: 'Your picture is ready. To put it in Photos, choose Save Image.',
});

/**
 * The messages shown when a goal cannot be used, by the problem readGoal gives.
 * @type {Readonly<{missing: string, tooLong: string}>}
 */
export const GOAL_ERRORS = Object.freeze({
	missing: 'Enter a goal for this square.',
	tooLong: `Keep the goal to ${GOAL_MAX_LENGTH} characters or fewer.`,
});

/**
 * The messages shown under the fields of the goal list dialogs, by field and then by problem: the codes
 * readGoalListFields gives for a list being made or changed, and none for an export with no list ticked.
 * @type {Readonly<Object<string, Object<string, function({goal: (string|undefined)}): string>>>}
 */
export const GOAL_LIST_ERRORS = Object.freeze({
	exported: { none: () => 'Choose at least one list.' },
	goals: {
		missing: () => 'Enter at least one goal.',
		tooLong: ({ goal }) => `“${goal}” is too long. Keep each goal to ${GOAL_MAX_LENGTH} characters or fewer.`,
		tooMany: () => `Keep the list to ${LIST_MAX_GOALS} goals or fewer.`,
	},
	name: {
		missing: () => 'Enter a name for your list.',
		taken: () => 'You already have a list with this name. Choose another name.',
		tooLong: () => `Keep the name to ${LIST_NAME_MAX_LENGTH} characters or fewer.`,
	},
});

/**
 * The messages shown when a change to the goal lists cannot be saved, by the code changeGoalLists gives.
 * @type {Readonly<{failed: string, full: string, newerVersion: string}>}
 */
export const GOAL_LIST_SAVE_ERRORS = Object.freeze({
	failed: 'Your goal lists could not be saved. Check that your browser allows this site to store data, then try again.',
	full: 'Your goal lists could not be saved because there is no room left for them. Delete a list you no longer need, then try again.',
	newerVersion: 'Your goal lists were saved by a newer version of Hobby Bingo, so nothing was changed. To update the app, reload the page while you are online, wait a few seconds and reload it again. Then try again.',
});

/**
 * The messages shown under the user's goal lists when they cannot be changed, exported or imported: every
 * GOAL_LIST_SAVE_ERRORS message, the reasons readGoalListFile gives, and one for a file that will not open.
 * @type {Readonly<Object<string, string>>}
 */
export const GOAL_LIST_FILE_ERRORS = Object.freeze({
	...GOAL_LIST_SAVE_ERRORS,
	'damaged': 'This goal lists file is damaged, so nothing was changed. Export the lists again and import the new file.',
	'newer-version': 'This goal lists file was made by a newer version of Hobby Bingo, so nothing was changed. To update the app, reload the page while you are online, wait a few seconds and reload it again. Then try again.',
	'no-lists': 'This file holds no goal lists, so nothing was changed.',
	'not-goal-lists': 'This is not a Hobby Bingo goal lists file, so nothing was changed. Choose a file that Export lists made.',
	'unreadable': 'This file could not be opened, so nothing was changed. Choose it again.',
});

/**
 * The text of the user's own goal lists and their dialogs. goalCount says how long a list is, and whether it is too short
 * to fill a 5x5 card by itself. imported says what an import did, and replaceQuestion is given the list's name in the app
 * and in the file.
 * @type {Readonly<{changeButton: function(string): string, changeHeading: string, deleteButton: function(string): string,
 *     deleteQuestion: function(string): string, exported: function(string): string,
 *     goalCount: function(number, boolean): string, imported: function({added: number, left: number, replaced: number}): string,
 *     newHeading: string, replaceQuestion: function(string, string): string, viewButton: function(string): string}>}
 */
export const GOAL_LIST_TEXT = Object.freeze({
	changeButton: (name) => `Change ${name}`,
	changeHeading: 'Change goal list',
	deleteButton: (name) => `Delete ${name}`,
	deleteQuestion: (name) => `“${name}” will be deleted. Cards you have made from it keep their goals. This cannot be undone.`,
	exported: (fileName) => `Your goal lists file is ready: ${fileName}`,
	goalCount: (count, isTooShort) => `${count} ${count === 1 ? 'goal' : 'goals'}${isTooShort ? ', too few to fill a card by itself' : ''}`,
	imported: ({ added, left, replaced }) => `Import finished. Lists added: ${added}. Replaced: ${replaced}. Left as they were: ${left}.`,
	newHeading: 'New goal list',
	replaceQuestion: (savedName, importedName) => `You already have “${savedName}”, and the one in the file${importedName === savedName ? '' : `, called “${importedName}”,`} is different. If you replace it, the name and goals you have now are lost. Cards you have made from it keep their goals. This cannot be undone.`,
	viewButton: (name) => `Show the goals in ${name}`,
});

/**
 * The messages shown when a card or a change to it cannot be saved: by the code saveErrorCode gives, and one for a
 * card that locked because its year ended while it was open.
 * @type {Readonly<{changed: string, failed: string, full: string, locked: string, missing: string}>}
 */
export const SAVE_ERRORS = Object.freeze({
	changed: 'This could not be saved because the square has been changed in another tab or window. Reload the page to see it.',
	failed: 'This could not be saved. Check that your browser allows this site to store data, then try again.',
	full: 'This could not be saved because there is no room left on your device. Free up some space, then try again.',
	locked: 'This could not be saved because the card\'s year has ended, so it is locked.',
	missing: 'This could not be saved because the card has been deleted, perhaps in another tab. Reload the page to see your other cards.',
});

/**
 * The messages shown when a card file cannot be exported or imported: every SAVE_ERRORS message, the reasons
 * readDataFile and cardToImport give, one for a card whose photos cannot be opened for export, one for any other
 * export failure, and one for a file that will not open.
 * @type {Readonly<Object<string, string>>}
 */
export const CARD_FILE_ERRORS = Object.freeze({
	...SAVE_ERRORS,
	'damaged': 'This card file is damaged, so nothing was changed. Export the card again and import the new file.',
	'exportFailed': 'Your card file could not be made. Close some other tabs or apps to free up memory, then try again.',
	'missingPhotos': 'At least one of your photos, or your watermark, could not be opened, so the card file was not made. Reload the page, then try again.',
	'newer-version': 'This card file was made by a newer version of Hobby Bingo, so nothing was changed. To update the app, reload the page while you are online, wait a few seconds and reload it again. Then try again.',
	'no-card': 'This card file holds no card, so nothing was changed.',
	'not-hobby-bingo': 'This is not a Hobby Bingo card file, so nothing was changed. Choose a file that Export card made.',
	'unreadable': 'This file could not be opened, so nothing was changed. Choose it again.',
});

/**
 * The messages shown when a settings file cannot be imported: by the reason readSettingsFile gives, and for a file
 * that will not open or settings that cannot be saved.
 * @type {Readonly<Object<string, string>>}
 */
export const SETTINGS_FILE_ERRORS = Object.freeze({
	'damaged': 'This settings file is damaged, so nothing was changed. Export your settings again and import the new file.',
	'newer-version': 'This settings file was made by a newer version of Hobby Bingo, so nothing was changed. To update the app, reload the page while you are online, wait a few seconds and reload it again. Then try again.',
	'not-settings': 'This is not a Hobby Bingo settings file, so nothing was changed. Choose the file that Export settings made.',
	'saveFailed': 'Your settings could not be saved, so nothing was changed. Check that your browser allows this site to store data, then try again.',
	'unreadable': 'This file could not be opened, so nothing was changed. Choose it again.',
});

/**
 * The messages the settings show once a settings file has been exported or imported.
 * @type {Readonly<{exported: function(string): string, imported: string}>}
 */
export const SETTINGS_TEXT = Object.freeze({
	exported: (fileName) => `Your settings file is ready: ${fileName}`,
	imported: 'Your settings have been imported.',
});

/**
 * The messages shown when a square cannot be marked complete: every SAVE_ERRORS message, and one for a photo that will
 * not open.
 * @type {Readonly<Object<string, string>>}
 */
export const SQUARE_ERRORS = Object.freeze({
	...SAVE_ERRORS,
	unreadable: 'This photo could not be opened. Choose another one, such as a JPEG.',
});

/**
 * The text shown on and about a square, and in the steps that change it. The dates are already written out for the user
 * to read. moveTarget names a square in the list a photo can move to, swap asks before a photo changes places with the
 * photo or cross on another square, and undo asks before a square with a photo or a cross is made to do again.
 * @type {Readonly<{addPhoto: string, changePhoto: string, completedLabel: string, completedOn: function(string): string,
 *     datedByPhoto: function(string): string, datedToday: function(string): string, keepsDate: function(string): string,
 *     moveTarget: function({column: number, goal: string, isComplete: boolean, row: number}): string, openingPhoto: string,
 *     ownGoal: string, swap: function(string, boolean): string, undo: function(boolean): string}>}
 */
export const SQUARE_TEXT = Object.freeze({
	addPhoto: 'Add a photo',
	changePhoto: 'Change photo',
	// Screen readers read this between the square's goal and its date.
	completedLabel: 'Completed ',
	completedOn: (date) => `Completed ${date}`,
	datedByPhoto: (date) => `This square will be dated ${date}, the day the photo was taken.`,
	datedToday: (date) => `This square will be dated today, ${date}.`,
	keepsDate: (date) => `This square keeps its date, ${date}.`,
	moveTarget: ({ column, goal, isComplete, row }) => `${goal} (row ${row}, column ${column}${isComplete ? ', complete' : ''})`,
	openingPhoto: 'Opening your photo…',
	ownGoal: 'Write my own goal',
	swap: (goal, hasPhoto) => `“${goal}” is already complete. Swap the two squares? Its ${hasPhoto ? 'photo' : 'cross'} and date will move to this square.`,
	undo: (hasPhoto) => (hasPhoto
		? 'Undo this square? It will be unfinished again, and its photo and date will be deleted from your card. This cannot be undone.'
		: 'Undo this square? It will be unfinished again, and its cross and date will be removed.'),
});

/**
 * The text of the form's button that puts the chosen image on the card, without and with a watermark there already.
 * @type {Readonly<{add: string, change: string}>}
 */
export const WATERMARK_BUTTONS = Object.freeze({
	add: 'Add watermark',
	change: 'Change watermark',
});

/**
 * The messages shown when an image cannot be used as a watermark: every SAVE_ERRORS message, the codes readWatermark
 * gives, and one for when no image has been chosen.
 * @type {Readonly<Object<string, string>>}
 */
export const WATERMARK_ERRORS = Object.freeze({
	...SAVE_ERRORS,
	noImage: 'Choose an image first.',
	unreadable: 'This image could not be opened. Choose another one.',
	wrongType: 'Choose a JPEG, PNG or WebP image.',
});

/**
 * The messages shown under the Make a card form's fields, by field and then by the problem code readCardDetails or
 * readWatermark gives. A message that needs facts about the problem is a function that is given them.
 * @type {Readonly<Object<string, Object<string, (string|function(object): string)>>>}
 */
export const CARD_DETAIL_ERRORS = Object.freeze({
	goalLists: {
		none: 'Choose at least one goal list.',
		tooFew: ({ canFill, moreGoals, squareCount }) => `The lists you chose can fill only ${canFill} of the card's ${squareCount} squares. Choose another list as well, or add at least ${moreGoals} more ${moreGoals === 1 ? 'goal' : 'goals'} to a list of your own.`,
	},
	name: { tooLong: `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.` },
	title: {
		missing: 'Enter a title for your card.',
		tooLong: `Keep the title to ${TITLE_MAX_LENGTH} characters or fewer.`,
	},
	watermark: WATERMARK_ERRORS,
	year: { notOffered: 'Choose one of the years in the list.' },
});

/**
 * The text beside each slider in the Adjust the watermark dialog, which screen readers also give as the slider's value.
 * @type {Readonly<{percentage: function(number): string}>}
 */
export const WATERMARK_LOOK_TEXT = Object.freeze({
	percentage: (value) => `${value}%`,
});
