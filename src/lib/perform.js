import { tick } from 'svelte';
import { createCamera } from './camera.js';
import { createSpeaker } from './sound.js';
import { keystrokes } from './timeline.js';

// The white glove that points at links, as on a Mac.
export const CURSOR = {
	hand: 'M3.3315 12.3799C3.0475 12.0209 2.7025 11.2869 2.0885 10.3959C1.7405 9.8919 0.877496 8.9429 0.620496 8.4609C0.397496 8.0349 0.421496 7.8439 0.474496 7.4909C0.568496 6.8629 1.2125 6.3739 1.8995 6.4399C2.4185 6.4889 2.8585 6.8319 3.2545 7.1559C3.4935 7.3509 3.7875 7.7299 3.9645 7.9439C4.1275 8.1399 4.1675 8.2209 4.3415 8.4529C4.5715 8.7599 4.6435 8.9119 4.5555 8.5739C4.4845 8.0779 4.3685 7.2309 4.2005 6.4819C4.0725 5.9139 4.0415 5.8249 3.9195 5.3889C3.7905 4.9249 3.7245 4.5999 3.6035 4.1079C3.5195 3.7599 3.3685 3.0489 3.3275 2.6489C3.2705 2.1019 3.2405 1.2099 3.5915 0.799903C3.8665 0.478903 4.4975 0.381903 4.8885 0.579903C5.4005 0.838903 5.6915 1.5829 5.8245 1.8799C6.0635 2.4139 6.2115 3.0309 6.3405 3.8409C6.5045 4.8719 6.8065 6.3029 6.8165 6.6039C6.8405 6.2349 6.7485 5.4579 6.8125 5.1039C6.8705 4.7829 7.1405 4.4099 7.4785 4.3089C7.7645 4.2239 8.0995 4.1929 8.3945 4.2539C8.7075 4.3179 9.03749 4.5419 9.16049 4.7529C9.5225 5.3769 9.5295 6.6519 9.5445 6.5839C9.6305 6.2079 9.61549 5.3549 9.8285 4.9999C9.9685 4.7659 10.3255 4.5549 10.5155 4.5209C10.8095 4.4689 11.1705 4.4529 11.4795 4.5129C11.7285 4.5619 12.0655 4.8579 12.1565 4.9999C12.3745 5.3439 12.4985 6.3169 12.5355 6.6579C12.5505 6.7989 12.6095 6.2659 12.8285 5.9219C13.2345 5.2829 14.6715 5.1589 14.7265 6.5609C14.7515 7.2149 14.7465 7.1849 14.7465 7.6249C14.7465 8.1419 14.7345 8.4529 14.7065 8.8269C14.6755 9.2269 14.5895 10.1309 14.4645 10.5689C14.3785 10.8699 14.0935 11.5469 13.8125 11.9529C13.8125 11.9529 12.7385 13.2029 12.6215 13.7659C12.5035 14.3279 12.5425 14.3319 12.5195 14.7309C12.4965 15.1289 12.6405 15.6529 12.6405 15.6529C12.6405 15.6529 11.8385 15.7569 11.4065 15.6879C11.0155 15.6249 10.5315 14.8469 10.4065 14.6089C10.2345 14.2809 9.86749 14.3439 9.72449 14.5859C9.49949 14.9689 9.0155 15.6559 8.6735 15.6989C8.0055 15.7829 6.6195 15.7299 5.5345 15.7189C5.5345 15.7189 5.7195 14.7079 5.3075 14.3609C5.0025 14.1019 4.4775 13.5769 4.1635 13.3009L3.3315 12.3799Z',
	fingers: 'M11.5664 12.7344V9.27541M9.55079 12.7461L9.53479 9.2731M7.55469 9.3047L7.57569 12.7307',
	stroke: 0.75,
	/** width and height of the box it is drawn in */
	box: 17,
	/** the fingertip, which is what points */
	tip: { x: 4.3, y: 0.5 },
	/** size in the frame, in px */
	size: 48
};

/**
 * x, y: where the fingertip is; tilt in degrees; press from 0 to 1, when fully pushed; view: what
 * the camera shows
 * @typedef {{ x: number, y: number, tilt: number, press: number, view: import('./camera.js').View }} Cursor
 *
 * side: where the hand comes from and goes back to; pace: of the typing, one of PACES;
 * camera: one of CAMERAS, for pages
 * @typedef {{ side?: 'bottom-right' | 'bottom-left' | 'top', pace?: string, camera?: string }} Direction
 */

/** How a hand speeds up and slows down between two points. @param {number} t */
const reach = (t) => t ** 3 * (10 - 15 * t + 6 * t ** 2);

/**
 * Plays the scene of a like or subscribe card: the hand comes in, clicks the button, then the
 * one that shows up after it (the bell), and leaves. The preview and the video both run it, each
 * with its own clock.
 * A button with a data-text is a field: once clicked, that text is typed in it, one "type" event per
 * key, whose detail is the text so far.
 * @param {HTMLElement} frame
 * @param {(cursor: Cursor) => Promise<number>} nextFrame shows one frame and returns the time, in ms
 * @param {Direction} direction
 * @param {{ onChange?: () => void, onSound?: (kind: import('./sound.js').Sound, delay?: number) => void }} [listeners]
 *   onChange: the page is not the same any more; onSound: one starts, now or after a delay in ms
 */
export const perform = async (
	frame,
	nextFrame,
	{ side = 'bottom-right', pace = 'normal', camera = 'still' },
	{ onChange = () => {}, onSound = () => {} } = {}
) => {
	/** @type {WeakSet<HTMLButtonElement>} */
	const clicked = new WeakSet();
	// In the order of the document, unless a data-step says otherwise.
	const buttons = () =>
		/** @type {HTMLButtonElement[]} */ ([...frame.querySelectorAll('button')]).sort(
			(a, b) => Number(a.dataset.step ?? 0) - Number(b.dataset.step ?? 0)
		);
	const page = /** @type {HTMLElement | null} */ (frame.querySelector('.page'));
	if (page) {
		page.dispatchEvent(new CustomEvent('restart'));
		await tick();
	} else if (buttons()[0].getAttribute('aria-pressed') === 'true') buttons()[0].click();
	await tick();

	// Out of the video, and out of the preview too, whose stage is taller than the frame.
	const away = {
		x: frame.offsetWidth * (side === 'bottom-left' ? 0.15 : side === 'top' ? 0.6 : 0.85),
		y: side === 'top' ? -150 : frame.offsetHeight + 90
	};
	let time = 0;
	let at = away;
	let tilt = 0;
	let press = 0;
	/** @type {HTMLButtonElement | null} */
	let pushed = null;

	const film = createCamera(page ? camera : 'still', frame.offsetWidth, frame.offsetHeight);
	/** @type {import('./camera.js').Focus | null} */
	let focus = null;
	let elapsed = 0;
	let hit = Infinity;

	/** Where an element is in the page. @param {Element} element */
	const measure = (element) => {
		const whole = page ?? frame;
		// Not as the camera of the preview shows it now: it may lean.
		const { transform } = whole.style;
		if (page) whole.style.transform = '';
		const box = element.getBoundingClientRect();
		const origin = whole.getBoundingClientRect();
		if (page) whole.style.transform = transform;
		// the preview of a page is scaled to the room there is
		const zoom = origin.width / whole.offsetWidth;
		return {
			x: (box.left - origin.left) / zoom,
			y: (box.top - origin.top) / zoom,
			width: box.width / zoom,
			height: box.height / zoom
		};
	};

	/** @param {{ x: number, y: number }} to */
	const show = async (to) => {
		const before = { x: at.x, time };
		at = to;
		// Never perfectly still.
		const x = to.x + 1.3 * Math.sin(time / 540) + 0.5 * Math.sin(time / 190);
		const y = to.y + 1.1 * Math.sin(time / 430 + 1) + press * 2;
		if (pushed && pushed.dataset.text === undefined) pushed.style.scale = String(1 - 0.06 * press);
		const view = film({
			time,
			elapsed,
			hand: focus && !page?.dataset.length ? to : focus ?? to,
			focus,
			hit
		});
		time = await nextFrame({ x, y, tilt, press, view });

		// Both follow with a little delay, whatever the number of frames per second.
		elapsed = Math.max(1, time - before.time);
		const lean = Math.max(-16, Math.min(16, ((to.x - before.x) / elapsed) * 22));
		tilt += (lean - tilt) * (1 - Math.exp(-elapsed / 90));
		press += ((pushed ? 1 : 0) - press) * (1 - Math.exp(-elapsed / 38));
	};

	const wait = async (/** @type {number} */ length) => {
		const end = time + length;
		while (time < end) await show(at);
	};

	/**
	 * @param {{ x: number, y: number }} to
	 * @param {number} length
	 * @param {{ bend: number, pace: number, overshoot: number }} style
	 *   bend: how much the path curves, pace: below 1 it starts fast and ends slowly, overshoot in px
	 */
	const move = async (to, length, { bend, pace, overshoot }) => {
		const from = at;
		const start = time;
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const distance = Math.hypot(dx, dy) || 1;
		const middle = { x: from.x + dx / 2 - dy * bend, y: from.y + dy / 2 + dx * bend };
		while (time < start + length) {
			const t = Math.min(1, (time - start) / length);
			const p = reach(t ** pace);
			// Goes slightly too far at the end, then comes back.
			const extra = t > 0.6 ? overshoot * Math.sin(((t - 0.6) / 0.4) * Math.PI) ** 2 : 0;
			const point = (/** @type {'x' | 'y'} */ axis, /** @type {number} */ d) =>
				(1 - p) ** 2 * from[axis] +
				2 * p * (1 - p) * middle[axis] +
				p ** 2 * to[axis] +
				(d / distance) * extra;
			await show({ x: point('x', dx), y: point('y', dy) });
		}
		at = to;
	};

	// Nothing to click: the page plays by itself.
	if (page?.dataset.length) {
		onChange();
		for (const { kind, time } of JSON.parse(page.dataset.cues ?? '[]')) onSound(kind, time);
		focus = {
			x: frame.offsetWidth / 2,
			y: frame.offsetHeight / 2,
			width: frame.offsetWidth * 0.48
		};
		// A page with a clock is told the time, until the one it asks for.
		const clock = Number(page.dataset.clock ?? 0);
		while (time < Number(page.dataset.length)) {
			if (clock && hit === Infinity) {
				page.dispatchEvent(new CustomEvent('clock', { detail: time }));
				if (time >= clock) hit = time;
				await tick();
				onChange();
			}
			await show(at);
		}
		page.dispatchEvent(new CustomEvent('rest'));
		return;
	}

	await wait(200);
	// Each click can bring new buttons, or a whole new page.
	for (let first = true; ; first = false) {
		const button = buttons().find((button) => !clicked.has(button));
		if (!button) break;
		clicked.add(button);
		const box = measure(button);
		// A little off centre, not to hide what the button says.
		const target = {
			x: box.x + box.width * 0.62,
			y: box.y + box.height * 0.62
		};
		focus = {
			x: box.x + box.width / 2,
			y: box.y + box.height / 2,
			width: box.width
		};
		if (!first) await move(target, 620, { bend: 0.22, pace: 0.8, overshoot: 3 });
		else await move(target, 1050, { bend: -0.16, pace: 0.72, overshoot: 9 });
		await wait(130);

		pushed = button;
		onSound('press');
		await wait(130);
		pushed = null;
		button.style.scale = '';
		button.click();
		hit = time;
		onSound('release');
		const effect = /** @type {import('./sound.js').Sound | undefined} */ (button.dataset.sound);
		if (effect) onSound(effect, 20);
		// what this button brings is elsewhere on the page
		if (button.dataset.release !== undefined) focus = null;
		await tick();
		onChange();
		if (button.dataset.text !== undefined) {
			const type = async (/** @type {string} */ detail) => {
				button.dispatchEvent(new CustomEvent('type', { detail }));
				await tick();
				onChange();
				// the camera reads along
				const caret = button.querySelector('.caret');
				if (!caret) return;
				const { x, y, height } = measure(caret);
				focus = { x: x + 30, y: y + height, width: 200 };
			};
			await type('');
			// out of the way, not to hide what is typed
			await move({ x: at.x + 40, y: at.y + 95 }, 550, { bend: 0.15, pace: 0.9, overshoot: 0 });
			for (const { text, delay } of keystrokes(button.dataset.text, pace)) {
				await type(text);
				onSound('key');
				await wait(delay);
			}
			await wait(300);
			continue;
		}
		// The burst, then the bell that slides in: see Burst.svelte and Subscribe.svelte.
		await wait(1000);
	}
	focus = null;
	await move(away, 800, { bend: 0.14, pace: 1.15, overshoot: 0 });
	await wait(350);
};

/**
 * @param {HTMLElement} frame
 * @param {Direction & { showCursor: boolean, sounds: boolean }} options
 */
export const previewPerformance = async (frame, { showCursor, sounds, ...direction }) => {
	const pointer = document.createElement('div');
	pointer.className = 'pointer';
	pointer.setAttribute('aria-hidden', 'true');
	pointer.style.cssText = `position: absolute; z-index: 1; left: 0; top: 0; pointer-events: none; transform-origin: 0 0; width: ${CURSOR.size}px; height: ${CURSOR.size}px`;
	pointer.innerHTML = `<svg viewBox="${CURSOR.tip.x} ${CURSOR.tip.y} ${CURSOR.box} ${CURSOR.box}" width="100%" height="100%" overflow="visible" style="display: block" fill="none" stroke="#000" stroke-width="${CURSOR.stroke}" stroke-linejoin="round" stroke-linecap="round"><path fill="#fff" d="${CURSOR.hand}"/><path d="${CURSOR.fingers}"/></svg>`;
	if (showCursor) frame.append(pointer);
	const page = /** @type {HTMLElement | null} */ (frame.querySelector('.page'));
	if (page) page.style.transformOrigin = '0 0';
	const speaker = sounds ? createSpeaker() : null;

	const start = performance.now();
	try {
		await perform(
			frame,
			async ({ x, y, tilt, press, view }) => {
				const camera = `translate(${frame.offsetWidth / 2}px, ${frame.offsetHeight / 2}px) rotate(${view.roll}deg) scale(${view.zoom})`;
				if (page) page.style.transform = `${camera} translate(${-view.x}px, ${-view.y}px)`;
				pointer.style.transform = `${camera} translate(${x - view.x}px, ${y - view.y}px) rotate(${tilt}deg) scale(${1 - 0.15 * press})`;
				const now = await new Promise((resolve) => requestAnimationFrame(resolve));
				if (!frame.isConnected) throw new Error('The card was replaced');
				return now - start;
			},
			direction,
			{ onSound: speaker?.play }
		);
	} finally {
		pointer.remove();
		if (page) page.style.transform = '';
		// once the last sound has faded
		if (speaker) setTimeout(speaker.close, 1500);
	}
};
