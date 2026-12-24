import { createContext, destroyContext, domToCanvas } from 'modern-screenshot';
import { CURSOR, perform } from './perform.js';

export const FPS = 60;
const SCALE = 3; // the frame is 640x360, so the video is 1920x1080

// Copying every CSS property of every particle makes a frame several times slower.
// A property used by a new animated card has to be listed here to show up in its video.
const STYLES = [
	...[
		'display',
		'position',
		'top',
		'right',
		'bottom',
		'left',
		'z-index',
		'isolation',
		'visibility'
	],
	...['box-sizing', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height'],
	...['margin-top', 'margin-right', 'margin-bottom', 'margin-left'],
	...['padding-top', 'padding-right', 'padding-bottom', 'padding-left'],
	...['flex-direction', 'flex-grow', 'flex-shrink', 'flex-basis', 'row-gap', 'column-gap'],
	...['align-items', 'align-self', 'justify-content', 'justify-items', 'justify-self'],
	...['grid-template-columns', 'grid-template-rows', 'grid-row-start', 'grid-column-start'],
	...['grid-row-end', 'grid-column-end', 'overflow-x', 'overflow-y', 'text-overflow', 'object-fit'],
	...['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width'],
	...['border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'],
	...['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'],
	...['border-top-left-radius', 'border-top-right-radius'],
	...['border-bottom-left-radius', 'border-bottom-right-radius'],
	...['background-color', 'background-image', 'color', 'opacity', 'appearance'],
	...['fill', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap'],
	...['transform', 'transform-origin', 'translate', 'rotate', 'scale'],
	...['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing'],
	...['text-transform', 'text-align', 'white-space', 'overflow-wrap', 'filter', 'order']
];

/**
 * Google Fonts splits each font by alphabet: keep only the files the page really loaded.
 * @param {string[]} rules
 */
const usedFonts = (rules) => {
	const normalize = (/** @type {string} */ range) => range.replace(/\s/g, '').toUpperCase();
	const loaded = new Set(
		[...document.fonts]
			.filter((face) => face.status === 'loaded')
			.map((face) => normalize(face.unicodeRange))
	);
	return [...new Set(rules)]
		.filter((rule) => {
			const range = rule.match(/unicode-range:([^;}]+)/i)?.[1];
			return !range || loaded.has(normalize(range));
		})
		.join('\n');
};

export const canRecord = () => typeof VideoEncoder !== 'undefined';

/**
 * Opens an MP4 that takes the canvas as it is at each addFrame().
 * @param {HTMLCanvasElement} canvas
 */
export const openVideo = async (canvas) => {
	const { BufferTarget, CanvasSource, Mp4OutputFormat, Output } = await import('mediabunny');
	const output = new Output({
		format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
		target: new BufferTarget()
	});
	const source = new CanvasSource(canvas, { codec: 'avc', bitrate: 16_000_000 });
	output.addVideoTrack(source, { frameRate: FPS });
	await output.start();

	let frames = 0;
	return {
		addFrame: () => source.add(frames++ / FPS, 1 / FPS),
		finish: async () => {
			await output.finalize();
			return new Blob([/** @type {ArrayBuffer} */ (output.target.buffer)], { type: 'video/mp4' });
		},
		cancel: async () => {
			if (output.state !== 'finalized') await output.cancel().catch(() => {});
		}
	};
};

/**
 * Options to turn a card into a picture of its real size.
 * @param {HTMLElement} node
 * @param {number} scale
 * @returns {import('modern-screenshot').Options}
 */
export const cardOptions = (node, scale) => ({
	width: node.offsetWidth,
	height: node.offsetHeight,
	scale,
	// controls that sit on the card
	filter: (el) => /** @type {HTMLElement} */ (el).dataset?.ui === undefined,
	onCloneNode: (clone) => {
		for (const el of /** @type {HTMLElement} */ (clone).querySelectorAll('*')) {
			const { style } = /** @type {HTMLElement} */ (el);
			if (!style) continue;
			const isClamped = !!Number(style.webkitLineClamp);
			// Chrome reports "flow-root" for clamped text; copied as is, it loses the final "…".
			if (isClamped) style.display = '-webkit-box';
			// Letters can be a hair wider once drawn larger: without slack, a title that just fits
			// goes to the next line, where it is hidden.
			if (isClamped || style.textOverflow === 'ellipsis') {
				style.width = `${parseFloat(style.width || style.inlineSize) + 2}px`;
			}
			// the frame shown while the pointer is over an editable title
			if (el.hasAttribute('contenteditable')) {
				style.outline = 'none';
				style.borderColor = style.backgroundColor = 'transparent';
			}
		}
	}
});

/**
 * Writes the scene of a like or subscribe card, or of a whole page, to an MP4. Every frame is computed at its exact
 * time instead of filmed, so the result is smooth however slow the computer is.
 * This only sees CSS animations: one driven by JavaScript timers would run ahead.
 * @param {HTMLElement} frame
 * @param {boolean} showCursor
 * @param {'bottom-right' | 'bottom-left' | 'top'} side where the hand comes from
 * @param {(seconds: number) => void} onProgress seconds of video written so far
 * @param {string} [pace] of the typing
 * @returns {Promise<Blob>}
 */
export const recordAnimation = async (frame, showCursor, side, onProgress, pace) => {
	const canvas = document.createElement('canvas');
	canvas.width = frame.offsetWidth * SCALE;
	canvas.height = frame.offsetHeight * SCALE;
	const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
	const hand = new Path2D(CURSOR.hand);
	const fingers = new Path2D(CURSOR.fingers);

	const video = await openVideo(canvas);

	// Looking up the web fonts is by far the slowest part, so the first frame does it for the others.
	let fonts = '';
	/** @type {HTMLCanvasElement} */
	let card;
	const drawCard = async () => {
		const context = await createContext(frame, {
			width: frame.offsetWidth,
			height: frame.offsetHeight,
			scale: SCALE,
			backgroundColor: '#00ff00',
			autoDestruct: false,
			includeStyleProperties: STYLES,
			...(fonts && { font: { cssText: fonts } })
		});
		try {
			card = await domToCanvas(context);
			fonts ||= usedFonts([...context.fontCssTexts.values()]);
		} finally {
			destroyContext(context);
		}
	};

	let time = 0;
	let frames = 0;
	let lastPress = 0;
	let stale = true;
	/** @type {Map<Animation, { start: number, end: number }>} */
	const animations = new Map();

	// Stop the animations a click has just started, to move them frame by frame.
	const holdNewAnimations = () => {
		for (const animation of frame.getAnimations({ subtree: true })) {
			if (animations.has(animation)) continue;
			animation.pause();
			const length = Number(animation.effect?.getComputedTiming().endTime) || 0;
			animations.set(animation, { start: time, end: time + length });
		}
		stale = true;
	};

	const nextFrame = async (/** @type {import('./perform.js').Cursor} */ { x, y, tilt, press }) => {
		let moving = false;
		for (const [animation, { start, end }] of animations) {
			// one more frame than its length, to show where it ends
			if (time > end + 1000 / FPS) continue;
			animation.currentTime = time - start;
			moving = true;
		}
		// Drawing the card is slow, and most of the time only the cursor moves.
		if (stale || moving || press > lastPress) await drawCard();
		stale = false;
		lastPress = press;

		pen.resetTransform();
		pen.drawImage(card, 0, 0, canvas.width, canvas.height);
		if (showCursor) {
			const size = (CURSOR.size / CURSOR.box) * SCALE * (1 - 0.15 * press);
			pen.translate(x * SCALE, y * SCALE);
			pen.rotate((tilt * Math.PI) / 180);
			pen.scale(size, size);
			pen.translate(-CURSOR.tip.x, -CURSOR.tip.y);
			pen.lineJoin = pen.lineCap = 'round';
			pen.lineWidth = CURSOR.stroke;
			pen.strokeStyle = '#000';
			pen.fillStyle = '#fff';
			pen.fill(hand);
			pen.stroke(hand);
			pen.stroke(fingers);
		}
		await video.addFrame();
		time = (++frames / FPS) * 1000;
		onProgress(time / 1000);
		return time;
	};

	try {
		await perform(frame, nextFrame, holdNewAnimations, side, pace);
		return await video.finish();
	} catch (error) {
		await video.cancel();
		throw error;
	} finally {
		for (const animation of animations.keys()) animation.finish();
	}
};
