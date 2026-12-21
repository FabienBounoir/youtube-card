import { writable } from 'svelte/store';

export const COFFEE_URL = 'https://www.buymeacoffee.com/bouns';

const DAY = 24 * 3600 * 1000;
const FIRST_AFTER = 3; // cards exported before asking for the first time
const PAUSE = { shown: 30 * DAY, declined: 90 * DAY, clicked: 180 * DAY };

/** The message of the export that just succeeded while the prompt is open, else null. */
export const coffeePrompt = writable(/** @type {string | null} */ (null));

const read = () => {
	try {
		const saved = JSON.parse(localStorage.getItem('coffee') || '{}');
		return { exports: Number(saved?.exports) || 0, notBefore: Number(saved?.notBefore) || 0 };
	} catch {
		return { exports: 0, notBefore: 0 };
	}
};

/**
 * @param {{ exports: number, notBefore: number }} state
 * @returns {boolean} false when it could not be saved
 */
const write = (state) => {
	try {
		localStorage.setItem('coffee', JSON.stringify(state));
		return true;
	} catch {
		return false;
	}
};

/** @param {keyof typeof PAUSE} reason */
const pause = (reason) => write({ ...read(), notBefore: Date.now() + PAUSE[reason] });

/**
 * Call after each successful export.
 * @param {string} message
 * @returns {boolean} true when the prompt opened, and shows the message itself
 */
export const askForCoffee = (message) => {
	const state = read();
	state.exports += 1;
	// Without storage we could not remember a refusal, so never ask.
	if (!write(state) || state.exports < FIRST_AFTER || Date.now() < state.notBefore) return false;
	pause('shown');
	coffeePrompt.set(message);
	return true;
};

/** @param {'declined' | 'clicked'} answer */
export const answerCoffee = (answer) => {
	pause(answer);
	coffeePrompt.set(null);
};
