/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        card-painter.js
 * Description: Draws a card on a canvas, to look as it does on the page.
 *
 * This file is part of Hobby Bingo.
 */

import { formatCardTitle } from '../card/card-details.js';
import { displayDate } from '../settings/date-display.js';
import { needsGoalOutline, watermarkLookOf, watermarkOpacity } from '../watermark/watermark-look.js';
import {
	containBox, CORNER_RADIUS, CROSS_OPACITY, CROSS_WIDTH, INNER_CORNER_RADIUS, layoutCard, OUTLINE_DIRECTIONS, OUTLINE_WIDTH, photoBox,
} from './card-image-layout.js';

/**
 * The colours and fonts a card is drawn in.
 * @typedef {object} ImageTheme
 * @property {Object<string, string>} colours - The colours: accent, accentText, background, border, muted, surface and text.
 * @property {string} fontFamily - The fonts, as CSS writes them.
 */

/**
 * Draws cards on one canvas, in one theme.
 */
export class CardPainter {
	#canvasEl;
	#colours;
	#context;
	#fontFamily;

	/**
	 * Gets a canvas ready to draw on.
	 * @param {HTMLCanvasElement} canvasEl - The canvas.
	 * @param {ImageTheme} theme - The colours and fonts.
	 */
	constructor(canvasEl, { colours, fontFamily }) {
		this.#canvasEl = canvasEl;
		this.#colours = colours;
		this.#context = canvasEl.getContext('2d');
		this.#fontFamily = fontFamily;
	}

	/**
	 * Draws a card, making the canvas the right size for it. Like the page, it draws all the squares, then the watermark
	 * over them, then what the squares hold.
	 * @param {import('../card/card-format.js').Card} card - The card.
	 * @param {Map<string, import('../photo/photo-image.js').OpenedImage>} photos - The card's photos and watermark, by ID.
	 */
	drawCard(card, photos) {
		const layout = this.#layOut(card);
		const look = watermarkLookOf(card);
		const watermark = photos.get(card.watermarkPhotoId);

		// Changing a canvas's size also clears its settings, so this comes before anything is drawn.
		this.#canvasEl.height = layout.height;
		this.#canvasEl.width = layout.width;
		this.#context.imageSmoothingQuality = 'high';
		this.#context.textBaseline = 'middle';

		this.#fillBox({ height: layout.height, left: 0, top: 0, width: layout.width }, this.#colours.background);
		this.#drawText(layout.title, this.#colours.accent, { align: 'left', weight: 'bold' });

		if (layout.name) {
			this.#drawText(layout.name, this.#colours.muted, { align: 'left' });
		}

		layout.squares.forEach(({ box, inner }) => {
			this.#fillBox(box, this.#colours.border, CORNER_RADIUS);
			this.#fillBox(inner, this.#colours.surface, INNER_CORNER_RADIUS);
		});

		if (watermark) {
			this.#context.globalAlpha = watermarkOpacity(look);
			this.#drawImage(watermark.imageEl, containBox(watermark.size, layout.watermarkBox));
			this.#context.globalAlpha = 1;
		}

		const isOutlined = Boolean(watermark) && needsGoalOutline(look);

		layout.squares.forEach((placed, index) => this.#drawContents(placed, card.squares[index], { isOutlined, photos }));
	}

	/**
	 * Draws what a square holds, in the order the page stacks it: cross, goal, photo and date banner.
	 * @param {import('./card-image-layout.js').PlacedSquare} placed - Where everything in the square goes.
	 * @param {import('../card/card-format.js').Square} square - The square.
	 * @param {object} card - What the squares share.
	 * @param {boolean} card.isOutlined - Whether every goal is outlined, as over a solid watermark.
	 * @param {Map<string, import('../photo/photo-image.js').OpenedImage>} card.photos - The card's photos, by ID.
	 */
	#drawContents(placed, { completedOn, photoId }, { isOutlined, photos }) {
		const isCrossed = completedOn && !photoId;
		const photo = photos.get(photoId);

		this.#context.save();
		this.#tracePath(placed.inner, INNER_CORNER_RADIUS);
		this.#context.clip();

		if (isCrossed) {
			this.#drawCross(placed.inner);
		}

		if (isCrossed || isOutlined) {
			this.#drawOutline(placed.goal);
		}

		this.#drawText(placed.goal, this.#colours.text);

		if (placed.banner && photo) {
			// The space beside a photo kept whole has the square's own colour, which hides the goal and watermark (FR-21).
			this.#fillBox(placed.inner, this.#colours.surface);
			this.#drawImage(photo.imageEl, photoBox(placed, photo.size));
		}

		if (placed.banner) {
			this.#fillBox(placed.banner.box, this.#colours.accent);
			this.#drawText(placed.banner.date, this.#colours.accentText);
		}

		this.#context.restore();
	}

	/**
	 * Draws a cross from corner to corner. Both lines are one shape, so the middle is no darker than the rest.
	 * @param {import('./card-image-layout.js').Box} box - The space to cross.
	 */
	#drawCross({ height, left, top, width }) {
		this.#context.beginPath();
		this.#context.moveTo(left, top);
		this.#context.lineTo(left + width, top + height);
		this.#context.moveTo(left, top + height);
		this.#context.lineTo(left + width, top);
		this.#context.globalAlpha = CROSS_OPACITY;
		this.#context.lineCap = 'square';
		this.#context.lineWidth = CROSS_WIDTH;
		this.#context.strokeStyle = this.#colours.accent;
		this.#context.stroke();
		this.#context.globalAlpha = 1;
	}

	/**
	 * Draws a whole image.
	 * @param {HTMLImageElement|HTMLCanvasElement} imageEl - The image.
	 * @param {import('./card-image-layout.js').Box} box - Where to draw it.
	 */
	#drawImage(imageEl, { height, left, top, width }) {
		this.#context.drawImage(imageEl, left, top, width, height);
	}

	/**
	 * Draws the outline that keeps a goal readable over a cross and a watermark, in the square's own colour.
	 * @param {import('./card-image-layout.js').PlacedText} goal - The goal.
	 */
	#drawOutline({ fontSize, lines }) {
		OUTLINE_DIRECTIONS.forEach(([right, down]) => {
			const moved = lines.map(({ text, x, y }) => ({ text, x: x + (right * OUTLINE_WIDTH), y: y + (down * OUTLINE_WIDTH) }));

			this.#drawText({ fontSize, lines: moved }, this.#colours.surface);
		});
	}

	/**
	 * Draws some text.
	 * @param {import('./card-image-layout.js').PlacedText} placed - The text and where it goes.
	 * @param {string} colour - Its colour.
	 * @param {object} [style] - How it looks.
	 * @param {CanvasTextAlign} [style.align] - Which part of each line its x is: the middle unless given.
	 * @param {string} [style.weight] - The font weight.
	 */
	#drawText({ fontSize, lines }, colour, { align = 'center', weight } = {}) {
		this.#context.fillStyle = colour;
		this.#context.textAlign = align;
		this.#setFont(fontSize, weight);
		lines.forEach(({ text, x, y }) => this.#context.fillText(text, x, y));
	}

	/**
	 * Fills a space with a colour.
	 * @param {import('./card-image-layout.js').Box} box - The space.
	 * @param {string} colour - The colour.
	 * @param {number} [radius] - How round its corners are.
	 */
	#fillBox(box, colour, radius = 0) {
		this.#tracePath(box, radius);
		this.#context.fillStyle = colour;
		this.#context.fill();
	}

	/**
	 * Works out where everything on a card goes.
	 * @param {import('../card/card-format.js').Card} card - The card.
	 * @returns {import('./card-image-layout.js').CardLayout} The layout.
	 */
	#layOut(card) {
		const squares = card.squares.map(({ completedOn, goal }) => ({ dateText: completedOn ? displayDate(completedOn) : null, goal }));
		const measureIn = (weight) => (text, fontSize) => {
			this.#setFont(fontSize, weight);

			return this.#context.measureText(text).width;
		};

		return layoutCard({
			name: card.name,
			squares,
			title: formatCardTitle(card),
			watermarkSize: watermarkLookOf(card).size,
		}, { heading: measureIn('bold'), text: measureIn() });
	}

	/**
	 * Chooses the font for the next text drawn or measured.
	 * @param {number} fontSize - The size in pixels.
	 * @param {string} [weight] - The weight.
	 */
	#setFont(fontSize, weight = 'normal') {
		this.#context.font = `${weight} ${fontSize}px ${this.#fontFamily}`;
	}

	/**
	 * Starts a path round a space, to fill it or keep drawing inside it.
	 * @param {import('./card-image-layout.js').Box} box - The space.
	 * @param {number} radius - How round its corners are.
	 */
	#tracePath({ height, left, top, width }, radius) {
		this.#context.beginPath();
		this.#context.roundRect(left, top, width, height, radius);
	}
}
