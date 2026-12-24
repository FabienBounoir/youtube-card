<script>
	/**
	 * A simplified YouTube page that fills the picture, wide or tall: a channel, a video, a Short, a
	 * search, the comments to write in, or a rain of comments. perform.js clicks its buttons, so what
	 * is only there for show is not a button.
	 */
	import { _ } from 'svelte-i18n';
	import { initialColour, nameFor } from '$lib/anon';
	import ChannelName from '$lib/components/ChannelName.svelte';
	import LikeButton from '$lib/components/LikeButton.svelte';
	import SubscribeButton from '$lib/components/SubscribeButton.svelte';
	import { THUMB_OUTLINE } from '$lib/icons';
	import { rainLines, rainTiming } from '$lib/timeline';
	import { layoutOf, pageSize } from '$lib/video';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	/** @type {boolean} */
	export let loading;

	$: [width, height] = pageSize(config);
	$: tall = height > width;
	$: layout = layoutOf(config);
	/** @type {'search' | 'rain' | 'comment' | 'short' | 'subscribe' | 'likes'} */
	$: kind =
		layout === 'search' || layout === 'rain'
			? layout
			: tall && config.style !== 'comment'
				? 'short'
				: config.style;

	$: channel = data?.channel || $_('cards.channel_name');
	// Channels can hide their subscriber count: show nothing rather than a made-up number.
	$: subscribers =
		config.displayMeta &&
		data?.subscribers &&
		data.subscribers !== '0' &&
		$_('cards.subscribers', { values: { subscribers: data.subscribers } });
	$: details = [data?.handle, subscribers].filter(Boolean).join(' · ');
	$: likes = data?.likes && data.likes !== '0' ? data.likes : $_('cards.like');

	// A channel link brings no video: its latest one stands behind the buttons.
	$: picture = (data?.isChannel && data.videos?.[0]?.thumbnail) || data?.thumbnail;
	// The picture of a Short is wide, with the video in its middle; any other one is shown whole.
	$: isShort = /\/shorts\//.test(config.url ?? '');

	// Before it plays, a page shows its text, to be seen while it is edited.
	let writing = true;
	let posted = false;
	/** @type {'home' | 'results' | 'channel'} */
	let step = 'results';
	let raining = false;
	/** @type {string | null} what was typed so far, null for the whole text */
	let typed = null;
	/** Raised to put every button back as it was. */
	let run = 0;

	$: text = kind === 'search' ? channel : config.written || $_('cards.example_call');
	$: field = posted ? '' : typed ?? text;

	/** Sent by perform.js before the scene. */
	const restart = () => {
		writing = posted = false;
		step = 'home';
		typed = null;
		raining = true;
		run += 1;
	};

	const toggleField = () => {
		writing = !writing;
		posted = false;
		typed = null;
	};

	const post = () => {
		if (field && writing) posted = true;
	};

	$: lines = rainLines(config.rain || $_('cards.example_rain'));
	$: timing = rainTiming(lines.length, config.seconds, config.exitScreen !== false);
	$: columns = tall || lines.length < 4 ? 1 : 2;
</script>

<div
	class="page {config.theme === 'tinted' ? 'dark tinted' : config.theme} {kind}"
	class:loading
	class:tall
	class:raining
	style="width: {width}px; height: {height}px; --rounding: {Math.max(
		0,
		config.rounding
	)}; --text-size: {config.textSize}"
	data-length={kind === 'rain' ? timing.length : undefined}
	on:restart={restart}
	on:rest={() => (raining = false)}
>
	{#key run}
		{#if kind === 'subscribe' || (kind === 'search' && step === 'channel')}
			<div class="channel">
				{#if config.displayBanner && data?.banner}
					<img class="banner" src={data.banner} alt="" />
				{/if}
				<div class="who">
					<img class="logo" src={data?.channelLogo} alt="" />
					<div class="identity">
						<div class="name"><ChannelName name={channel} verified={config.verified} /></div>
						<div class="meta">{details}</div>
						<SubscribeButton {config} />
					</div>
				</div>
				<div class="tabs">
					{#each ['home', 'videos', 'shorts', 'playlists'] as tab, i}
						<span class:current={i === 0}>{$_(`cards.tab_${tab}`)}</span>
					{/each}
				</div>
			</div>
		{:else if kind === 'search'}
			<div class="bar">
				<svg class="youtube" viewBox="0 0 28 20" aria-hidden="true">
					<rect width="28" height="20" rx="5" fill="#ff0033" />
					<path d="M11 5.5v9l7.5-4.5z" fill="#fff" />
				</svg>
				<button
					type="button"
					class="query"
					class:writing
					data-text={text}
					aria-pressed={writing}
					on:click={toggleField}
					on:type={(event) => (typed = event.detail)}
				>
					{#if writing}{field}{#if step === 'home'}<i class="caret"></i>{/if}{:else}<span
							class="meta">{$_('cards.search')}</span
						>{/if}
				</button>
				<button
					type="button"
					class="go"
					title={$_('cards.search')}
					on:click={() => (step = writing && field ? 'results' : 'home')}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13zM15.5 15.5l5 5" />
					</svg>
				</button>
			</div>
			{#if step === 'results'}
				<div class="results">
					<button type="button" class="result" on:click={() => (step = 'channel')}>
						<span class="side"><img class="logo" src={data?.channelLogo} alt="" /></span>
						<span class="identity">
							<span class="name"><ChannelName name={channel} verified={config.verified} /></span>
							<span class="meta">{details}</span>
							{#if data?.description}<span class="meta about">{data.description}</span>{/if}
						</span>
						<SubscribeButton {config} live={false} />
					</button>
					{#each (data?.videos ?? []).slice(0, 2) as video}
						<div class="video">
							<img src={video.thumbnail} alt="" />
							<div class="identity">
								<strong>{video.title}</strong>
								<span class="meta">{channel}</span>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		{:else if kind === 'short'}
			<img class="behind" src={picture} alt="" />
			{#if !isShort}<img class="whole" src={picture} alt="" />{/if}
			<div class="shade"></div>
			<div class="rail">
				<div class="vote">
					<LikeButton {config} live={config.style === 'likes'} />
					{likes}
				</div>
				<span class="round">
					<svg class="down" viewBox="0 0 24 24" aria-hidden="true"><path d={THUMB_OUTLINE} /></svg>
				</span>
				<span class="round">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M4 3h16a2 2 0 0 1 2 2v17l-4-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
					</svg>
				</span>
				<span class="round">
					<svg viewBox="0 0 24 24" aria-hidden="true"
						><path d="M14 4l8 7.5-8 7.5v-4.5c-6 0-9.5 2-12 5.5 1-6 4.5-10.5 12-11.5z" /></svg
					>
				</span>
			</div>
			<div class="caption">
				<div class="who">
					<img class="logo" src={data?.channelLogo} alt="" />
					<ChannelName name={data?.handle || channel} verified={config.verified} />
					<SubscribeButton
						{config}
						live={config.style === 'subscribe' || !!config.combo}
						bell={config.style === 'likes'}
					/>
				</div>
				{#if !data?.isChannel}<div class="title">{config.customTitle || data?.title}</div>{/if}
			</div>
			<i class="played"></i>
		{:else if kind === 'likes'}
			<div class="watch">
				<div class="player">
					<img src={data?.thumbnail} alt="" />
					<i class="played"></i>
				</div>
				<strong class="title">{config.customTitle || data?.title}</strong>
				<div class="under">
					<img class="logo" src={data?.channelLogo} alt="" />
					<div class="identity">
						<ChannelName name={channel} verified={config.verified} />
						{#if subscribers}<div class="meta">{subscribers}</div>{/if}
					</div>
					<SubscribeButton {config} live={!!config.combo} bell />
					<!-- not an auto margin, which the video loses while something moves -->
					<i class="space"></i>
					<div class="votes">
						<LikeButton {config} label={likes} />
						<span class="dislike">
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d={THUMB_OUTLINE} /></svg>
						</span>
					</div>
				</div>
			</div>
			<!-- the videos YouTube suggests, as grey shapes -->
			<div class="suggestions" aria-hidden="true">
				{#each Array(5) as _suggestion}
					<div><b></b><i></i><i></i></div>
				{/each}
			</div>
		{:else if kind === 'rain'}
			<!-- The first one lands at the bottom, the others pile up on it. -->
			<div class="pile" style="grid-template-columns: repeat({columns}, minmax(0, 1fr))">
				{#each lines as line, i}
					<div
						class="drop"
						style="order: {-i}; --tilt: {[-1.6, 1.2, 0.8, -1.1][i % 4]}deg; --fall: {timing.falls[
							i
						]}ms; --leave: {timing.leaves[i]}ms"
					>
						<span class="initial" style="background: {initialColour(line + i)}"
							>{nameFor(line + i).charAt(1)}</span
						>
						<div class="identity">
							<strong>{nameFor(line + i)}</strong>
							<p>{line}</p>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="heading">
				<svg class="youtube" viewBox="0 0 28 20" aria-hidden="true">
					<rect width="28" height="20" rx="5" fill="#ff0033" />
					<path d="M11 5.5v9l7.5-4.5z" fill="#fff" />
				</svg>
				<strong>{$_('cards.comments')}</strong>
			</div>
			<div class="entry" class:long={text.length > 90}>
				<svg class="viewer" viewBox="0 0 40 40" aria-hidden="true">
					<circle cx="20" cy="20" r="20" />
					<path d="M20 8a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM8 33.5c1.5-5 6.5-8 12-8s10.5 3 12 8z" />
				</svg>
				<div class="write">
					<button
						type="button"
						class="field"
						class:writing
						data-text={text}
						aria-pressed={writing}
						on:click={toggleField}
						on:type={(event) => (typed = event.detail)}
					>
						{#if writing}{field}<i class="caret"></i>{:else}<span class="meta"
								>{$_('cards.comment_placeholder')}</span
							>{/if}
					</button>
					<div class="buttons">
						<span>{$_('cards.cancel')}</span>
						<button
							type="button"
							class="send"
							class:ready={writing && field}
							aria-disabled={!(writing && field)}
							on:click={post}>{$_('cards.add_comment')}</button
						>
					</div>
				</div>
			</div>
			{#if posted}
				<div class="entry posted" class:long={text.length > 90}>
					<svg class="viewer" viewBox="0 0 40 40" aria-hidden="true">
						<circle cx="20" cy="20" r="20" />
						<path d="M20 8a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM8 33.5c1.5-5 6.5-8 12-8s10.5 3 12 8z" />
					</svg>
					<div class="write">
						<div class="author">
							<strong>{$_('cards.you')}</strong> <span class="meta">{$_('cards.just_now')}</span>
						</div>
						<p>{text}</p>
					</div>
				</div>
			{/if}
		{/if}
	{/key}
</div>

<style lang="scss">
	.page {
		--card: #ffffff;
		--ink: #0f0f0f;
		--muted: #606060;
		--chip: #ececef;
		--line: #d9d9de;

		position: relative;
		overflow: hidden;
		font-size: calc(14px * var(--text-size, 1));
		line-height: 1.3;
		background-color: var(--card);
		background-image: radial-gradient(circle, rgba(15, 15, 40, 0) 45%, rgba(15, 15, 40, 0.07) 100%);
		color: var(--ink);

		&.dark {
			--card: #0f0f0f;
			--ink: #f1f1f1;
			--muted: #aaaaaa;
			/* opaque, so the burst stays hidden behind the buttons */
			--chip: color-mix(in srgb, var(--card) 86%, white);
			--line: color-mix(in srgb, var(--card) 78%, white);

			background-image: radial-gradient(circle, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0));
		}

		&.loading {
			opacity: 0.5;
		}
	}

	button {
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
		user-select: none;
		font-family: inherit;
		font-size: inherit;
	}

	.meta {
		color: var(--muted);
	}

	.logo {
		flex: none;
		border-radius: 50%;
		object-fit: cover;
	}

	.identity {
		min-width: 0;
	}

	.youtube {
		flex: none;
		width: 34px;
		height: 24px;
	}

	.caret {
		border-right: 1.5px solid var(--ink);
	}

	/* ---- the channel */
	.channel {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 20px;
		height: 100%;
		padding: 0 38px;

		.banner {
			display: block;
			flex: none;
			width: 100%;
			height: 93px;
			border-radius: calc(10px * var(--rounding, 1));
			object-fit: cover;
		}

		.who {
			display: flex;
			align-items: center;
			gap: 20px;
		}

		.logo {
			width: 104px;
			height: 104px;
		}

		.name {
			font-size: 2em;
			line-height: 1.2;
		}

		.meta {
			margin: 2px 0 10px;
		}

		.tall & {
			justify-content: flex-start;
			padding: 26px 20px 0;

			.banner {
				height: 54px;
			}

			.who {
				gap: 14px;
			}

			.logo {
				width: 88px;
				height: 88px;
			}

			.name {
				font-size: 1.7em;
			}

			.tabs {
				gap: 22px;
			}
		}
	}

	.tabs {
		display: flex;
		gap: 30px;
		border-bottom: 1px solid var(--line);
		color: var(--muted);

		span {
			padding-bottom: 8px;
			border-bottom: 2px solid transparent;
		}

		.current {
			border-color: var(--ink);
			color: var(--ink);
			font-weight: 500;
		}
	}

	/* ---- the search */
	.bar {
		display: flex;
		align-items: center;
		padding: 18px 28px 14px;

		.youtube {
			margin-right: 24px;
		}

		.tall & {
			padding: 26px 16px 16px;

			.youtube {
				margin-right: 12px;
			}
		}
	}

	.query {
		--round: calc(20px * var(--rounding, 1));

		flex: 1;
		min-width: 0;
		height: 38px;
		overflow: hidden;
		padding: 0 18px;
		border: 1px solid var(--line);
		border-radius: var(--round) 0 0 var(--round);
		font-size: 1.15em;
		text-align: left;
		white-space: pre;
		cursor: text;

		&.writing {
			border-color: #3ea6ff;
		}
	}

	.go {
		--round: calc(20px * var(--rounding, 1));

		display: grid;
		flex: none;
		place-items: center;
		width: 56px;
		height: 38px;
		border: 1px solid var(--line);
		border-left: 0;
		border-radius: 0 var(--round) var(--round) 0;
		background: var(--chip);

		svg {
			width: 22px;
			height: 22px;
			fill: none;
			stroke: currentColor;
			stroke-width: 1.8;
			stroke-linecap: round;
		}
	}

	.results {
		display: grid;
		gap: 14px;
		padding: 4px 28px;
		animation: arrive 450ms ease-out;

		.tall & {
			gap: 18px;
			padding: 4px 16px;
		}
	}

	.result,
	.video {
		display: flex;
		align-items: center;
		gap: 18px;
		width: 100%;
		text-align: left;

		.identity {
			display: grid;
			flex: 1;
			gap: 3px;
		}

		.tall & {
			gap: 12px;
		}
	}

	.result {
		padding: 10px 0 18px;
		border-bottom: 1px solid var(--line);

		.side {
			display: flex;
			flex: none;
			justify-content: center;
			width: 170px;
		}

		.logo {
			width: 96px;
			height: 96px;
		}

		.name {
			font-size: 1.35em;
		}

		.about {
			overflow: hidden;
			font-size: 0.85em;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.tall & {
			.side {
				width: 64px;
			}

			.logo {
				width: 64px;
				height: 64px;
			}

			.name {
				font-size: 1.2em;
			}

			.meta {
				font-size: 0.85em;
			}
		}
	}

	.video {
		align-items: flex-start;

		img {
			flex: none;
			width: 170px;
			height: 96px;
			border-radius: calc(9px * var(--rounding, 1));
			object-fit: cover;
		}

		strong {
			font-size: 1.1em;
			font-weight: 500;
		}

		.tall & {
			flex-direction: column;

			img {
				width: 100%;
				height: 184px;
			}
		}
	}

	/* ---- the Short: white on the picture, whatever the theme */
	.page.short {
		--card: #0f0f0f;
		--ink: #ffffff;
		--muted: #d0d0d0;
		--chip: #33343a;

		background: #0f0f0f;
	}

	.behind {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.behind:has(+ .whole) {
		/* larger, to push the black bars and the blurred edges out */
		transform: scale(1.5);
		filter: blur(16px) brightness(0.65);
	}

	.whole {
		position: absolute;
		/* above the buttons */
		top: 82px;
		left: 0;
		width: 360px;
		height: 203px;
		object-fit: cover;
	}

	.shade {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		height: 240px;
		background-image: linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.7));
	}

	.rail {
		position: absolute;
		right: 12px;
		bottom: 104px;
		display: grid;
		justify-items: center;
		gap: 14px;
	}

	.vote {
		display: grid;
		justify-items: center;
		gap: 4px;
		font-size: 12px;
		font-weight: 500;
	}

	.round {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--chip);

		svg {
			width: 22px;
			height: 22px;
			fill: currentColor;
		}

		.down {
			transform: rotate(180deg);
		}
	}

	.caption {
		position: absolute;
		bottom: 24px;
		left: 14px;
		width: 332px;

		.who {
			display: flex;
			align-items: center;
			gap: 9px;
			font-size: 13px;
		}

		.logo {
			width: 34px;
			height: 34px;
		}

		.title {
			overflow: hidden;
			margin-top: 10px;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	}

	/* how far the video is */
	.played {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 38%;
		height: 3px;
		background: #ff0033;
	}

	/* ---- the video */
	.likes {
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 18px;
		padding-top: 22px;
		font-size: calc(12px * var(--text-size, 1));

		.watch {
			width: 432px;
		}

		.title {
			display: block;
			overflow: hidden;
			margin: 9px 0 7px;
			font-size: 1.4em;
			line-height: 1.3;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.under {
			display: flex;
			align-items: center;
			gap: 9px;
			line-height: 1.25;
		}

		.logo {
			width: 32px;
			height: 32px;
		}

		.meta {
			font-size: 0.85em;
			white-space: nowrap;
		}
	}

	.player {
		position: relative;
		width: 432px;
		height: 243px;
		overflow: hidden;
		border-radius: calc(10px * var(--rounding, 1));

		img {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}

	.space {
		flex: 1;
	}

	.votes {
		display: flex;
		flex: none;
	}

	.dislike {
		--round: calc(20px * var(--rounding, 1));

		display: flex;
		align-items: center;
		height: 2.5em;
		padding: 0 0.9em;
		border-left: 1px solid var(--line);
		border-radius: 0 var(--round) var(--round) 0;
		background: var(--chip);

		svg {
			width: 1.6em;
			height: 1.6em;
			fill: currentColor;
			transform: rotate(180deg);
		}
	}

	.suggestions {
		display: grid;
		gap: 13px;
		width: 118px;

		b,
		i {
			display: block;
			border-radius: calc(6px * var(--rounding, 1));
			background: var(--chip);
		}

		b {
			height: 56px;
		}

		i {
			height: 5px;
			margin-top: 5px;
		}

		i + i {
			width: 60%;
		}
	}

	/* ---- the rain, on the green of the stage or of the video */
	.page.rain {
		font-size: calc(16px * var(--text-size, 1));
		background: none !important;
	}

	.pile {
		display: grid;
		align-content: center;
		justify-content: center;
		gap: 12px 14px;
		width: 100%;
		height: 100%;
		padding: 16px 22px;
	}

	.drop {
		display: flex;
		gap: 10px;
		width: 100%;
		max-width: 400px;
		justify-self: center;
		padding: 10px 14px;
		border-radius: calc(14px * var(--rounding, 1));
		background: var(--card);
		transform: rotate(var(--tilt));

		strong {
			font-size: 0.85em;
			font-weight: 500;
			color: var(--muted);
		}

		p {
			line-height: 1.25;
			overflow-wrap: anywhere;
		}

		/* Nothing fades: on a green screen, what is see-through turns green. */
		.raining & {
			animation:
				fall 650ms var(--fall) both,
				leave 450ms cubic-bezier(0.5, 0, 0.9, 0.5) var(--leave) forwards;
		}
	}

	.initial {
		display: grid;
		flex: none;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		color: #ffffff;
		font-size: 17px;
	}

	/* ---- the comments */
	.comment {
		padding: 38px 42px;
		font-size: calc(19px * var(--text-size, 1));

		&.tall {
			padding: 90px 20px 0;
			font-size: calc(17px * var(--text-size, 1));
		}
	}

	.heading {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 30px;
		font-size: 1.3em;
	}

	.entry {
		display: flex;
		gap: 16px;

		&.long {
			font-size: 0.8em;
		}

		.tall & {
			gap: 12px;
		}

		.tall &.long {
			font-size: 0.9em;
		}
	}

	.viewer {
		flex: none;
		width: 40px;
		height: 40px;
		fill: var(--line);

		path {
			fill: var(--card);
		}
	}

	.write {
		flex: 1;
		min-width: 0;
	}

	.field {
		display: block;
		width: 100%;
		min-height: 40px;
		padding: 5px 0 7px;
		border-bottom: 1px solid var(--muted);
		line-height: 1.35;
		text-align: left;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		cursor: text;

		&.writing {
			border-bottom: 2px solid var(--ink);
		}
	}

	.buttons {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 22px;
		margin-top: 12px;
		font-size: 15px;
		font-weight: 500;

		.tall & {
			gap: 14px;
			font-size: 14px;
		}
	}

	.send {
		padding: 0 1.2em;
		border-radius: calc(20px * var(--rounding, 1));
		background: var(--chip);
		color: var(--muted);
		font-weight: 500;
		line-height: 2.5;
		white-space: nowrap;

		&.ready {
			background: #065fd4;
			color: #ffffff;
		}
	}

	.posted {
		margin-top: 16px;
		animation: arrive 450ms ease-out;

		p {
			white-space: pre-wrap;
			overflow-wrap: anywhere;
		}
	}

	.author {
		font-size: 15px;

		strong {
			font-weight: 500;
		}
	}

	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
	}

	/* down, squeezed by the landing, then still */
	@keyframes fall {
		0% {
			transform: translateY(-700px) rotate(calc(var(--tilt) * -5));
			animation-timing-function: cubic-bezier(0.4, 0, 0.9, 0.7);
		}
		55% {
			transform: translateY(5px) rotate(var(--tilt)) scale(1.04, 0.92);
			animation-timing-function: ease-out;
		}
		78% {
			transform: translateY(-7px) rotate(var(--tilt)) scale(0.99, 1.02);
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: rotate(var(--tilt));
		}
	}

	@keyframes leave {
		to {
			translate: 0 750px;
		}
	}
</style>
