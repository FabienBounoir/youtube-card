// How the picture is framed while the hand plays the scene of a page.

/** still: the whole page, all along; the others are described where they are computed. */
export const CAMERAS = ['still', 'zoom', 'follow', 'slow', 'punch'];

const CLOSEST = 1.95;
const MOST_ROLL = 2.2; // degrees

/**
 * What the picture shows: x, y are the point of the page in its middle; roll, in degrees, is how
 * much the camera leans.
 * @typedef {{ x: number, y: number, zoom: number, roll: number }} View
 * @typedef {{ x: number, y: number, width: number }} Focus what the scene is about, and its width
 */

/** @param {number} v @param {number} min @param {number} max */
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** A value that glides to its target without going past it, whatever the frame rate. @param {number} value */
const spring = (value) => {
	let speed = 0;
	return (
		/** @type {number} */ target,
		/** @type {number} */ seconds,
		/** @type {number} */ stiffness
	) => {
		const gap = value - target;
		const push = (speed + stiffness * gap) * seconds;
		const fade = Math.exp(-stiffness * seconds);
		value = target + (gap + push) * fade;
		speed = (speed - stiffness * push) * fade;
		return value;
	};
};

/** Two springs in a row: it also starts gently, like a camera that has a weight. @param {number} value */
const glide = (value) => {
	const lead = spring(value);
	const follow = spring(value);
	return (
		/** @type {number} */ target,
		/** @type {number} */ seconds,
		/** @type {number} */ stiffness
	) => follow(lead(target, seconds, stiffness), seconds, stiffness);
};

/**
 * @param {string} mode one of CAMERAS
 * @param {number} width of the page, like height
 * @param {number} height
 * @returns {(moment: { time: number, elapsed: number, hand: { x: number, y: number }, focus: Focus | null, hit: number }) => View}
 *   times in ms; hit: when the last click was; focus: null once there is nothing more to look at
 */
export const createCamera = (mode, width, height) => {
	const middle = { x: width / 2, y: height / 2 };
	const glideX = glide(middle.x);
	const glideY = glide(middle.y);
	const glideZoom = glide(1);
	const glideRoll = glide(0);
	let last = middle;
	let before = middle.x;

	return ({ time, elapsed, hand, focus, hit }) => {
		if (mode === 'still' || !CAMERAS.includes(mode)) return { ...middle, zoom: 1, roll: 0 };
		if (focus) last = focus;
		const seconds = elapsed / 1000;
		const since = time - hit;
		const jolt = since < 0 ? 0 : (1 - Math.exp(-since / 35)) * Math.exp(-since / 260);

		let { x, y } = last;
		let zoom = 1;
		let roll = 0;
		if (mode === 'punch') {
			// a jolt on each click, from one side then the other
			zoom = 1 + 0.45 * jolt;
			roll = MOST_ROLL * jolt * (last.x < middle.x ? -1 : 1);
		} else if (mode === 'slow') {
			// a long, quiet move towards what the scene is about
			x = glideX(last.x, seconds, 1.6);
			y = glideY(last.y, seconds, 1.6);
			zoom = 1 + 0.4 * (1 - Math.exp(-time / 4500));
		} else {
			// zoom: goes to each button; follow: stays on the hand, a little ahead of it
			const to = !focus
				? middle
				: mode === 'follow'
					? { x: hand.x * 0.7 + focus.x * 0.3, y: hand.y * 0.7 + focus.y * 0.3 }
					: focus;
			const close = !focus
				? 1
				: mode === 'follow'
					? 1.7
					: clamp((0.55 * width) / focus.width, 1.15, CLOSEST);
			const stiffness = mode === 'follow' ? 11 : 7.5;
			x = glideX(clamp(to.x, 0, width), seconds, stiffness);
			y = glideY(clamp(to.y, 0, height), seconds, stiffness);
			const closer = glideZoom(close, seconds, 7);
			zoom = closer * (1 + 0.07 * jolt);
			// leans into the move, and only once it is close enough for the corners to stay out
			const speed = seconds ? (x - before) / seconds / width : 0;
			// a slow move, like following a text being typed, stays level
			const fast = Math.sign(speed) * Math.max(0, Math.abs(speed) - 0.25);
			roll =
				glideRoll(clamp(fast * 3, -1, 1) * MOST_ROLL, seconds, 9) * clamp((closer - 1) * 2.5, 0, 1);
		}
		before = x;

		// Never past the edges of the page: a leaning picture reaches further.
		const lean = (Math.abs(roll) * Math.PI) / 180;
		const reachX = middle.x * Math.cos(lean) + middle.y * Math.sin(lean);
		const reachY = middle.y * Math.cos(lean) + middle.x * Math.sin(lean);
		zoom = Math.max(1, zoom, reachX / middle.x, reachY / middle.y);
		return {
			x: clamp(x, reachX / zoom, width - reachX / zoom),
			y: clamp(y, reachY / zoom, height - reachY / zoom),
			zoom,
			roll
		};
	};
};
