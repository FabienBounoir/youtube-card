<script>
	import { _ } from 'svelte-i18n';
	import SwapThumbnail from '$lib/components/SwapThumbnail.svelte';

	/**
	 * @type {{ initial: boolean, thumbnail: string, channelLogo: string, title: string, channel: string, views: string, time: string, duration: string , isLive: boolean, isUpcoming: boolean, startDate: string, viewers: string }}
	 */
	export let data;

	/**
	 * @type {{ initial: boolean, displayChannel: boolean, duration: number, displayMeta: boolean, theme: string, displayDuration: boolean, rounding: number, textSize: number, advanced: boolean, spacing: number, greenScreen: boolean, customTitle?: string }}
	 */
	export let config;

	/**
	 * @type {boolean}
	 */
	export let loading;

	/** In a square or vertical picture: a long card would shrink until its text is too small. */
	export let narrow = false;

	/** Widest the text gets, in px, before it goes to the next line. */
	$: textWidth = narrow ? 200 : 290;

	/** @type {DOMRectReadOnly | undefined} */
	let text;

	// The thumbnail is as tall as the text beside it, and always 16:9: the card grows instead.
	$: thumbHeight = Math.max(104, Math.ceil(text?.height ?? 0));

	const handleTitleInput = (/** @type {any} */ event) => {
		const newTitle = event.target.textContent.trim();
		config.customTitle = newTitle || undefined;
	};

	const handleTitleBlur = (/** @type {any} */ event) => {
		const newTitle = event.target.textContent.trim();

		if (!newTitle) {
			event.target.textContent = data?.title || '';
			config.customTitle = undefined;
			config = config;
		}
	};

	const handleKeydown = (/** @type {any} */ event) => {
		if (event.key === 'Enter') {
			event.preventDefault();
			event.target.blur();
		}
	};

	// Fonction pour obtenir le titre à afficher
	$: displayTitle = config.customTitle || data?.title || '';
</script>

<div
	class="youtube-card {config.theme} {loading ? 'loading' : ''}"
	style="--rounding: {config.advanced ? config.rounding : 1}; --text-size: {config.advanced
		? config.textSize
		: 1};{config.rounding < 0 ? ` border-radius: 0 !important;` : ''}; --spacing: {config.advanced
		? config.spacing
		: 1};"
>
	<div
		class="thumbnail"
		style="width: {Math.round(
			(thumbHeight * 16) / 9
		)}px; height: {thumbHeight}px; background-image: url({data?.thumbnail}); {config.greenScreen
			? 'background-color: var(--key, #00ff00); background-image: none;'
			: ''}"
	>
		{#if data?.thumbnailUrl && !config.greenScreen}
			<img src={data?.thumbnailUrl} alt="youtube thumbnail" />
		{/if}

		{#if data?.duration && config.displayDuration}
			{#if data?.isLive}
				<div class="duration live">{$_('cards.live')}</div>
			{:else if data?.isUpcoming}
				<div class="duration upcoming">{$_('cards.upcoming')}</div>
			{:else}
				<div class="duration">{data?.duration}</div>
			{/if}
		{/if}

		{#if config.duration > 0}
			<div class="navigation" style="--progress: {config.duration}%"></div>
		{/if}

		<SwapThumbnail bind:config />
	</div>
	<div
		class="info"
		class:narrow
		style="max-width: {textWidth * Math.max(1, config.advanced ? config.textSize : 1)}px"
	>
		<div bind:contentRect={text}>
			<h3
				data-part
				class="editable-title"
				contenteditable="true"
				on:input={handleTitleInput}
				on:blur={handleTitleBlur}
				on:keydown={handleKeydown}
			>
				{displayTitle}
			</h3>
			{#if config.displayMeta}
				<div data-part class="meta">
					{#if data?.isUpcoming}
						<span>{$_('cards.planned_for', { values: { date: data?.startDate } })}</span>
					{:else if data?.isLive}
						<span>{$_('cards.viewers', { values: { viewers: data?.viewers } })}</span>
					{:else}
						<span>{$_('cards.views_time', { values: { views: data?.views } })} • {data?.time}</span>
					{/if}
				</div>
			{/if}

			{#if config.displayChannel}
				<div data-part class="channelContainer">
					<img src={data?.channelLogo} alt="youtube channel logo" />
					<span>{data?.channel}</span>
				</div>
			{/if}
		</div>
	</div>
</div>

<style lang="scss">
	.youtube-card {
		transition: all 0.3s;
		background-color: white;
		border-radius: calc(((0.5rem * var(--rounding, 1)) + calc(1rem * var(--spacing, 1))));
		padding: calc(1rem * var(--spacing, 1));
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		width: max-content;
		gap: 1rem;

		&.loading {
			animation: loadingEffectOpacity 1.5s ease-in-out infinite;
		}

		@keyframes loadingEffectOpacity {
			0% {
				opacity: 0.3;
			}
			50% {
				opacity: 0.6;
			}
			100% {
				opacity: 0.3;
			}
		}

		.navigation {
			position: absolute;
			bottom: 0;
			left: 0;
			height: 4px;
			width: 100%;
			z-index: 6;

			&::before {
				content: '';
				position: absolute;
				top: 0;
				left: 0;
				height: 100%;
				width: var(--progress, 50%);
			}
		}

		.info.narrow .meta span {
			white-space: normal;
		}

		.channelContainer {
			display: flex;
			flex-direction: row;
			align-items: center;
			gap: 0.7rem;
			margin-top: 12px;

			img {
				flex: none;
			}

			span {
				min-width: 0;
				overflow-wrap: anywhere;
				font-weight: bold;
				color: black;
				font-size: calc(1rem * var(--text-size, 1));
			}
		}

		.thumbnail {
			position: relative;
			border-radius: calc(0.5rem * var(--rounding, 1));
			overflow: hidden;
			background-position: center;
			background-size: cover;

			& > img {
				width: 100%;
				height: 100%;
				object-fit: cover;
			}

			.duration {
				position: absolute;
				bottom: 0;
				right: 0;
				display: inline-flex;
				padding: 3px 4px;
				border-radius: calc(4px * var(--rounding, 1));
				font-size: 0.75rem;
				margin: 0.5rem;
				font-weight: 500;
			}
		}

		.info {
			width: max-content;
			min-width: 176px;
			flex: auto;
			display: flex;
			flex-direction: row;
			flex-wrap: nowrap;

			> div {
				width: 100%;
				min-width: 0; // or a long line pushes the text out of the card
			}

			.meta {
				display: flex;
				flex-direction: column;
				justify-content: center;

				font-family: 'Roboto', 'Arial', sans-serif;
				font-size: calc(0.9rem * var(--text-size, 1));
				line-height: calc(1.5rem * var(--text-size, 1));
				font-weight: 400;
				margin: 4px 0 0 0;

				span {
					display: block;
					white-space: nowrap;
				}
			}

			img {
				height: 45px;
				border-radius: 50%;
				aspect-ratio: 1 / 1;
			}

			h3 {
				font-size: calc(1.03rem * var(--text-size, 1));
				display: -webkit-box;
				-webkit-line-clamp: 3;
				-webkit-box-orient: vertical;
				overflow: hidden;
				text-overflow: ellipsis;
			}

			.editable-title {
				cursor: text;
			}

			.editable-title:hover,
			.editable-title:focus {
				outline: 2px solid #1976d2;
				outline-offset: 2px;
				border-radius: 4px;
			}
		}
	}

	.dark {
		background-color: #0f0f0f;
		.navigation {
			width: 100%;
			background-color: #5e5e5ee8;

			&::before {
				width: var(--progress, 50%);
				background-color: #f00;
			}
		}

		.thumbnail {
			.duration {
				color: #fff;
				background-color: rgba(0, 0, 0, 0.6);
			}

			.live {
				background-color: rgba(204, 0, 0, 0.85) !important;
				font-weight: 600;
			}
		}

		.info {
			.meta {
				color: #aaa;
			}

			h3 {
				color: #f1f1f1;
			}

			.editable-title:hover,
			.editable-title:focus {
				outline: 2px solid #42a5f5;
				outline-offset: 2px;
				border-radius: 4px;
			}
		}

		.channelContainer {
			span {
				color: #f1f1f1;
			}
		}
	}

	.white,
	.light {
		.navigation {
			width: 100%;
			background-color: #5e5e5ee8;

			&::before {
				width: var(--progress, 50%);
				background-color: #f00;
			}
		}

		.thumbnail {
			.duration {
				color: #fff;
				background-color: rgba(0, 0, 0, 0.6);
			}

			.live {
				background-color: rgba(204, 0, 0, 0.85) !important;
				font-weight: 600;
			}
		}

		.info {
			.meta {
				color: #606060;
			}

			h3 {
				color: #0f0f0f;
			}

			.editable-title:hover,
			.editable-title:focus {
				outline: 2px solid #1976d2;
				outline-offset: 2px;
				border-radius: 4px;
			}
		}
	}
</style>
