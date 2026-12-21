const SIZE = 24; // enough pixels to find the main colour, few enough to be instant
const BINS = 24; // hue slices of 15°

/**
 * A dark, muted version of the main colour of a picture, on which white text stays readable:
 * YouTube's hover on a video, and the "tinted" theme of the cards.
 * The main colour, not the average: blue and orange would average to a purple that is nowhere.
 * @param {HTMLImageElement} image loaded, and from this site (or a data: address)
 * @returns {string | null} null when the picture cannot be read
 */
export const tintFromImage = (image) => {
	const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!pen) return null;
	let pixels;
	try {
		pen.canvas.width = pen.canvas.height = SIZE;
		pen.drawImage(image, 0, 0, SIZE, SIZE);
		pixels = pen.getImageData(0, 0, SIZE, SIZE).data;
	} catch {
		return null; // a picture from another site, which the browser keeps unreadable
	}
	const hue = mainHue(pixels);
	return hue === null ? 'hsl(0 0% 18%)' : `hsl(${Math.round(hue)} 42% 18%)`;
};

/**
 * @param {Uint8ClampedArray | number[]} pixels red, green, blue, alpha, again and again
 * @returns {number | null} in degrees, null for a picture without colour
 */
export const mainHue = (pixels) => {
	const weight = new Array(BINS).fill(0);
	const x = new Array(BINS).fill(0);
	const y = new Array(BINS).fill(0);
	for (let i = 0; i < pixels.length; i += 4) {
		const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
		const max = Math.max(r, g, b);
		const min = Math.min(r, g, b);
		// Vivid pixels count more: grey, white and black say nothing of the colour.
		const vivid = ((max - min) / 255) * (a / 255);
		if (vivid < 0.15) continue;
		const hue =
			max === r
				? (((g - b) / (max - min)) * 60 + 360) % 360
				: max === g
					? ((b - r) / (max - min)) * 60 + 120
					: ((r - g) / (max - min)) * 60 + 240;
		const bin = Math.floor(hue / (360 / BINS)) % BINS;
		weight[bin] += vivid;
		// averaged as angles, so that 350° and 10° make 0°, not 180°
		x[bin] += vivid * Math.cos((hue * Math.PI) / 180);
		y[bin] += vivid * Math.sin((hue * Math.PI) / 180);
	}
	// A slice and its two neighbours, so that a colour split across two slices still wins.
	let best = -1;
	let total = 0;
	for (let bin = 0; bin < BINS; bin++) {
		const around = [-1, 0, 1].reduce((sum, d) => sum + weight[(bin + d + BINS) % BINS], 0);
		if (around > total) [best, total] = [bin, around];
	}
	if (best < 0) return null;
	const [sx, sy] = [-1, 0, 1].reduce(
		([sx, sy], d) => [sx + x[(best + d + BINS) % BINS], sy + y[(best + d + BINS) % BINS]],
		[0, 0]
	);
	return ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
};

/**
 * @param {string} source address of the picture
 * @returns {Promise<string | null>}
 */
export const tintOf = (source) =>
	new Promise((resolve) => {
		const image = new Image();
		image.onload = () => resolve(tintFromImage(image));
		image.onerror = () => resolve(null);
		image.src = source;
	});
