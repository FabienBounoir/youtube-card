<script>
	import { _ } from 'svelte-i18n';
	import Burst from '$lib/components/Burst.svelte';

	/**
	 * @type {{ initial: boolean, thumbnail: string, channelLogo: string, title: string, channel: string, views: string, time: string, duration: string , isLive: boolean, isUpcoming: boolean, startDate: string, viewers: string, likes?: string, subscribers?: string }}
	 */
	export let data;

	/**
	 * @type {{ initial: boolean, displayChannel: boolean, duration: number, displayMeta: boolean, theme: string, displayDuration: boolean, rounding: number, textSize: number, advanced: boolean, spacing: number, greenScreen: boolean, customTitle?: string, displayChannelName: boolean }}
	 */
	export let config;

	/**
	 * @type {boolean}
	 */
	export let loading;

	// Channels can hide their subscriber count: show nothing rather than a made-up number.
	$: hasSubscribers = config.displayMeta && data?.subscribers && data.subscribers !== '0';

	const play =
		'M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM10 8.5v7l6-3.5z';

	let isSubscribed = false;
	let showNotifications = false;
	let bellTouched = false;
	let subscriptions = 0;

	function toggleSubscribe() {
		isSubscribed = !isSubscribed;
		showNotifications = false;
		bellTouched = false;
		if (isSubscribed) subscriptions += 1;
	}

	function toggleNotifications() {
		showNotifications = !showNotifications;
		bellTouched = true;
	}
</script>

<div
	class="subscribe-card {config.theme} {loading ? 'loading' : ''}"
	style="--text-size: {config.advanced ? config.textSize : 1}; --rounding: {config.advanced
		? config.rounding
		: 1}; --spacing: {config.advanced ? config.spacing : 1};"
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
		<div class="subscribe-actions">
			<div class="subscribe-button-wrapper">
				<button
					class="subscribe-button"
					class:subscribed={isSubscribed}
					aria-pressed={isSubscribed}
					on:click={toggleSubscribe}
					type="button"
					style="font-size: calc(0.75rem * var(--text-size, 1));"
				>
					<!-- Both labels share one cell, so the button keeps its width when the text changes. -->
					<span class:hidden={isSubscribed}>{$_('cards.subscribe')}</span>
					<span class:hidden={!isSubscribed}>{$_('cards.subscribed')}</span>
				</button>

				{#key subscriptions}
					{#if isSubscribed}
						<Burst icon={play} colors={['#ff0033', '#ffc800', '#ff0033', '#ff7a1a']} />
					{/if}
				{/key}
			</div>

			{#if isSubscribed}
				<div class="bell" style="--ring-delay: {bellTouched ? 0 : 900}ms">
					<button
						class="notification-button"
						class:active={showNotifications}
						on:click={toggleNotifications}
						type="button"
						aria-pressed={showNotifications}
						title={showNotifications
							? $_('cards.all_notifications')
							: $_('cards.personalized_notifications')}
					>
						<!-- A new icon is mounted on each click, which replays the ring. -->
						{#key showNotifications}
							<svg viewBox="0 0 24 24" width="20" height="20" class="bell-icon">
								<path
									d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"
									fill="currentColor"
								/>
								{#if !showNotifications}
									<path
										d="M4 4l16 16"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
									/>
								{/if}
							</svg>
						{/key}
					</button>
				</div>
			{/if}
		</div>
	</div>
</div>

<style lang="scss">
	.subscribe-card {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		position: relative;
		padding: calc(1rem * var(--spacing, 1));
		border-radius: calc(12px * var(--rounding, 1));

		&.loading {
			animation: pulse 2s ease-in-out infinite;
		}

		@keyframes pulse {
			0%,
			100% {
				opacity: 0.9;
			}
			50% {
				opacity: 1;
			}
		}

		.channel-info {
			display: flex;
			align-items: center;
			gap: 0.75rem;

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

		.subscribe-actions {
			display: flex;
			align-items: center;
		}

		.subscribe-button-wrapper {
			display: flex;
			position: relative;
			isolation: isolate; // keeps the burst above the card but behind the button
		}

		.subscribe-button {
			display: inline-grid;
			place-items: center;
			padding: 0.5rem 1rem;
			min-height: 32px;
			border: none;
			border-radius: calc(18px * var(--rounding, 1));
			cursor: pointer;
			user-select: none;
			font-family: 'Roboto', sans-serif;
			font-weight: 500;
			line-height: 1.2;
			text-transform: uppercase;
			letter-spacing: 0.0125em;

			span {
				grid-area: 1 / 1;
			}

			.hidden {
				visibility: hidden;
			}

			&:active {
				scale: 0.94;
			}

			&.subscribed {
				animation: pop 450ms ease-out;
			}
		}

		.bell {
			display: flex;
			justify-content: flex-end;
			width: 40px;
			transform-origin: left center;
			// it widens the card and shifts the button, so it waits for the burst to end
			animation: reveal 300ms ease-out 650ms both;
		}

		.notification-button {
			display: grid;
			place-items: center;
			flex: none;
			width: 32px;
			height: 32px;
			border: none;
			border-radius: 50%;
			cursor: pointer;

			&:active {
				scale: 0.92;
			}
		}

		.bell-icon {
			transform-origin: 50% 10%;
			animation: ring 700ms ease-out var(--ring-delay, 0ms);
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

		@keyframes reveal {
			from {
				width: 0;
				scale: 0;
			}
		}

		@keyframes ring {
			0%,
			100% {
				transform: none;
			}
			15% {
				transform: rotate(22deg);
			}
			35% {
				transform: rotate(-18deg);
			}
			55% {
				transform: rotate(12deg);
			}
			75% {
				transform: rotate(-6deg);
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

		.subscribe-button {
			background-color: #cc0000;
			color: #ffffff;

			&.subscribed {
				background-color: #f2f2f2;
				color: #0f0f0f;

				&:hover {
					background-color: #e5e5e5;
				}

				&:active {
					background-color: #d9d9d9;
				}
			}

			&:hover {
				background-color: #b30000;
			}

			&:active {
				background-color: #990000;
			}
		}

		.notification-button {
			background-color: #f2f2f2;
			color: #0f0f0f;

			&:hover {
				background-color: #e5e5e5;
			}

			&:active {
				background-color: #d9d9d9;
			}

			&.active {
				background-color: #0f0f0f;
				color: #f1f1f1;

				&:hover {
					background-color: #272727;
				}

				&:active {
					background-color: #3a3a3a;
				}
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

		.subscribe-button {
			background-color: #cc0000;
			color: #ffffff;

			&.subscribed {
				background-color: #272727;
				color: #f1f1f1;

				&:hover {
					background-color: #3a3a3a;
				}

				&:active {
					background-color: #202020;
				}
			}

			&:hover {
				background-color: #b30000;
			}

			&:active {
				background-color: #990000;
			}
		}

		.notification-button {
			background-color: #272727;
			color: #f1f1f1;

			&:hover {
				background-color: #3a3a3a;
			}

			&:active {
				background-color: #202020;
			}

			&.active {
				background-color: #f1f1f1;
				color: #0f0f0f;

				&:hover {
					background-color: #e5e5e5;
				}

				&:active {
					background-color: #d9d9d9;
				}
			}
		}
	}
</style>
