import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTION_NAMES, poseAt, totalLength } from './timeline.js';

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
