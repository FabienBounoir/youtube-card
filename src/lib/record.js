import { tick } from 'svelte';
import { createContext, destroyContext, domToCanvas } from 'modern-screenshot';

const FPS = 60;
const SCALE = 3; // the frame is 640x360, so the video is 1920x1080
const IDLE = 500; // ms before the click
const HOLD = 700; // ms after the last movement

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
	...['text-transform', 'text-align', 'white-space']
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
 * Clicks the card's button and writes the animation to an MP4. Every frame is computed at its
 * exact time instead of filmed, so the result is smooth however slow the computer is.
 * This only sees CSS animations: one driven by JavaScript timers would run ahead.
 * @param {HTMLElement} frame
 * @param {(progress: number) => void} onProgress between 0 and 1
 * @returns {Promise<Blob>}
 */
export const recordAnimation = async (frame, onProgress) => {
	const { BufferTarget, CanvasSource, Mp4OutputFormat, Output } = await import('mediabunny');

	const button = /** @type {HTMLButtonElement} */ (frame.querySelector('button'));
	if (button.getAttribute('aria-pressed') === 'true') button.click();
	await tick();

	const canvas = document.createElement('canvas');
	canvas.width = frame.offsetWidth * SCALE;
	canvas.height = frame.offsetHeight * SCALE;
	const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));

	const output = new Output({
		format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
		target: new BufferTarget()
	});
	const source = new CanvasSource(canvas, { codec: 'avc', bitrate: 16_000_000 });
	output.addVideoTrack(source, { frameRate: FPS });
	await output.start();

	let frames = 0;
	const addFrame = () => source.add(frames++ / FPS, 1 / FPS);

	// Looking up the web fonts is by far the slowest part, so the first frame does it for the others.
	let fonts = '';
	const draw = async () => {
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
			pen.drawImage(await domToCanvas(context), 0, 0, canvas.width, canvas.height);
			fonts ||= usedFonts([...context.fontCssTexts.values()]);
		} finally {
			destroyContext(context);
		}
	};

	/** @type {Animation[]} */
	let animations = [];
	try {
		await draw();
		for (let i = 0; i < (IDLE / 1000) * FPS; i++) await addFrame();

		button.click();
		await tick();
		animations = frame.getAnimations({ subtree: true });
		animations.forEach((animation) => animation.pause());
		const length = Math.max(
			0,
			...animations.map((animation) => Number(animation.effect?.getComputedTiming().endTime) || 0)
		);

		const moving = Math.ceil((length / 1000) * FPS) + 1;
		for (let i = 0; i < moving; i++) {
			animations.forEach((animation) => (animation.currentTime = (i / FPS) * 1000));
			await draw();
			await addFrame();
			onProgress((i + 1) / moving);
		}
		for (let i = 0; i < (HOLD / 1000) * FPS; i++) await addFrame();

		await output.finalize();
	} catch (error) {
		if (output.state !== 'finalized') await output.cancel().catch(() => {});
		throw error;
	} finally {
		animations.forEach((animation) => animation.finish());
	}

	return new Blob([/** @type {ArrayBuffer} */ (output.target.buffer)], { type: 'video/mp4' });
};
