<script>
	import { _ } from 'svelte-i18n';
	import { findVideoId, formatDuration } from '$lib/video';

	/**
	 * `start` is the second at which the card appears, `image` a 16:9 capture of that moment.
	 * Entries marked `placeholder` only show in development, never on the live site.
	 * @type {{ url: string, start: number, title: string, channel: string, image: string, logo?: string, placeholder?: boolean }[]}
	 */
	const examples = [
		{
			url: 'https://www.youtube.com/watch?v=0qUswWufvw4',
			start: 430,
			title: 'MÉGANE 3 RS GENDARMERIE : L’ANTI GO FAST 💨',
			channel: 'Hit the Rupteur',
			image: '/testimonials/hittherupteur.jpg',
			logo: '/testimonials/hittherupteur-logo.jpg'
		},
		{
			url: 'https://www.youtube.com/watch?v=SD4slXmeeC4',
			start: 503,
			title: 'J’ai aidé Decathlon à tromper ses clients (Enquête sur les Mulliez)',
			channel: 'Basti Ui',
			image: '/testimonials/bastiui.jpg',
			logo: '/testimonials/bastiui-logo.jpg'
		},
		{
			url: 'https://www.youtube.com/watch?v=p2XdFfh9_nw',
			start: 1701,
			title: 'Rouler SANS liquide de REFROIDISSEMENT : Ça fait quoi ?',
			channel: 'Sylvain Lyve',
			image: '/testimonials/sylvainlyve.jpg',
			logo: '/testimonials/sylvainlyve-logo.jpg'
		}
	];

	const visible = examples.filter((item) => import.meta.env.DEV || !item.placeholder);

	/**
	 * YouTube's hover: the whole item sits on a dark tint of its thumbnail.
	 * @param {HTMLImageElement} image
	 */
	const tint = (image) => {
		const read = () => {
			const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
			if (!pen) return;
			pen.drawImage(image, 0, 0, 1, 1); // the browser averages the whole picture
			const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
			const max = Math.max(r, g, b);
			const min = Math.min(r, g, b);
			const hue =
				max === min
					? 0
					: max === r
						? (((g - b) / (max - min)) * 60 + 360) % 360
						: max === g
							? ((b - r) / (max - min)) * 60 + 120
							: ((r - g) / (max - min)) * 60 + 240;
			// Dark and muted whatever the picture, so that white text stays readable on it.
			const saturation = max === min ? 0 : 42;
			image
				.closest('li')
				?.style.setProperty('--tint', `hsl(${Math.round(hue)} ${saturation}% 18%)`);
		};
		if (image.complete) read();
		else image.addEventListener('load', read, { once: true });
	};

	/** @type {HTMLDialogElement} */
	let dialog;

	/** @type {(typeof examples)[number] | null} */
	let playing = null;

	const play = (/** @type {(typeof examples)[number]} */ item) => {
		playing = item;
		dialog.showModal();
	};
</script>

{#if visible.length}
	<section>
		<h2>{$_('examples.title')}</h2>

		<ul class:single={visible.length === 1}>
			{#each visible as item}
				<li>
					<button
						type="button"
						class="screen"
						aria-label={$_('examples.play', { values: { title: item.title } })}
						on:click={() => play(item)}
					>
						<img use:tint src={item.image} alt="" loading="lazy" />
						<span>▶ {formatDuration(item.start)}</span>
					</button>

					<div class="about">
						{#if item.logo}
							<img src={item.logo} alt="" loading="lazy" />
						{/if}
						<div>
							<h3>{item.title}</h3>
							<p>{item.channel}</p>
						</div>
					</div>
				</li>
			{/each}
		</ul>

		<p class="invite">
			{$_('examples.invite')}
			<a href="https://www.linkedin.com/in/bouns/" target="_blank" rel="noopener"
				>{$_('examples.send')}</a
			>
		</p>
	</section>

	<!-- Escape and the close button both end in on:close, which removes the player and stops the sound. -->
	<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
	<dialog
		bind:this={dialog}
		aria-label={playing?.title}
		on:close={() => (playing = null)}
		on:click|self={() => dialog.close()}
	>
		{#if playing}
			<div class="player">
				<div class="bar">
					<p>{playing.title}</p>
					<button type="button" on:click={() => dialog.close()}>{$_('examples.close')}</button>
				</div>
				<iframe
					src="https://www.youtube-nocookie.com/embed/{findVideoId(
						playing.url
					)}?start={playing.start}&autoplay=1"
					title={playing.title}
					allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
					allowfullscreen
					referrerpolicy="strict-origin-when-cross-origin"
				></iframe>
			</div>
		{/if}
	</dialog>
{/if}

<style lang="scss">
	section {
		position: relative;
		margin-top: 3rem;
	}

	h2 {
		margin-bottom: 1rem;
		font-size: 1.35rem;
		font-weight: 700;
		letter-spacing: -0.02em;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: 1.5rem;
		list-style: none;
	}

	li {
		position: relative;
		isolation: isolate;
	}

	li::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: -10px -10px -12px;
		border-radius: 1.1rem;
		background: var(--tint, var(--raised));
		opacity: 0;
		transition: opacity 150ms;
	}

	li:focus-within::before {
		opacity: 1;
	}

	@media (hover: hover) {
		li:hover::before {
			opacity: 1;
		}
	}

	.screen {
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		border: 0;
		border-radius: 0.75rem;
		overflow: hidden;
		background: var(--surface);

		img {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		span {
			position: absolute;
			right: 0.6rem;
			bottom: 0.6rem;
			padding: 0.3rem 0.6rem;
			border-radius: 0.4rem;
			background: rgb(0 0 0 / 0.8);
			font-size: 0.85rem;
			font-weight: 600;
			transition: background 120ms;
		}

		&:hover span {
			background: var(--red);
		}
	}

	dialog {
		// as large as the window allows while keeping the whole 16:9 player visible
		width: min(1100px, 94vw, (100vh - 8rem) * 16 / 9);
		margin: auto;
		border: 0;
		background: none;
		color: var(--text);

		&::backdrop {
			background: rgb(0 0 0 / 0.85);
		}
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 3px 3px 0.75rem;

		p {
			font-weight: 600;
		}

		button {
			padding: 0.5rem 1rem;
			border: 0;
			border-radius: 2rem;
			background: var(--raised);
			font-weight: 600;

			&:hover {
				background: #3a3a3a;
			}
		}
	}

	iframe {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		border: 0;
		border-radius: 0.75rem;
		background: #000;
	}

	.about {
		display: flex;
		gap: 0.75rem;
		margin-top: 0.75rem;
		font-size: 0.9rem;

		img {
			flex: none;
			width: 36px;
			height: 36px;
			border-radius: 50%;
		}

		h3 {
			font-size: 1rem;
			font-weight: 600;
			line-height: 1.3;
		}

		p {
			margin: 0.15rem 0;
			color: var(--muted);
		}
	}

	.invite {
		margin-top: 1.5rem;
		font-size: 0.9rem;
		color: var(--muted);

		a {
			font-weight: 600;
			color: var(--text);
		}
	}

	.single li {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
		align-items: center;
		gap: 1.5rem;
	}

	.single {
		grid-template-columns: 1fr;
	}

	@media (max-width: 700px) {
		ul:not(.single) {
			grid-template-columns: none;
			grid-auto-flow: column;
			grid-auto-columns: 82%;
			gap: 1rem;
			margin: 0 -1rem;
			padding: 0 1rem 0.5rem;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			scroll-padding: 0 1rem;

			li {
				scroll-snap-align: start;
			}
		}

		.single li {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
	}
</style>
