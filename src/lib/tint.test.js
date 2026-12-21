import assert from 'node:assert/strict';
import test from 'node:test';
import { mainHue } from './tint.js';

/** @param {[number, number, number, number][]} colours [r, g, b, how many pixels] */
const picture = (colours) =>
	colours.flatMap(([r, g, b, n]) => Array(n).fill([r, g, b, 255]).flat());
const near = (/** @type {number | null} */ a, /** @type {number} */ b) =>
	assert.ok(a !== null && Math.abs(((a - b + 540) % 360) - 180) < 4, `${a} != ${b}`);

test('the main colour wins, not the average', () => {
	// 60% blue and 40% orange would average to a purple found nowhere in the picture
	near(
		mainHue(
			picture([
				[30, 90, 255, 60],
				[240, 140, 60, 40]
			])
		),
		224
	);
});

test('grey, white and black are left out', () => {
	near(
		mainHue(
			picture([
				[255, 255, 255, 80],
				[0, 0, 0, 10],
				[220, 30, 30, 10]
			])
		),
		0
	);
	assert.equal(
		mainHue(
			picture([
				[128, 128, 128, 50],
				[255, 255, 255, 50]
			])
		),
		null
	);
});

test('reds on both sides of 0° are one colour', () => {
	near(
		mainHue(
			picture([
				[255, 0, 20, 50],
				[255, 20, 0, 50]
			])
		),
		0
	);
});
