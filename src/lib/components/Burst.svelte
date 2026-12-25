<script>
	/**
	 * One-shot burst around the parent, which must be positioned. Remount it to replay.
	 * Meant to be recorded on a green screen: shapes shrink away instead of fading, because
	 * anything see-through would keep a green tint once keyed.
	 */

	/** @type {string[]} */
	export let colors;

	/** Path of the icon mixed in with the dots, in a 24x24 box. */
	export let icon = '';

	/** Fewer pieces, closer to the button. */
	export let soft = false;

	/** How far the pieces go, and how many there are, compared with a button's. */
	export let reach = 1;

	const count = Math.round((soft ? 10 : 18) * reach);

	// Even angles keep the burst centred; the jitter stays smaller than the space between two.
	const particles = Array.from({ length: count }, (_, i) => {
		const angle = ((i + (Math.random() - 0.5) * 0.5) / count) * 2 * Math.PI;
		const distance = ((i % 2 ? 34 : 58) + Math.random() * 10) * (soft ? 0.6 : 1) * reach;
		const isIcon = i % 3 === 0;
		return {
			isIcon,
			color: colors[i % colors.length],
			x: Math.cos(angle),
			y: Math.sin(angle),
			distance,
			size: isIcon ? 16 : 6 + (i % 3) * 2,
			turn: (Math.random() - 0.5) * 80,
			duration: 700 + Math.random() * 200
		};
	});
</script>

<div class="burst" aria-hidden="true">
	<i class="ring" style="--color: {colors[0]}"></i>
	{#each particles as p}
		<i
			class="particle"
			class:dot={!p.isIcon}
			style="left: {50 + p.x * 50}%; top: {50 + p.y * 50}%; --size: {p.size}px; --color: {p.color};
				--x: {p.x * p.distance}px; --y: {p.y *
				p.distance}px; --turn: {p.turn}deg; --duration: {p.duration}ms"
		>
			{#if p.isIcon}
				<svg viewBox="0 0 24 24"><path d={icon} fill={p.color} fill-rule="evenodd" /></svg>
			{/if}
		</i>
	{/each}
</div>

<style>
	/* Same box as the button and behind it: particles leave from its edge, all around. */
	.burst {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}

	.ring {
		position: absolute;
		inset: 0;
		border: 0 solid var(--color);
		border-radius: 100px;
		animation: ring 450ms ease-out both;
	}

	.particle {
		position: absolute;
		width: var(--size);
		height: var(--size);
		margin: calc(var(--size) / -2);
		animation:
			fly var(--duration) cubic-bezier(0.1, 0.75, 0.3, 1) both,
			shrink var(--duration) ease-in both;
	}

	.dot {
		border-radius: 50%;
		background: var(--color);
	}

	svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes ring {
		from {
			inset: 0;
			border-width: 8px;
		}
		to {
			inset: -18px;
			border-width: 0;
		}
	}

	@keyframes fly {
		from {
			translate: 0 0;
			rotate: 0deg;
		}
		to {
			translate: var(--x) var(--y);
			rotate: var(--turn);
		}
	}

	@keyframes shrink {
		0%,
		45% {
			scale: 1;
		}
		100% {
			scale: 0;
		}
	}
</style>
