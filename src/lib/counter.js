// The subscriber count that climbs to a milestone.
import { PACES } from './timeline.js';

const UNITS = /** @type {Record<string, number>} */ ({ k: 1e3, M: 1e6, Md: 1e9 });

/** "159 k" -> 159000 @param {string | undefined} text @returns {number} 0 when there is none */
export const parseCount = (text) => {
	const [, number, unit] = text?.match(/^([\d.]+)\s*(Md|M|k)?$/) ?? [];
	return Math.round(Number(number ?? 0) * (UNITS[unit] ?? 1));
};

/**
 * The count to celebrate next: 159000 -> 200000, and 100000 for a channel that has just reached it.
 * @param {number} count
 */
export const nextMilestone = (count) => {
	const step = 10 ** Math.floor(Math.log10(Math.max(1, count)));
	return Math.ceil(Math.max(1, count) / step) * step;
};

/**
 * Where the count starts and ends: what the visitor typed, or else what the channel has.
 * @param {any} config
 * @param {string | undefined} subscribers
 */
export const countRange = (config, subscribers) => {
	const now = parseCount(subscribers) || 99_000;
	const valid = (/** @type {unknown} */ n) =>
		typeof n === 'number' && n >= 0 ? Math.min(Math.round(n), 9_999_999_999) : null;
	const to = valid(config.countTo) ?? nextMilestone(now);
	return { from: valid(config.countFrom) ?? (now < to ? now : Math.floor(to * 0.99)), to };
};

/** Fast, then slower and slower, to make the last ones wait. @param {number} t */
const ease = (t) => 1 - (1 - t) ** 4;

/** In ms: when it starts to climb, when it gets there, and the end. @param {string} pace */
export const countTiming = (pace) => {
	const start = 500;
	const end = start + 3200 * (PACES[/** @type {keyof typeof PACES} */ (pace)] ?? 1);
	return { start, end, length: end + 2200 };
};

/** @param {{ from: number, to: number }} range @param {string} pace @param {number} time */
export const countAt = ({ from, to }, pace, time) => {
	const { start, end } = countTiming(pace);
	return from + (to - from) * ease(Math.min(1, Math.max(0, (time - start) / (end - start))));
};

/** The ticks of the count, closer when it is faster, then the arrival. @param {string} pace */
export const countCues = (pace) => {
	const { start, end } = countTiming(pace);
	const ticks = 26;
	return [
		...Array.from({ length: ticks }, (_, i) => ({
			kind: 'tick',
			time: start + (end - start) * (1 - (1 - i / ticks) ** (1 / 4))
		})),
		{ kind: 'win', time: end }
	];
};

/**
 * The wheels of a mechanical counter, from left to right. A wheel turns while all those on its right
 * go from 9 to 0.
 * @param {number} value
 * @param {number} wheels
 * @returns {{ digit: number, next: number, roll: number, shown: number }[]}
 *   roll: from 0, on digit, to 1, on next; shown: 0 for a wheel the number does not need yet
 */
export const odometer = (value, wheels) =>
	Array.from({ length: wheels }, (_, i) => {
		const size = 10 ** (wheels - 1 - i);
		const turns = Math.floor(value / size);
		const roll = Math.max(0, (value % size) - (size - 1));
		return {
			digit: turns % 10,
			next: (turns + 1) % 10,
			roll,
			shown: turns > 0 || size === 1 ? 1 : roll
		};
	});
