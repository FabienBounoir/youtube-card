<script>
	import { afterUpdate } from 'svelte';
	import { _, locale } from 'svelte-i18n';
	import { demoComment } from '$lib/demo';
	import Fit from '$lib/components/Fit.svelte';

	const thumb =
		'M18.77,11h-4.23l1.52-4.94C16.38,5.03,15.54,4,14.38,4c-0.58,0-1.14,0.24-1.52,0.65L7,11H3v10h4h1h9.43 c1.06,0,1.98-0.67,2.19-1.61l1.34-6C21.23,12.15,20.18,11,18.77,11z M7,20H4v-8h3V20z M19.98,13.17l-1.34,6 C18.54,19.65,18.03,20,17.43,20H8v-8.61l5.6-6.06C13.79,5.12,14.08,5,14.38,5c0.26,0,0.5,0.11,0.63,0.3 c0.07,0.1,0.15,0.26,0.09,0.47l-1.52,4.94L13.18,12h1.35h4.23c0.41,0,0.8,0.17,1.03,0.46C19.92,12.61,20.05,12.86,19.98,13.17z';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	/** @type {boolean} */
	export let loading;

	$: comment = data?.comment ?? demoComment($_, $locale ?? 'en');

	/** Room for the preview, in px. */
	export let room = 640;

	/** Size of the picture around the card, when there is one: the card then has to fit in it. */
	/** @type {[number, number] | undefined} */
	export let scene = undefined;

	/** Widest the card gets; a short comment makes it narrower. */
	const widths = /** @type {Record<string, number>} */ ({ normal: 440, wide: 680, banner: 960 });

	/** @type {HTMLElement} */
	let paragraph;
	let truncated = false;

	$: format = config.commentFormat in widths ? config.commentFormat : 'normal';
	$: hasAuthor = config.displayAuthor;

	// In a square or vertical picture, a very wide card would shrink until it is unreadable.
	$: maxWidth = scene ? Math.min(widths[format], (scene[0] - 32) * 1.6) : widths[format];

	// Short comments read as a headline, long ones have to fit.
	$: length = comment.text.length;
	$: textSize =
		(length < 90 ? 1.3 : length < 240 ? 1.1 : 0.95) *
		(format === 'banner' ? 1.25 : format === 'wide' ? 1.15 : 1);

	afterUpdate(() => {
		truncated = !!config.maxLines && paragraph.scrollHeight > paragraph.clientHeight + 1;
	});
</script>

<Fit {room} {scene}>
	<div
		class="comment-card {config.theme}"
		class:loading
		style="max-width: {maxWidth}px; --rounding: {config.advanced
			? Math.max(0, config.rounding)
			: 1}; --text-size: {(config.advanced ? config.textSize : 1) *
			textSize}; --spacing: {config.advanced ? config.spacing : 1};"
	>
		{#if hasAuthor}
			{#if comment.avatar}
				<img data-part src={comment.avatar} alt="" />
			{:else}
				<span data-part class="initial"
					>{comment.author.replace('@', '').charAt(0).toUpperCase()}</span
				>
			{/if}
		{/if}

		<div class="body">
			{#if hasAuthor}
				<div data-part class="author">
					<strong>{comment.author}</strong>
					{#if config.displayMeta && comment.time}<span>{comment.time}</span>{/if}
				</div>
			{/if}

			<p
				data-part
				bind:this={paragraph}
				class:clamped={config.maxLines}
				style="-webkit-line-clamp: {config.maxLines || 'none'}"
			>
				{comment.text}
			</p>
			{#if truncated}<div data-part class="more">{$_('cards.read_more')}</div>{/if}

			{#if config.displayMeta}
				<div data-part class="likes">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={thumb} /></svg>
					{#if comment.likes !== '0'}<span>{comment.likes}</span>{/if}
					<svg class="down" viewBox="0 0 24 24" aria-hidden="true"><path d={thumb} /></svg>
				</div>
			{/if}
		</div>
	</div>
</Fit>

<style lang="scss">
	.comment-card {
		--muted: #606060;

		display: flex;
		gap: 0.85rem;
		width: fit-content;
		padding: calc(1.1rem * var(--spacing, 1)) calc(1.25rem * var(--spacing, 1));
		border-radius: calc(1.1rem * var(--rounding, 1));
		background: #ffffff;
		color: #0f0f0f;

		&.dark {
			--muted: #aaaaaa;

			background: #0f0f0f;
			color: #f1f1f1;
		}

		&.loading {
			opacity: 0.5;
		}
	}

	img,
	.initial {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		object-fit: cover;
	}

	.initial {
		display: grid;
		place-items: center;
		background: #7b1fa2;
		color: #ffffff;
		font-size: 1.25rem;
	}

	.body {
		min-width: 0;
	}

	.author {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		margin-bottom: 0.2rem;
		font-size: 0.85rem;
		line-height: 1.3;
		white-space: nowrap;

		strong {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			font-weight: 500;
		}

		span {
			flex: none;
			color: var(--muted);
		}
	}

	p {
		font-size: calc(1rem * var(--text-size, 1));
		line-height: 1.35;
		white-space: pre-line;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	.clamped {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.more {
		margin-top: 0.2rem;
		font-size: calc(0.9rem * var(--text-size, 1));
		font-weight: 500;
		color: var(--muted);
	}

	.likes {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.6rem;
		font-size: 0.85rem;
		color: var(--muted);

		svg {
			width: 20px;
			height: 20px;
			fill: currentColor;
		}

		.down {
			margin-left: 0.6rem;
			transform: rotate(180deg);
		}
	}
</style>
