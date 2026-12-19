import assert from 'node:assert/strict';
import test from 'node:test';
import { answerCoffee, askForCoffee } from './coffee.js';

test('asks rarely, and respects the answer', (t) => {
	const DAY = 24 * 3600 * 1000;
	const saved = new Map();
	globalThis.localStorage = /** @type {any} */ ({
		getItem: (/** @type {string} */ k) => saved.get(k) ?? null,
		setItem: (/** @type {string} */ k, /** @type {string} */ v) => saved.set(k, v)
	});
	t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });

	assert.deepEqual(
		[1, 2, 3, 4].map(() => askForCoffee('')),
		[false, false, true, false]
	);
	t.mock.timers.tick(31 * DAY);
	assert.equal(askForCoffee(''), true);

	answerCoffee('declined');
	t.mock.timers.tick(89 * DAY);
	assert.equal(askForCoffee(''), false);
	t.mock.timers.tick(2 * DAY);
	assert.equal(askForCoffee(''), true);

	answerCoffee('clicked');
	t.mock.timers.tick(179 * DAY);
	assert.equal(askForCoffee(''), false);

	globalThis.localStorage = /** @type {any} */ ({
		getItem: () => JSON.stringify({ exports: 50 }),
		setItem: () => {
			throw new Error('blocked');
		}
	});
	assert.equal(askForCoffee(''), false);
});
