import assert from 'node:assert/strict';
import test from 'node:test';
import { nameFor, newSeed } from './anon.js';

test('a seed always gives the same handle', () => {
	assert.equal(nameFor('abc'), nameFor('abc'));
	assert.match(nameFor(newSeed()), /^@[A-Z][a-z]+[A-Z][a-z]+\d{1,2}$/);
	const names = new Set(Array.from({ length: 200 }, () => nameFor(newSeed())));
	assert.ok(names.size > 150, `only ${names.size} different names`);
});
