// The sounds of a scene, computed rather than recorded: no file to load, no licence to follow.
// Real clicks and keys are short noises with a dull knock under them, never the same twice.

export const RATE = 48_000;

/** @typedef {'press' | 'release' | 'key' | 'pop' | 'bell' | 'drop' | 'whoosh' | 'tick' | 'win'} Sound */
/** @typedef {{ kind: Sound, time: number }} Cue time in ms */

/** The same seed gives the same noise, so that the video is the preview. @param {number} seed */
const randomFrom = (seed) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

/** @param {number} seconds @param {(t: number) => number} wave */
const make = (seconds, wave) => {
	const samples = new Float32Array(Math.ceil(seconds * RATE));
	for (let i = 0; i < samples.length; i++) samples[i] = wave(i / RATE);
	return samples;
};

/** @param {...Float32Array} layers */
const layer = (...layers) => {
	const all = new Float32Array(Math.max(...layers.map(({ length }) => length)));
	for (const samples of layers) samples.forEach((sample, i) => (all[i] += sample));
	return all;
};

/** @param {number} seconds @param {Float32Array} samples */
const later = (seconds, samples) => {
	const shifted = new Float32Array(samples.length + Math.round(seconds * RATE));
	shifted.set(samples, Math.round(seconds * RATE));
	return shifted;
};

/**
 * Noise around a frequency, which may move.
 * @param {() => number} random
 * @param {number} seconds
 * @param {(t: number) => number} frequency
 * @param {number} width of the band: 1 is wide, 0.1 almost a note
 * @param {(t: number) => number} volume
 */
const noise = (random, seconds, frequency, width, volume) => {
	let low = 0;
	let band = 0;
	return make(seconds, (t) => {
		const f = 2 * Math.sin((Math.PI * Math.min(frequency(t), RATE / 7)) / RATE);
		const high = (random() * 2 - 1) * volume(t) - low - width * band;
		band += f * high;
		low += f * band;
		return band * width;
	});
};

/** A tone that slides from one frequency to another. @param {number} from @param {number} to @param {number} slide @param {number} decay in seconds, like slide @param {number} volume */
const knock = (from, to, slide, decay, volume) => {
	let phase = 0;
	return make(decay * 7, (t) => {
		phase += (2 * Math.PI * (to + (from - to) * Math.exp(-t / slide))) / RATE;
		return Math.sin(phase) * volume * Math.min(1, t / 0.0015) * Math.exp(-t / decay);
	});
};

/** A small metal bell: its overtones are not in tune, and the high ones die first. @param {number} note @param {number} volume @param {number} length */
const chime = (note, volume, length) =>
	layer(
		...[
			[1, 1, 1],
			[2.005, 0.45, 0.62],
			[2.76, 0.28, 0.38],
			[4.07, 0.14, 0.2],
			[5.43, 0.08, 0.1]
		].map(([ratio, loud, lasts]) =>
			make(length * lasts * 5, (t) => {
				const attack = Math.min(1, t / 0.002);
				return (
					Math.sin(2 * Math.PI * note * ratio * t) *
					volume *
					loud *
					attack *
					Math.exp(-t / (length * lasts))
				);
			})
		)
	);

/**
 * @param {Sound} kind
 * @param {number} [seed]
 * @returns {Float32Array} mono, at RATE
 */
export const synthesize = (kind, seed = 1) => {
	const random = randomFrom(seed * 7919);
	const vary = (/** @type {number} */ amount) => 1 + (random() - 0.5) * amount;
	const burst = (
		/** @type {number} */ frequency,
		/** @type {number} */ decay,
		/** @type {number} */ volume
	) =>
		noise(
			random,
			decay * 9,
			() => frequency,
			0.9,
			(t) => volume * Math.min(1, t / 0.0004) * Math.exp(-t / decay)
		);

	switch (kind) {
		case 'press':
			return layer(burst(2600 * vary(0.1), 0.0028, 0.9), knock(260, 170, 0.006, 0.009, 0.28));
		case 'release':
			return layer(burst(3500 * vary(0.1), 0.0019, 0.5), knock(340, 240, 0.004, 0.006, 0.1));
		case 'key': {
			const loud = 0.42 * vary(0.5);
			return layer(
				burst(2000 * vary(0.35), 0.0035, loud),
				knock(190 * vary(0.2), 120, 0.008, 0.013, loud * 0.5),
				// the key coming back up
				later(0.055 * vary(0.3), burst(3100 * vary(0.2), 0.0016, loud * 0.3))
			);
		}
		case 'pop':
			return layer(knock(330, 760, 0.028, 0.032, 0.42), burst(1500, 0.002, 0.18));
		case 'bell':
			return layer(chime(1568, 0.24, 0.3), burst(5200, 0.0015, 0.12));
		case 'drop':
			return layer(
				knock(175 * vary(0.25), 78, 0.03, 0.045, 0.5),
				burst(850 * vary(0.3), 0.007, 0.28)
			);
		case 'whoosh': {
			const length = 0.45;
			return noise(
				random,
				length,
				(t) => 350 + 1700 * Math.sin((Math.PI * t) / length) ** 2,
				0.55,
				(t) => 0.5 * Math.sin((Math.PI * t) / length) ** 2
			);
		}
		case 'tick':
			return burst(3000 * vary(0.12), 0.0016, 0.3);
		case 'win':
			return layer(
				...[784, 988, 1175, 1568].map((note, i) =>
					later(i * 0.085, chime(note, i === 3 ? 0.2 : 0.13, i === 3 ? 0.42 : 0.22))
				)
			);
	}
};

/**
 * @param {Cue[]} cues
 * @param {number} seconds length of the video
 * @param {number} [seed] of the first one
 */
export const mix = (cues, seconds, seed = 1) => {
	const dry = new Float32Array(Math.ceil(seconds * RATE));
	cues.forEach(({ kind, time }, i) => {
		const start = Math.round((time / 1000) * RATE);
		synthesize(kind, seed + i).forEach((sample, j) => {
			if (start + j < dry.length) dry[start + j] += sample;
		});
	});
	// A few echoes off the walls of a small room: without any, it sounds like a machine.
	const echoes = [
		[0.0113, 0.13],
		[0.0191, 0.09],
		[0.0317, 0.055],
		[0.0473, 0.03]
	].map(([delay, volume]) => [Math.round(delay * RATE), volume]);
	return dry.map((sample, i) =>
		// tanh: several sounds at once round off instead of crackling
		Math.tanh(echoes.reduce((sum, [delay, volume]) => sum + (dry[i - delay] ?? 0) * volume, sample))
	);
};

/** Plays the cues of a preview as they come. */
export const createSpeaker = () => {
	const context = new AudioContext({ sampleRate: RATE });
	let count = 0;
	return {
		/** @param {Sound} kind @param {number} [delay] in ms */
		play: (kind, delay = 0) => {
			const samples = mix(
				[{ kind, time: 0 }],
				kind === 'bell' || kind === 'win' ? 2 : 0.6,
				++count
			);
			const buffer = context.createBuffer(1, samples.length, RATE);
			buffer.copyToChannel(samples, 0);
			const source = context.createBufferSource();
			source.buffer = buffer;
			source.connect(context.destination);
			source.start(context.currentTime + delay / 1000);
		},
		close: () => context.close().catch(() => {})
	};
};

/** Whether this browser can write the sound that editing software reads in an MP4. */
export const canRecordSound = async () => {
	try {
		const { supported } = await AudioEncoder.isConfigSupported({
			codec: 'mp4a.40.2',
			sampleRate: RATE,
			numberOfChannels: 1,
			bitrate: 128_000
		});
		return !!supported;
	} catch {
		return false;
	}
};
