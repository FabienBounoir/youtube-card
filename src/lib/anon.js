// A made-up viewer, for comments shown without their author.
const FIRST = [
	'Pixel',
	'Neon',
	'Cosmic',
	'Turbo',
	'Lucky',
	'Sunny',
	'Fuzzy',
	'Crispy',
	'Mellow',
	'Rapid',
	'Silent',
	'Happy',
	'Velvet',
	'Atomic',
	'Golden',
	'Chill'
];
const SECOND = [
	'Panda',
	'Fox',
	'Otter',
	'Koala',
	'Llama',
	'Owl',
	'Penguin',
	'Beaver',
	'Falcon',
	'Hedgehog',
	'Raccoon',
	'Kitten',
	'Walrus',
	'Gecko',
	'Moose',
	'Lynx'
];

/** @param {string} seed */
const hash = (seed) => [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export const newSeed = () => Math.random().toString(36).slice(2, 10);

/**
 * The same seed always gives the same name, like the same avatar.
 * @param {string} seed
 */
export const nameFor = (seed) => {
	const h = hash(seed);
	return `@${FIRST[h % FIRST.length]}${SECOND[(h >>> 4) % SECOND.length]}${(h >>> 8) % 100}`;
};

/**
 * Drawn styles from DiceBear that may be used anywhere, videos included, without naming their author:
 * CC0, or "free for personal and commercial use" for avataaars and bottts.
 * "initial" is YouTube's own default: a letter on a colour, drawn by the card itself.
 */
export const AVATAR_STYLES = [
	'initial',
	'avataaars',
	'open-peeps',
	'lorelei',
	'pixel-art',
	'bottts',
	'thumbs',
	'notionists'
];

const BACKGROUNDS = 'ffd5dc,c0aede,d1d4f9,b6e3f4,ffdfbf';

/**
 * @param {string} style
 * @param {string} seed
 */
export const avatarUrl = (style, seed) =>
	`https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${BACKGROUNDS}`;

// the colours YouTube gives to accounts without a picture
const INITIAL_COLOURS = [
	'#7b1fa2',
	'#5e35b1',
	'#1e88e5',
	'#00897b',
	'#43a047',
	'#f4511e',
	'#c0ca33',
	'#d81b60',
	'#6d4c41',
	'#039be5'
];

/** @param {string} seed */
export const initialColour = (seed) => INITIAL_COLOURS[hash(seed) % INITIAL_COLOURS.length];

/** @type {Map<string, Promise<string | null>>} */
const avatars = new Map();

/**
 * A drawn face from DiceBear, kept as a data: address, which the exports can read.
 * @param {string} seed
 * @param {string} style one of AVATAR_STYLES
 * @returns {Promise<string | null>} null for "initial", or when the service cannot be reached
 */
export const avatarFor = (seed, style = 'avataaars') => {
	if (style === 'initial' || !AVATAR_STYLES.includes(style)) return Promise.resolve(null);
	const key = `${style} ${seed}`;
	if (!avatars.has(key)) {
		avatars.set(
			key,
			fetch(avatarUrl(style, seed))
				.then((response) => (response.ok ? response.text() : Promise.reject()))
				.then((svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
				.catch(() => {
					avatars.delete(key); // try again next time
					return null;
				})
		);
	}
	return /** @type {Promise<string | null>} */ (avatars.get(key));
};
