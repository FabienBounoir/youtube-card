<script>
	import { _ } from 'svelte-i18n';
	import Burst from '$lib/components/Burst.svelte';
	import { THUMB, THUMB_OUTLINE } from '$lib/icons';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	/**
	 * @type {boolean}
	 */
	export let loading;

	// Channels can hide their subscriber count: show nothing rather than a made-up number.
	$: hasSubscribers = config.displayMeta && data?.subscribers && data.subscribers !== '0';

	let isLiked = false;
	let likes = 0;

	function toggleLike() {
		isLiked = !isLiked;
		if (isLiked) likes += 1;
	}
</script>

<div
	class="likes-card {config.theme === 'tinted' ? 'dark tinted' : config.theme} {loading
		? 'loading'
		: ''}"
	style="--text-size: {config.textSize}; --rounding: {config.rounding}; --spacing: {config.spacing};"
>
	<div class="channel-info">
		{#if config.displayChannel}
			<img src={data?.channelLogo} alt="channel logo" class="channel-avatar" />
		{/if}
		{#if config.displayChannelName || hasSubscribers}
			<div class="channel-details">
				{#if config.displayChannelName}
					<div class="channel-name" style="font-size: calc(0.875rem * var(--text-size, 1));">
						{data?.channel || $_('cards.channel_name')}
					</div>
				{/if}
				{#if hasSubscribers}
					<div class="subscriber-count" style="font-size: calc(0.75rem * var(--text-size, 1));">
						{$_('cards.subscribers', { values: { subscribers: data.subscribers } })}
					</div>
				{/if}
			</div>
		{/if}
		<div class="likes-actions">
			<button
				class="likes-button"
				class:active={isLiked}
				data-sound="pop"
				on:click={toggleLike}
				type="button"
				aria-pressed={isLiked}
				title={$_('cards.like')}
			>
				<svg class="like-icon" viewBox="0 0 24 24" width="20" height="20">
					<path d={isLiked ? THUMB : THUMB_OUTLINE} fill="currentColor" />
				</svg>
				<span class="likes-count" style="font-size: calc(0.75rem * var(--text-size, 1));">
					{data?.likes && data.likes !== '0' ? data.likes : $_('cards.like')}
				</span>
			</button>

			{#key likes}
				{#if isLiked && config.burst !== 'none'}
					<Burst
						icon={THUMB}
						colors={['#065fd4', '#ff0033', '#ffc800', '#3ea6ff']}
						soft={config.burst === 'soft'}
					/>
				{/if}
			{/key}
		</div>
	</div>
</div>

<style lang="scss">
	.likes-card {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		position: relative;
		padding: calc(1rem * var(--spacing, 1));
		border-radius: calc(12px * var(--rounding, 1));
		overflow: visible;

		&.loading {
			animation: pulse 2s ease-in-out infinite;
		}

		@keyframes pulse {
			0%,
			100% {
				opacity: 0.8;
			}
			50% {
				opacity: 1;
			}
		}

		.channel-info {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			overflow: visible;

			.channel-avatar {
				width: 40px;
				height: 40px;
				border-radius: 50%;
				object-fit: cover;
			}

			.channel-details {
				display: flex;
				flex-direction: column;
				min-width: 0;

				.channel-name {
					font-weight: 500;
					font-family: 'Roboto', sans-serif;
					line-height: 1.2;
					white-space: nowrap;
					overflow: hidden;
					text-overflow: ellipsis;
				}

				.subscriber-count {
					font-weight: 400;
					font-family: 'Roboto', sans-serif;
					line-height: 1.2;
					opacity: 0.7;
				}
			}
		}

		.likes-actions {
			display: flex;
			position: relative;
			isolation: isolate; // keeps the burst above the card but behind the button
		}

		.likes-button {
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
			padding: 0.5rem 0.75rem;
			min-height: 36px;
			border: none;
			border-radius: calc(18px * var(--rounding, 1));
			cursor: pointer;
			user-select: none;

			.likes-count {
				font-weight: 500;
				font-family: 'Roboto', sans-serif;
				line-height: 1.2;
			}

			&:active {
				scale: 0.94;
			}

			&.active {
				animation: pop 450ms ease-out;

				.like-icon {
					transform-origin: 20% 90%;
					animation: thumb 550ms ease-out;
				}
			}
		}

		@keyframes pop {
			0% {
				scale: 0.9;
			}
			35% {
				scale: 1.12;
			}
			70% {
				scale: 0.98;
			}
			100% {
				scale: 1;
			}
		}

		@keyframes thumb {
			0% {
				transform: rotate(18deg) scale(0.8);
			}
			40% {
				transform: rotate(-22deg) scale(1.25);
			}
			70% {
				transform: rotate(6deg) scale(1);
			}
			100% {
				transform: none;
			}
		}
	}

	// Thème clair/blanc (YouTube standard)
	.light,
	.white {
		background-color: #ffffff;
		color: #0f0f0f;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

		.channel-details {
			.channel-name {
				color: #0f0f0f;
			}

			.subscriber-count {
				color: #606060;
			}
		}

		.likes-button {
			background-color: rgba(0, 0, 0, 0.05);
			color: #0f0f0f;

			&:hover {
				background-color: rgba(0, 0, 0, 0.1);
			}

			&:active {
				background-color: rgba(0, 0, 0, 0.15);
			}

			&.active {
				background: #065fd4;
				color: #ffffff;
			}
		}
	}

	// Thème sombre (YouTube dark mode)
	.dark {
		background-color: #0f0f0f;
		color: #f1f1f1;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);

		.channel-details {
			.channel-name {
				color: #f1f1f1;
			}

			.subscriber-count {
				color: #aaa;
			}
		}

		.likes-button {
			background-color: rgba(255, 255, 255, 0.1);
			color: #f1f1f1;

			&:hover {
				background-color: rgba(255, 255, 255, 0.15);
			}

			&:active {
				background-color: rgba(255, 255, 255, 0.2);
			}

			// opaque, so the burst stays hidden behind it
			&.active {
				background: #263850;
				color: #3ea6ff;
			}
		}
	}
</style>
