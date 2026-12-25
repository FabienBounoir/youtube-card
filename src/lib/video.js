const YOUTUBE_URL =
	/(?:https?:\/\/)?(?:(?:(?:www\.|m\.)?youtube\.com|music\.youtube\.com)\/(?:shorts\/|live\/|watch\?v=|v\/|e(?:mbed)?\/|[^\/\n\s]+\/\S+\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;

/** @param {string | undefined | null} url */
export const findVideoId = (url) => url?.match(YOUTUBE_URL)?.[1] ?? null;

/**
 * The link behind a comment's date on YouTube: watch?v=...&lc=COMMENT
 * @param {string | undefined | null} url
 */
export const findCommentId = (url) => url?.match(/[?&]lc=([\w.-]+)/)?.[1] ?? null;

/**
 * "@handle", "UC..." (channel id) or an old /c/ or /user/ name
 * @param {string | undefined | null} url
 */
export const findChannel = (url) => {
	const match = url?.match(
		/youtube\.com\/(?:(@[^/?#\s]+)|channel\/(UC[\w-]{22})|(?:c|user)\/([^/?#\s]+))/
	);
	const channel = match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
	try {
		return channel && decodeURIComponent(channel);
	} catch {
		return channel;
	}
};

/**
 * Two links with the same key show the same card.
 * @param {string | undefined | null} url
 */
export const cardKey = (url) => `${findVideoId(url)} ${findCommentId(url)} ${findChannel(url)}`;

/**
 * Non-ASCII characters are written as \uXXXX: btoa() throws on them, and links
 * shared before this change still decode the same way.
 * @param {object} config
 */
export const encodeConfig = (config) =>
	btoa(
		JSON.stringify(config).replace(
			/[^\x00-\x7f]/g,
			(c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
		)
	);

/**
 * @param {string | null} encoded
 * @returns {Record<string, any> | null} null when the link is missing or damaged
 */
export const decodeConfig = (encoded) => {
	try {
		const value = JSON.parse(atob(encoded || ''));
		return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
	} catch {
		return null;
	}
};

/**
 * 567 -> "9:27", 3905 -> "1:05:05"
 * @param {number} totalSeconds
 */
export const formatDuration = (totalSeconds) => {
	const s = Math.floor(totalSeconds || 0);
	const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
	const hours = Math.floor(s / 3600);
	const minutes = Math.floor(s / 60) % 60;
	return hours ? `${hours}:${pad(minutes)}:${pad(s % 60)}` : `${minutes}:${pad(s % 60)}`;
};

/**
 * Beside the card, the scenes some styles have, which fill the picture: a page of YouTube, a search
 * that finds the channel, a count that climbs, the next video to watch, a rain of comments.
 * @type {Record<string, string[]>}
 */
export const LAYOUTS = {
	subscribe: ['card', 'page', 'search', 'counter'],
	likes: ['card', 'page', 'next'],
	comment: ['card', 'page', 'rain']
};

/** @param {any} config @returns {string} */
export const layoutOf = ({ style, layout }) => (LAYOUTS[style]?.includes(layout) ? layout : 'card');

/** @param {any} config */
export const isPageLayout = (config) => layoutOf(config) !== 'card';

/** Three times smaller than the video. @param {any} config @returns {[number, number]} */
export const pageSize = (config) => (config.pageFormat === '9:16' ? [360, 640] : [640, 360]);
