// The motion of an animated card, as plain numbers: the preview and the video both read it.
const ENTER = 750;
const EXIT = 450;
const BEFORE = 250; // empty screen, easier to cut
const AFTER = 250;
const PART_DELAY = 110;
const PART_LENGTH = 420;

/** @param {number} t */
const clamp = (t) => Math.min(1, Math.max(0, t));
/** @param {number} t */
const easeOut = (t) => 1 - (1 - t) ** 3;
/** Goes a little past the end, then settles. @param {number} t */
const overshoot = (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;

/** Part of the entrance a dropped card spends in the air; the rest absorbs the shock. */
const FALL = 0.38;
/** The shock after a fall: swings once or twice, quickly damped. @param {number} t */
const shock = (t) => Math.exp(-4.5 * t) * Math.sin(t * 3 * Math.PI) * (1 - t);

/**
 * Each one takes how far the entrance and the exit are, from 0 to 1.
 * x: -1 just out on the left, 0 in place, 1 just out on the right; y: -1 above, 1 below
 * stretch: above 0 taller and thinner, below 0 squashed
 * @typedef {{ x: number, y: number, rotate: number, scale: number, stretch?: number }} Place
 * @type {Record<string, (enter: number, exit: number) => Place>}
 */
const MOTIONS = {
	// comes up from below and settles
	bounce: (enter, exit) => ({
		x: 0,
		y: 1 - overshoot(enter) + (1 - overshoot(1 - exit)),
		rotate: 6 * (1 - easeOut(enter)) - 5 * exit ** 2,
		scale: 0.86 + 0.14 * easeOut(enter) - 0.1 * exit ** 2
	}),
	// crosses the screen, from right to left
	slide: (enter, exit) => ({
		x: (1 - enter) ** 4 - exit ** 3,
		y: 0,
		rotate: 2.5 * (1 - enter) ** 3 - 2.5 * exit ** 2,
		scale: 1
	}),
	// grows on the spot
	pop: (enter, exit) => ({
		x: 0,
		y: 0,
		rotate: -10 * (1 - easeOut(enter)) + 8 * exit ** 2,
		scale: Math.max(0, overshoot(enter) * overshoot(1 - exit))
	}),
	// falls with all its weight, takes the shock, then is pulled back up
	drop: (enter, exit) => {
		const air = clamp(enter / FALL);
		const landed = clamp((enter - FALL) / (1 - FALL));
		const speed = landed ? 0 : air;
		return {
			x: 0,
			y: air ** 2 - 1 + 0.1 * shock(landed) - (1 - overshoot(1 - exit)),
			rotate: -7 * (1 - air) - 4 * shock(landed) + 4 * exit ** 2,
			scale: 1,
			stretch: 0.07 * speed ** 2 - 0.13 * shock(landed) + 0.06 * exit ** 2
		};
	}
};

export const MOTION_NAMES = Object.keys(MOTIONS);

/** How long each step takes, compared with normal. */
export const PACES = { slow: 1.5, normal: 1, fast: 0.65 };

/**
 * @typedef {{ pace?: keyof typeof PACES, exit?: boolean }} Timing
 *   exit: false leaves the card on screen at the end, to be cut while editing
 */

/**
 * @param {number} seconds how long the card stays, between its entrance and its exit
 * @param {Timing} [timing]
 * @returns {number} whole length, in ms
 */
export const totalLength = (seconds, { pace = 'normal', exit = true } = {}) =>
	BEFORE + (PACES[pace] ?? 1) * (ENTER + (exit ? EXIT : 0)) + seconds * 1000 + AFTER;

/**
 * @param {string} motion one of MOTION_NAMES
 * @param {number} time in ms
 * @param {number} seconds
 * @param {number} partCount
 * @param {Timing} [timing]
 */
export const poseAt = (motion, time, seconds, partCount, { pace = 'normal', exit = true } = {}) => {
	const k = PACES[pace] ?? 1;
	const t = time - BEFORE;
	const enter = clamp(t / (ENTER * k));
	const leave = exit ? clamp((t - ENTER * k - seconds * 1000) / (EXIT * k)) : 0;
	return {
		stretch: 0,
		...(MOTIONS[motion] ?? MOTIONS.bounce)(enter, leave),
		// 0 hidden, 1 in place: logo, title, then figures
		parts: Array.from({ length: partCount }, (_, i) =>
			easeOut(clamp((t - k * (ENTER * 0.5 + i * PART_DELAY)) / (PART_LENGTH * k)))
		)
	};
};

const LONGEST_TYPING = 7000; // ms: a long text is typed faster rather than for ever

/**
 * A text typed by hand: what the field shows after each key, and the time before the next one.
 * Uneven, but always in the same way, so that the video is the preview.
 * @param {string} text
 * @param {string} [pace] one of PACES
 * @returns {{ text: string, delay: number }[]}
 */
export const keystrokes = (text, pace = 'normal') => {
	let typed = '';
	// whole characters: an emoji or an accent must not show up in halves
	const keys = [...new Intl.Segmenter().segment(text)].map(({ segment }, i) => {
		typed += segment;
		const pause = /[.,;:!?\n]/.test(segment) ? 150 : segment === ' ' ? 30 : 0;
		return { text: typed, delay: 65 + 30 * Math.sin(i * 2.4) + pause };
	});
	const total = keys.reduce((sum, { delay }) => sum + delay, 0);
	const k =
		Math.min(1, LONGEST_TYPING / total) * (PACES[/** @type {keyof typeof PACES} */ (pace)] ?? 1);
	return keys.map((key) => ({ ...key, delay: key.delay * k }));
};

const DROP_EVERY = 480; // ms between two comments that fall
const FALL_LENGTH = 650; // like the animations of Page.svelte
const LEAVE_EVERY = 70;
const LEAVE_LENGTH = 450;

/** The comments of a rain, one per line. @param {string} text */
export const rainLines = (text) =>
	text
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean)
		.slice(0, 8);

/**
 * When each comment of a rain falls and leaves, in ms, and how long it all lasts.
 * @param {number} count
 * @param {number} seconds they stay once they are all there
 * @param {boolean} exit false leaves them on screen
 */
export const rainTiming = (count, seconds, exit) => {
	const landed = BEFORE + (count - 1) * DROP_EVERY + FALL_LENGTH;
	const end = landed + seconds * 1000;
	return {
		falls: Array.from({ length: count }, (_, i) => BEFORE + i * DROP_EVERY),
		leaves: Array.from({ length: count }, (_, i) => (exit ? end + i * LEAVE_EVERY : 1e7)),
		length: exit ? end + (count - 1) * LEAVE_EVERY + LEAVE_LENGTH + AFTER : end
	};
};
