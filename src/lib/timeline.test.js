import assert from 'node:assert/strict';
import test from 'node:test';
import {
	keystrokes,
	MOTION_NAMES,
	PACES,
	poseAt,
	rainLines,
	rainTiming,
	totalLength
} from './timeline.js';

for (const motion of MOTION_NAMES)
	test(`${motion}: the card starts and ends out of sight, and rests in between`, () => {
		const near = (/** @type {number} */ a, /** @type {number} */ b) =>
			assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
		for (const seconds of [1, 4]) {
			const end = totalLength(seconds);
			for (const time of [0, end]) {
				const { x, y, scale } = poseAt(motion, time, seconds, 3);
				assert.ok(Math.abs(x) > 0.999 || Math.abs(y) > 0.999 || scale < 1e-9, `seen at ${time}`);
			}
			for (const time of [1000, 1000 + seconds * 1000]) {
				const { x, y, rotate, scale, stretch } = poseAt(motion, time, seconds, 3);
				near(x, 0);
				near(y, 0);
				near(rotate, 0);
				near(stretch, 0);
				near(scale, 1);
			}
		}
		assert.deepEqual(poseAt(motion, 0, 4, 3).parts, [0, 0, 0]);
		assert.deepEqual(poseAt(motion, 2000, 4, 3).parts, [1, 1, 1]);
	});

test('the paces change the length, and the card can stay', () => {
	assert.ok(
		totalLength(2, { pace: 'slow' }) > totalLength(2) &&
			totalLength(2) > totalLength(2, { pace: 'fast' })
	);
	for (const pace of /** @type {(keyof typeof PACES)[]} */ (Object.keys(PACES))) {
		const end = totalLength(2, { pace, exit: false });
		const { x, y, scale } = poseAt('bounce', end, 2, 0, { pace, exit: false });
		assert.deepEqual([x, y, scale], [0, 0, 1]);
		assert.ok(Math.abs(poseAt('bounce', totalLength(2, { pace }), 2, 0, { pace }).y) > 0.999);
	}
});

test('typing goes through whole characters, up to the full text, in a bounded time', () => {
	const length = (/** @type {{ delay: number }[]} */ keys) =>
		keys.reduce((sum, { delay }) => sum + delay, 0);
	assert.deepEqual(
		keystrokes('Né 👨‍👩‍👧!').map(({ text }) => text),
		['N', 'Né', 'Né ', 'Né 👨‍👩‍👧', 'Né 👨‍👩‍👧!']
	);
	assert.deepEqual(keystrokes(''), []);
	assert.ok(keystrokes('hello, you').every(({ delay }) => delay > 0));
	assert.ok(length(keystrokes('hello', 'slow')) > length(keystrokes('hello', 'fast')));
	assert.ok(length(keystrokes('a'.repeat(280))) <= 7001);
});

test('a rain lets every comment land, then leave before the end', () => {
	assert.deepEqual(rainLines(' one\n\n two \n'), ['one', 'two']);
	assert.equal(rainLines('x\n'.repeat(20)).length, 8);
	const { falls, leaves, length } = rainTiming(5, 2, true);
	assert.ok(leaves[0] >= falls[4] + 650 + 2000 && length > leaves[4] + 450);
	const stays = rainTiming(5, 2, false);
	assert.ok(stays.leaves.every((time) => time > stays.length));
});
