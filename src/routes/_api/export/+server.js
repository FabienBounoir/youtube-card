import { error } from '@sveltejs/kit';
import { findChannel, findCommentId, findVideoId } from '$lib/video';

// Anyone can call this address: only known values get through, and free text is cut and escaped.
/** @type {Record<string, { label: string, color: number }>} */
const ACTIONS = {
	download: { label: '🖼️ Image téléchargée', color: 0x3ea6ff },
	copy: { label: '📋 Image copiée', color: 0xffc800 },
	video: { label: '🎬 Vidéo MP4 téléchargée', color: 0xff0033 }
};

/** @type {Record<string, string>} */
const STYLES = {
	computer: 'Ordinateur',
	mobile: 'Mobile',
	comment: 'Commentaire',
	channel: 'Chaîne',
	likes: 'J’aime',
	subscribe: 'S’abonner'
};

/** @type {Record<string, string>} */
const MOTIONS = { bounce: 'Rebond', slide: 'Glisse', pop: 'Pop', drop: 'Chute' };
/** @type {Record<string, string>} */
const LAYOUTS = {
	page: 'Page YouTube',
	search: 'Recherche',
	counter: 'Compteur',
	next: 'À voir ensuite',
	rain: 'Pluie'
};
const SCENES = ['16:9', '1:1', '9:16'];

/**
 * @param {unknown} value
 * @param {number} length
 */
const text = (value, length) =>
	typeof value === 'string'
		? value
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, length)
				.replace(/[\\`*_~|[\]()<>#@:]/g, '\\$&')
		: '';

/** @param {string | null} url */
const linkTo = (url) => {
	const videoId = findVideoId(url);
	if (videoId) {
		const commentId = findCommentId(url);
		return `https://www.youtube.com/watch?v=${videoId}${commentId ? `&lc=${commentId}` : ''}`;
	}
	const channel = findChannel(url);
	if (!channel) return null;
	const path = channel.startsWith('@') ? '@' : channel.startsWith('UC') ? 'channel/' : 'user/';
	return `https://www.youtube.com/${path}${encodeURIComponent(channel.replace(/^@/, ''))}`;
};

/** @type {import('./$types').RequestHandler} */
export const POST = async ({ request, url: page }) => {
	if (request.headers.get('origin') !== page.origin) return error(403, 'Wrong origin');

	const body = await request.json().catch(() => null);
	const action = Object.hasOwn(ACTIONS, body?.action) && ACTIONS[body.action];
	const style = Object.hasOwn(STYLES, body?.style) && STYLES[body.style];
	if (!action || !style) return error(400, 'Unknown export');

	const webhook = import.meta.env.VITE_STATISTICS;
	if (!webhook) return new Response(null, { status: 204 });

	const source = typeof body.url === 'string' ? body.url.slice(0, 500) : null;
	const link = linkTo(source);
	const videoId = findVideoId(source);
	const title = text(body.title, 200) || 'Sans titre';
	const fields = [
		['Carte', style],
		['Chaîne', text(body.channel, 100)],
		['Présentation', Object.hasOwn(LAYOUTS, body.layout) ? LAYOUTS[body.layout] : ''],
		['Format', body.format === '9:16' ? '9:16' : ''],
		['Fond', SCENES.includes(body.scene) ? body.scene : ''],
		['Animation', Object.hasOwn(MOTIONS, body.motion) ? MOTIONS[body.motion] : '']
	];

	try {
		// Waited for: once the answer is sent, the server may be stopped.
		const response = await fetch(webhook, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			signal: AbortSignal.timeout(5000),
			body: JSON.stringify({
				username: 'Exports',
				allowed_mentions: { parse: [] },
				embeds: [
					{
						title: action.label,
						description: link ? `[${title}](${link})` : `${title} (carte de démo)`,
						color: action.color,
						fields: fields
							.filter(([, value]) => value)
							.map(([name, value]) => ({ name, value, inline: true })),
						...(videoId && {
							thumbnail: { url: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` }
						}),
						// Discord shows it in the reader's own time zone
						timestamp: new Date().toISOString()
					}
				]
			})
		});
		if (!response.ok) console.error(`Export statistics: HTTP ${response.status}`);
	} catch (cause) {
		console.error('Export statistics:', cause instanceof Error ? cause.name : cause);
	}
	return new Response(null, { status: 204 });
};
