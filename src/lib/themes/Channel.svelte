<script>
	import { _ } from 'svelte-i18n';
	import Fit from '$lib/components/Fit.svelte';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	/** @type {boolean} */
	export let loading;

	export let room = 640;

	/** @type {[number, number] | undefined} */
	export let scene = undefined;

	$: banner = config.displayBanner && data?.banner;
	$: videos = (config.displayVideos && data?.videos) || [];
	// Side by side, thumbnails would be tiny in a square or vertical picture, and fewer than three
	// would leave a hole.
	$: stacked = videos.length < 3 || (!!scene && scene[0] <= 360);
	$: width = videos.length && !stacked ? 680 : banner || videos.length ? 440 : 0;
	$: stats = [
		data?.subscribers &&
			data.subscribers !== '0' &&
			$_('cards.subscribers', { values: { subscribers: data.subscribers } }),
		data?.videoCount &&
			data.videoCount !== '0' &&
			$_('cards.videos', { values: { videos: data.videoCount } })
	].filter(Boolean);
</script>

<Fit {room} {scene}>
	<div
		class="channel-card {config.theme}"
		class:loading
		class:stacked
		style="{width ? `width: ${width}px;` : ''} --rounding: {config.advanced
			? Math.max(0, config.rounding)
			: 1}; --text-size: {config.advanced ? config.textSize : 1}; --spacing: {config.advanced
			? config.spacing
			: 1};"
	>
		{#if banner}<img class="banner" src={banner} alt="" />{/if}

		<div class="who" class:overlap={banner}>
			<img class="logo" src={data?.channelLogo} alt="" />
			<!-- The logo is no part of its own: it overlaps the banner, and parts need a plain background. -->
			<div data-part class="text">
				<strong>{data?.channel}</strong>
				<span>
					{#if config.displayMeta && stats.length}{stats.join(' • ')}{:else}{data?.handle ??
							''}{/if}
				</span>
			</div>
		</div>

		{#if videos.length}
			<div class="videos">
				{#each videos as video}
					<div data-part class="video">
						<img src={video.thumbnail} alt="" />
						<p>{video.title}</p>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</Fit>

<style lang="scss">
	.channel-card {
		--card: #ffffff;
		--ink: #0f0f0f;
		--muted: #606060;

		display: grid;
		gap: 1.1rem;
		padding: calc(1rem * var(--spacing, 1));
		border-radius: calc(1.25rem * var(--rounding, 1));
		background: var(--card);
		color: var(--ink);

		&.dark {
			--card: #0f0f0f;
			--ink: #f1f1f1;
			--muted: #aaaaaa;
		}

		&.loading {
			opacity: 0.5;
		}
	}

	.banner {
		display: block;
		width: 100%;
		aspect-ratio: 5.6;
		border-radius: calc(0.75rem * var(--rounding, 1));
		object-fit: cover;
	}

	.who {
		display: flex;
		align-items: center;
		gap: 1rem;

		&.overlap {
			align-items: flex-end;
			margin-top: -3.6rem;
			padding-left: 0.75rem;

			.logo {
				width: 100px;
				height: 100px;
				border: 4px solid var(--card);
				background: var(--card);
			}
		}
	}

	.logo {
		flex: none;
		width: 72px;
		height: 72px;
		border-radius: 50%;
		object-fit: cover;
	}

	.text {
		display: grid;
		gap: 0.1rem;
		min-width: 0;
		padding-bottom: 0.15rem;
		font-size: calc(0.95rem * var(--text-size, 1));
		line-height: 1.3;
		color: var(--muted);

		strong {
			overflow: hidden;
			font-size: 1.6em;
			font-weight: 700;
			line-height: 1.2;
			color: var(--ink);
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	}

	.videos {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.8rem;
	}

	.video {
		img {
			display: block;
			width: 100%;
			aspect-ratio: 16 / 9;
			border-radius: calc(0.6rem * var(--rounding, 1));
			/* YouTube's 480x360 thumbnails have black bars, which this crops */
			object-fit: cover;
		}

		p {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			overflow: hidden;
			margin-top: 0.5rem;
			font-size: calc(0.9rem * var(--text-size, 1));
			font-weight: 500;
			line-height: 1.3;
		}
	}

	.stacked {
		.videos {
			grid-template-columns: 1fr;
		}

		.video {
			display: grid;
			grid-template-columns: 150px minmax(0, 1fr);
			align-items: center;
			gap: 0.8rem;

			p {
				-webkit-line-clamp: 3;
				line-clamp: 3;
				margin: 0;
				font-size: calc(1rem * var(--text-size, 1));
			}
		}
	}
</style>
