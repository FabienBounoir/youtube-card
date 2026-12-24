<script>
	import Mobile from '$lib/themes/Mobile.svelte';
	import Computer from '../themes/Computer.svelte';
	import Channel from '../themes/Channel.svelte';
	import Comment from '../themes/Comment.svelte';
	import Likes from '../themes/Likes.svelte';
	import Subscribe from '../themes/Subscribe.svelte';
	import Page from '../themes/Page.svelte';
	import { _ } from 'svelte-i18n';
	import Fit from './Fit.svelte';
	import { fade } from 'svelte/transition';
	import { tintOf } from '$lib/tint';
	import { layoutOf, pageSize } from '$lib/video';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	/** @type {boolean} */
	export let loading;

	// The short side is always 360, so the default size (x2 = 3 px per unit) exports at 1080p.
	/** @type {Record<string, [number, number]>} */
	const scenes = { '16:9': [640, 360], '1:1': [360, 360], '9:16': [360, 640] };

	let stageWidth = 640;

	$: layout = layoutOf(config);
	$: isPage = layout !== 'card';
	$: isButton = ['likes', 'subscribe'].includes(config.style);

	// The tinted theme takes its colour from the main picture the card shows.
	$: tintSource =
		config.style === 'channel' || (isPage && config.style === 'subscribe')
			? (config.displayBanner && data?.banner) || data?.channelLogo
			: isButton && !isPage
				? data?.channelLogo
				: config.style === 'comment' && !isPage
					? data?.comment?.avatar || '/demo/viewer.svg'
					: data?.thumbnail;

	/** @type {string | null} */
	let tint = null;
	$: if (tintSource) {
		const source = tintSource;
		// A slower answer for a picture shown before must not win.
		tintOf(source).then((colour) => source === tintSource && (tint = colour));
	}

	$: scene = isButton || isPage ? undefined : scenes[config.scene];
	$: fit = scene ? Math.min(1, (stageWidth - 32) / scene[0], 520 / scene[1]) : 1;
	// it is the whole picture, so it takes the whole stage
	$: [pageWidth, pageHeight] = pageSize(config);
	$: pageFit = Math.min((stageWidth - 32) / pageWidth, 640 / pageHeight);
</script>

<div class="ambient" style={tint ? `--tint: ${tint}` : ''}>
	{#key data?.thumbnail}
		{#if data?.thumbnail}
			<div
				class="glow"
				transition:fade={{ duration: 500 }}
				style="background-image: url({data.thumbnail})"
			></div>
		{/if}
	{/key}

	<div
		class="stage"
		class:green-screen={(isButton && !isPage) || layout === 'rain'}
		bind:clientWidth={stageWidth}
	>
		{#if data}
			{#if isPage}
				<div class="fit" style="width: {pageWidth * pageFit}px; height: {pageHeight * pageFit}px">
					<div style="transform: scale({pageFit}); transform-origin: 0 0">
						<div class="frame page-frame" style="width: {pageWidth}px; height: {pageHeight}px">
							{#key `${config.style} ${layout} ${pageWidth}`}
								<Page {data} {config} {loading} />
							{/key}
						</div>
					</div>
				</div>
			{:else if scene}
				<div class="fit" style="width: {scene[0] * fit}px; height: {scene[1] * fit}px">
					<div style="transform: scale({fit}); transform-origin: 0 0">
						<div class="scene" style="width: {scene[0]}px; height: {scene[1]}px">
							<div class="backdrop" style="background-image: url({data.thumbnail})"></div>
							<div class="holder">
								{#if config.style === 'channel'}
									<Channel {data} {config} {loading} {scene} />
								{:else if config.style === 'comment'}
									<Comment {data} {config} {loading} {scene} />
								{:else}
									<Fit {scene}>
										{#if config.style === 'mobile'}
											<Mobile {data} bind:config {loading} narrow={scene[0] <= 360} />
										{:else}
											<div style="width: {Math.min(400, scene[0] - 32)}px">
												<Computer {data} bind:config {loading} />
											</div>
										{/if}
									</Fit>
								{/if}
							</div>
						</div>
					</div>
				</div>
			{:else if isButton}
				<!-- What the video export records. It keeps its size on small screens, where it is cropped. -->
				<div class="centered">
					<div class="frame">
						{#if config.style === 'likes'}
							<Likes {data} {config} {loading} />
						{:else}
							<Subscribe {data} {config} {loading} />
						{/if}
					</div>
				</div>
			{:else if config.style === 'channel'}
				<Channel {data} {config} {loading} room={stageWidth - 32} />
			{:else if config.style === 'comment'}
				<Comment {data} {config} {loading} room={stageWidth - 32} />
			{:else if config.style === 'mobile'}
				<Fit room={stageWidth - 32}>
					<Mobile {data} bind:config {loading} />
				</Fit>
			{:else}
				<Computer {data} bind:config {loading} />
			{/if}
		{/if}
	</div>
</div>
<p>
	{#if isPage}
		{$_('cards.page_hint')}
	{:else if isButton}
		{$_('cards.green_screen_info')}
	{:else if config.style === 'comment'}
		{#if !data?.comment}{$_('cards.comment_example')}{/if}
		{$_('cards.comment_hint')}
	{:else if config.style === 'channel'}
		{$_('cards.channel_hint')}
	{:else}
		{$_(config.greenScreen ? 'cards.swap_hint' : 'configuration.title_hint')}
	{/if}
</p>

<style lang="scss">
	.ambient {
		position: relative;
		isolation: isolate;
	}

	/* YouTube's ambient mode: the thumbnail lights the area around the stage */
	.glow {
		position: absolute;
		z-index: -1;
		inset: -12px;
		background-size: cover;
		background-position: center;
		filter: blur(56px) saturate(1.4);
		opacity: 0.5;
		pointer-events: none;
	}

	/* the "tinted" theme: dark, in the colour of the thumbnail */
	.ambient :global(.tinted) {
		/* the channel card rings its logo with this colour */
		--card: var(--tint, #0f0f0f) !important;
		background-color: var(--tint, #0f0f0f) !important;
	}

	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		place-items: center;
		min-height: 480px;
		padding: 1rem;
		border-radius: 1rem;
		/* the cards imitate YouTube, whatever font the interface uses */
		font-family: 'Roboto', sans-serif;
		background: repeating-conic-gradient(#161616 0% 25%, #222222 0% 50%) 0 0 / 24px 24px;

		position: relative;
		overflow: clip;

		&.green-screen {
			background: #00ff00;
		}
	}

	.centered {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
	}

	.frame {
		position: relative;
		display: grid;
		place-items: center;
		width: 640px;
		height: 360px;

		/* a see-through shadow would keep a green edge once keyed */
		:global(.likes-card),
		:global(.subscribe-card) {
			box-shadow: none;
		}
	}

	/* the cursor leaves the picture, as it does in the video */
	.page-frame {
		overflow: hidden;
	}

	.scene {
		position: relative;
		overflow: hidden;
		background: #0f0f0f;
	}

	.backdrop {
		position: absolute;
		inset: -40px;
		background-size: cover;
		background-position: center;
		filter: blur(20px) brightness(0.75);
	}

	.holder {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		place-items: center;
		padding: 16px;
	}

	p {
		margin-top: 0.75rem;
		text-align: center;
		font-size: 0.85rem;
		color: #c8c8c8;
	}

	@media (max-width: 700px) {
		.stage {
			min-height: 360px;
		}
	}
</style>
