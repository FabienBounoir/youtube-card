<script>
	import { afterUpdate } from 'svelte';
	import { _, locale } from 'svelte-i18n';
	import { avatarFor, initialColour, nameFor } from '$lib/anon';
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

	$: original = data?.comment ?? demoComment($_, $locale ?? 'en');

	// Anonymised: a made-up name and a drawn face instead of the viewer's.
	let anonymousAvatar = '';
	$: if (config.anonymize) {
		const wanted = `${config.anonStyle} ${config.anonSeed}`;
		anonymousAvatar = '';
		avatarFor(config.anonSeed, config.anonStyle).then(
			(avatar) =>
				wanted === `${config.anonStyle} ${config.anonSeed}` && (anonymousAvatar = avatar ?? '')
		);
	}
	$: comment = config.anonymize
		? {
				...original,
				author: config.anonName || nameFor(config.anonSeed),
				avatar: anonymousAvatar
			}
		: original;

	// The passage to highlight, wherever it appears, whatever its case.
	$: pieces = splitOn(comment.text, (config.highlight ?? '').trim());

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

	/**
	 * @param {string} text
	 * @param {string} passage
	 * @returns {{ text: string, marked: boolean }[]}
	 */
	const splitOn = (text, passage) => {
		if (!passage) return [{ text, marked: false }];
		const pieces = [];
		const lower = text.toLowerCase();
		const needle = passage.toLowerCase();
		let from = 0;
		for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, from)) {
			if (at > from) pieces.push({ text: text.slice(from, at), marked: false });
			pieces.push({ text: text.slice(at, at + needle.length), marked: true });
			from = at + needle.length;
		}
		if (from < text.length) pieces.push({ text: text.slice(from), marked: false });
		return pieces;
	};

	afterUpdate(() => {
		truncated = !!config.maxLines && paragraph.scrollHeight > paragraph.clientHeight + 1;
	});
</script>

<Fit {room} {scene}>
	<div
		class="comment-card {config.theme === 'tinted' ? 'dark tinted' : config.theme}"
		class:loading
		style="max-width: {maxWidth}px; --rounding: {Math.max(
			0,
			config.rounding
		)}; --text-size: {config.textSize * textSize}; --spacing: {config.spacing};"
	>
		{#if hasAuthor}
			{#if comment.avatar}
				<img data-part src={comment.avatar} alt="" />
			{:else}
				<span
					data-part
					class="initial"
					style={config.anonymize ? `background: ${initialColour(config.anonSeed)}` : ''}
					>{comment.author.replace('@', '').charAt(0).toUpperCase()}</span
				>
			{/if}
		{/if}

		<div class="body">
			{#if config.pinned}
				<div data-part class="pinned">
					<svg viewBox="0 0 24 24" aria-hidden="true"
						><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" /></svg
					>
					{$_('cards.pinned_by', { values: { name: data?.handle || data?.channel || '' } })}
				</div>
			{/if}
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
				{#each pieces as piece}{#if piece.marked}<mark>{piece.text}</mark
						>{:else}{piece.text}{/if}{/each}
			</p>
			{#if truncated}<div data-part class="more">{$_('cards.read_more')}</div>{/if}

			{#if config.displayMeta}
				<div data-part class="likes">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={thumb} /></svg>
					{#if comment.likes !== '0'}<span>{comment.likes}</span>{/if}
					<svg class="down" viewBox="0 0 24 24" aria-hidden="true"><path d={thumb} /></svg>
					{#if config.creatorHeart}
						<!-- the creator's face with a small red heart, as YouTube shows it -->
						<span class="heart">
							{#if data?.channelLogo}<img src={data.channelLogo} alt="" />{/if}
							<svg viewBox="0 0 24 24" aria-hidden="true"
								><path
									d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z"
								/></svg
							>
						</span>
					{/if}
				</div>
			{/if}
			{#if config.replies > 0}
				<div data-part class="replies">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
					{$_('cards.replies', { values: { count: config.replies } })}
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

	.pinned {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		margin-bottom: 0.35rem;
		font-size: 0.78rem;
		color: var(--muted);

		svg {
			width: 14px;
			height: 14px;
			fill: currentColor;
		}
	}

	mark {
		padding: 0 0.15em;
		border-radius: 0.2em;
		background: #ffe066;
		color: #0f0f0f;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}

	/* inside .likes, whose own svg rule would make it grey */
	.likes .heart {
		position: relative;
		display: inline-flex;
		margin-left: 0.6rem;

		img {
			width: 22px;
			height: 22px;
			border-radius: 50%;
		}

		svg {
			width: 18px;
			height: 18px;
			fill: #ff0033;
		}

		img + svg {
			position: absolute;
			right: -6px;
			bottom: -4px;
			width: 13px;
			height: 13px;
		}
	}

	.replies {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-top: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: #065fd4;

		svg {
			width: 20px;
			height: 20px;
			fill: currentColor;
		}
	}

	.dark .replies {
		color: #3ea6ff;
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
