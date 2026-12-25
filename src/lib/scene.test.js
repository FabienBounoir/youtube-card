import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMERAS, createCamera } from './camera.js';
import {
	countAt,
	countCues,
	countRange,
	countTiming,
	nextMilestone,
	odometer,
	parseCount
} from './counter.js';
import { mix, synthesize } from './sound.js';

test('milestones and ranges', () => {
	assert.deepEqual(
		['159 k', '1.2 M', '3 Md', '567', '0', undefined].map(parseCount),
		[159000, 1200000, 3e9, 567, 0, 0]
	);
	assert.deepEqual(
		[159000, 949000, 100000, 7, 0].map(nextMilestone),
		[200000, 1000000, 100000, 7, 1]
	);
	assert.deepEqual(countRange({}, '100 k'), { from: 99000, to: 100000 });
	assert.deepEqual(countRange({ countFrom: 0, countTo: 1000 }, '5 k'), { from: 0, to: 1000 });
	assert.deepEqual(countRange({ countFrom: null, countTo: null }, '159 k'), {
		from: 159000,
		to: 200000
	});
});

test('the count goes from one end to the other', () => {
	const range = { from: 99_000, to: 100_000 };
	const { start, end, length } = countTiming('slow');
	assert.equal(countAt(range, 'slow', start), range.from);
	assert.equal(countAt(range, 'slow', end), range.to);
	assert.ok(countCues('slow').every(({ time }) => time >= start && time <= end && time < length));
});

test('the wheels turn like those of a counter', () => {
	const read = (/** @type {number} */ value, /** @type {number} */ wheels) =>
		odometer(value, wheels)
			.map(({ digit }) => digit)
			.join('');
	assert.equal(read(100000, 6), '100000');
	assert.equal(read(99123.4, 6), '099123');
	assert.deepEqual(
		odometer(99.5, 3).map(({ roll }) => roll),
		[0.5, 0.5, 0.5]
	);
	assert.deepEqual(
		odometer(95.5, 3).map(({ shown }) => shown),
		[0, 1, 1]
	);
	assert.ok(odometer(200000, 6).every(({ roll }) => roll === 0));
});

for (const mode of CAMERAS)
	test(`camera ${mode}: never shows past the page, and starts on all of it`, () => {
		const film = createCamera(mode, 640, 360);
		for (let time = 0; time < 6000; time += 16) {
			const { x, y, zoom, roll } = film({
				time,
				elapsed: time ? 16 : 0,
				hand: { x: 900 - time / 5, y: 500 },
				focus: time < 4000 ? { x: 620, y: 350, width: 80 } : null,
				hit: 1000
			});
			if (!time) assert.deepEqual([x, y, zoom], [320, 180, 1]);
			assert.ok(zoom >= 1 && zoom < 2.2);
			// the four corners of the picture, on the page
			const lean = (-roll * Math.PI) / 180;
			for (const [cx, cy] of [
				[-320, -180],
				[320, -180],
				[-320, 180],
				[320, 180]
			]) {
				const px = x + (cx * Math.cos(lean) - cy * Math.sin(lean)) / zoom;
				const py = y + (cx * Math.sin(lean) + cy * Math.cos(lean)) / zoom;
				assert.ok(px > -0.01 && px < 640.01 && py > -0.01 && py < 360.01, `${time}: ${px} ${py}`);
			}
		}
	});

test('sounds are audible, never saturate, and fade out', () => {
	for (const kind of /** @type {import('./sound.js').Sound[]} */ ([
		'press',
		'release',
		'key',
		'pop',
		'bell',
		'drop',
		'whoosh',
		'tick',
		'win'
	])) {
		const samples = synthesize(kind, 3);
		const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
		assert.ok(peak > 0.02 && peak < 0.9, `${kind}: ${peak}`);
		assert.ok(Math.abs(samples[samples.length - 1]) < 0.01, `${kind} is cut`);
		assert.ok(
			mix(
				[
					{ kind, time: 0 },
					{ kind, time: 5 }
				],
				1
			).every((s) => Math.abs(s) < 1)
		);
	}
});
