import { domToCanvas } from 'modern-screenshot';
import { cardOptions, FPS, openVideo } from './record.js';
import { poseAt, totalLength } from './timeline.js';

const GREEN = '#00ff00';
// A thumbnail to replace is green in a picture, but blue in a video, where green is all around: each
// one can be keyed without the other.
const BLUE = '#0000ff';
const PART_SHIFT = 16; // px a part climbs while it appears

/**
 * motion: see MOTION_NAMES; size: share of the frame's height the card takes at most;
 * place: where it rests
 * @typedef {import('./timeline.js').Timing & {
 *   motion: string, seconds: number, size?: number, place?: 'center' | 'bottom-left' | 'bottom-right'
 * }} Scene
 */

/**
 * An animated card is smaller than in a picture, to leave it room to come in, bounce and leave.
 * @param {HTMLElement} card
 * @param {number} width of the frame, like height
 * @param {number} height
 * @param {number} size
 * @returns {number} scale of the card
 */
const fitIn = (card, width, height, size = 0.66) =>
	Math.min(1, (size * 1.21 * width) / card.offsetWidth, (size * height) / card.offsetHeight);

/**
 * Where the middle of a card of this size rests in the frame, and how far it travels to leave it
 * on each side, tilted corners included.
 * @param {Scene['place']} place
 * @param {number} frameWidth
 * @param {number} frameHeight
 * @param {number} width of the card, like height
 * @param {number} height
 */
const layout = (place, frameWidth, frameHeight, width, height) => {
	const margin = Math.min(frameWidth, frameHeight) * 0.07;
	const x =
		place === 'bottom-left'
			? margin + width / 2
			: place === 'bottom-right'
				? frameWidth - margin - width / 2
				: frameWidth / 2;
	const y = place && place !== 'center' ? frameHeight - margin - height / 2 : frameHeight / 2;
	return {
		x,
		y,
		right: frameWidth - x + width / 2 + height * 0.1,
		left: x + width / 2 + height * 0.1,
		down: frameHeight - y + height / 2 + width * 0.1,
		up: y + height / 2 + width * 0.1
	};
};

/**
 * @param {{ x: number, y: number }} pose
 * @param {ReturnType<typeof layout>} spot
 */
const shift = (pose, spot) => ({
	x: pose.x * (pose.x > 0 ? spot.right : spot.left),
	y: pose.y * (pose.y > 0 ? spot.down : spot.up)
});

/** @param {HTMLElement} card */
const partsOf = (card) => /** @type {HTMLElement[]} */ ([...card.querySelectorAll('[data-part]')]);

/**
 * Plays the animation on the real card, inside its frame.
 * @param {HTMLElement} card
 * @param {HTMLElement} frame
 * @param {Scene} options
 */
export const previewAnimation = (card, frame, options) =>
	new Promise((resolve) => {
		const parts = partsOf(card);
		const length = totalLength(options.seconds, options);
		const cardBox = card.getBoundingClientRect();
		const frameBox = frame.getBoundingClientRect();
		const scale = cardBox.width / card.offsetWidth;
		const shrink = fitIn(card, frameBox.width, frameBox.height, options.size) / scale;
		const spot = layout(
			options.place,
			frameBox.width,
			frameBox.height,
			cardBox.width * shrink,
			cardBox.height * shrink
		);
		// from where the card is now to where it rests, in its own pixels
		const rest = {
			x: (frameBox.left + spot.x - (cardBox.left + cardBox.width / 2)) / scale,
			y: (frameBox.top + spot.y - (cardBox.top + cardBox.height / 2)) / scale
		};
		/** @type {number | undefined} */
		let start;

		card.style.transition = 'none';
		card.style.setProperty('--key', BLUE);
		const step = (/** @type {number} */ now) => {
			start ??= now;
			const time = now - start;
			// The card is gone when another style or video was picked meanwhile.
			if (time >= length || !card.isConnected) {
				for (const el of [card, ...parts]) el.style.transform = el.style.opacity = '';
				// Apply the line above now, or the card's own transition would slide it back into place.
				card.getBoundingClientRect();
				card.style.transition = '';
				card.style.removeProperty('--key');
				resolve(undefined);
				return;
			}
			const pose = poseAt(options.motion, time, options.seconds, parts.length, options);
			const away = shift(pose, spot);
			card.style.transform = `translate(${rest.x + away.x / scale}px, ${rest.y + away.y / scale}px) rotate(${pose.rotate}deg) scale(${pose.scale * shrink * (1 - 0.7 * pose.stretch)}, ${pose.scale * shrink * (1 + pose.stretch)})`;
			parts.forEach((part, i) => {
				part.style.opacity = String(pose.parts[i]);
				part.style.transform = `translateY(${(1 - pose.parts[i]) * PART_SHIFT}px)`;
			});
			requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	});

/**
 * The card is drawn once as a picture, then moved: unlike a page redrawn for every frame, it takes
 * a few seconds whatever the card.
 * @param {HTMLElement} card
 * @param {HTMLElement | null} scene the picture around the card; a green screen without it
 * @param {Scene} options
 * @param {(progress: number) => void} onProgress between 0 and 1
 * @returns {Promise<Blob>}
 */
export const animateCard = async (card, scene, options, onProgress) => {
	const width = scene?.offsetWidth ?? 640;
	const height = scene?.offsetHeight ?? 360;
	const pixels = 1080 / Math.min(width, height);

	const scale = fitIn(card, width, height, options.size) * pixels;
	const w = card.offsetWidth * scale;
	const h = card.offsetHeight * scale;

	card.style.setProperty('--key', BLUE);
	const picture = await domToCanvas(card, cardOptions(card, scale)).finally(() =>
		card.style.removeProperty('--key')
	);
	const backdrop =
		scene &&
		(await domToCanvas(scene, {
			...cardOptions(scene, pixels),
			filter: (node) => !(/** @type {HTMLElement} */ (node).classList?.contains('holder'))
		}));

	const cardBox = card.getBoundingClientRect();
	const toPixels = w / cardBox.width;
	const parts = partsOf(card).map((part) => {
		const box = part.getBoundingClientRect();
		// Two pixels more on each side: the edge of a picture is blurred over its neighbours.
		return {
			x: Math.floor((box.left - cardBox.left) * toPixels) - 2,
			y: Math.floor((box.top - cardBox.top) * toPixels) - 2,
			w: Math.ceil(box.width * toPixels) + 4,
			h: Math.ceil(box.height * toPixels) + 4
		};
	});
	const background = getComputedStyle(card).backgroundColor;

	const canvas = document.createElement('canvas');
	canvas.width = width * pixels;
	canvas.height = height * pixels;
	const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
	const spot = layout(options.place, canvas.width, canvas.height, w, h);

	const draw = (/** @type {number} */ time) => {
		const pose = poseAt(options.motion, time, options.seconds, parts.length, options);
		const away = shift(pose, spot);
		pen.resetTransform();
		pen.globalAlpha = 1;
		pen.fillStyle = GREEN;
		pen.fillRect(0, 0, canvas.width, canvas.height);
		if (backdrop) pen.drawImage(backdrop, 0, 0, canvas.width, canvas.height);

		pen.translate(Math.round(spot.x + away.x), Math.round(spot.y + away.y));
		pen.rotate((pose.rotate * Math.PI) / 180);
		pen.scale(pose.scale * (1 - 0.7 * pose.stretch), pose.scale * (1 + pose.stretch));
		pen.translate(-w / 2, -h / 2);
		pen.drawImage(picture, 0, 0);

		if (pose.parts.every((shown) => shown === 1)) return;
		// Parts sit on the card's plain background: wipe them all, then draw each one where it is now.
		pen.fillStyle = background;
		for (const part of parts) pen.fillRect(part.x, part.y, part.w, part.h);
		parts.forEach((part, i) => {
			if (part.w <= 4 || part.h <= 4) return;
			const shown = pose.parts[i];
			const shift = (1 - shown) * PART_SHIFT * scale;
			pen.globalAlpha = shown;
			pen.drawImage(
				picture,
				part.x,
				part.y,
				part.w,
				part.h,
				part.x,
				part.y + shift,
				part.w,
				part.h
			);
		});
	};

	const video = await openVideo(canvas);
	try {
		const frames = Math.round((totalLength(options.seconds, options) / 1000) * FPS);
		for (let i = 0; i <= frames; i++) {
			draw((i / FPS) * 1000);
			await video.addFrame();
			onProgress(i / frames);
		}
		return await video.finish();
	} catch (error) {
		await video.cancel();
		throw error;
	}
};
