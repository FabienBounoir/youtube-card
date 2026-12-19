// node --test src/lib/
import assert from 'node:assert/strict';
import test from 'node:test';
import {
	cardKey,
	decodeConfig,
	encodeConfig,
	findChannel,
	findCommentId,
	findVideoId,
	formatDuration
} from './video.js';

test('findVideoId', () => {
	for (const url of [
		'https://www.youtube.com/watch?v=jNQXAC9IVRw&t=134',
		'https://youtu.be/jNQXAC9IVRw?si=abc',
		'https://youtube.com/shorts/jNQXAC9IVRw',
		'https://www.youtube.com/live/jNQXAC9IVRw'
	])
		assert.equal(findVideoId(url), 'jNQXAC9IVRw');
	assert.equal(findVideoId('https://example.com'), null);
	assert.equal(findVideoId(undefined), null);
});

test('comment links', () => {
	const link = 'https://www.youtube.com/watch?v=jNQXAC9IVRw&lc=Ugz_a-B4AaABAg.9x&t=3';
	assert.equal(findCommentId(link), 'Ugz_a-B4AaABAg.9x');
	assert.equal(findVideoId(link), 'jNQXAC9IVRw');
	assert.equal(
		findVideoId('https://www.youtube.com/watch?lc=Ugz4AaABAg&v=jNQXAC9IVRw'),
		'jNQXAC9IVRw'
	);
	assert.equal(findCommentId('https://youtu.be/jNQXAC9IVRw'), null);
	assert.notEqual(cardKey(link), cardKey('https://youtu.be/jNQXAC9IVRw'));
	assert.equal(cardKey('https://youtu.be/jNQXAC9IVRw?t=1'), cardKey('youtu.be/jNQXAC9IVRw'));
});

test('channel links', () => {
	const id = 'UC4QobU6STFB0P71PMvOGN5A';
	assert.equal(findChannel('https://www.youtube.com/@BastiUi/videos?x=1'), '@BastiUi');
	assert.equal(findChannel(`https://youtube.com/channel/${id}/about`), id);
	assert.equal(findChannel('https://www.youtube.com/user/jawed'), 'jawed');
	assert.equal(findChannel('https://www.youtube.com/@%C3%A9t%C3%A9'), '@été');
	assert.equal(findChannel('https://www.youtube.com/watch?v=jNQXAC9IVRw&ab_channel=jawed'), null);
	assert.equal(findVideoId('https://www.youtube.com/@BastiUi/videos'), null);
	assert.equal(findVideoId(`https://youtube.com/channel/${id}`), null);
	assert.notEqual(cardKey('youtube.com/@a'), cardKey('youtube.com/@b'));
});

test('shared config', () => {
	const config = { customTitle: 'Été 🎬 – “top”', size: 2 };
	assert.deepEqual(decodeConfig(encodeConfig(config)), config);
	assert.deepEqual(decodeConfig(btoa(JSON.stringify({ customTitle: 'Été' }))), {
		customTitle: 'Été'
	});
	assert.equal(decodeConfig('%%%'), null);
	assert.equal(decodeConfig(null), null);
});

test('formatDuration', () => {
	assert.equal(formatDuration(567), '9:27');
	assert.equal(formatDuration(3905), '1:05:05');
	assert.equal(formatDuration(90000), '25:00:00');
	assert.equal(formatDuration(0), '0:00');
});
