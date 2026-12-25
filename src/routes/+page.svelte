<script>
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import Configuration from '$lib/components/Configuration.svelte';
	import Card from '$lib/components/Card.svelte';
	import TrustedBy from '$lib/components/TrustedBy.svelte';
	import { CUSTOM_DEFAULTS } from '$lib/defaults';
	import { demoCard } from '$lib/demo';
	import { snacks } from '$lib/stores/snacks';
	import {
		cardKey,
		decodeConfig,
		encodeConfig,
		findChannel,
		findCommentId,
		findVideoId,
		isPageLayout,
		layoutOf
	} from '$lib/video';

	/** @type {any} */
	let data = null;

	/** @type {any} */
	let config = {
		version: 3, // raise it, and add a step to migrate(), when a new default has to reach returning visitors
		style: 'computer',
		theme: 'white',
		scene: null,
		layout: 'card', // see LAYOUTS
		pageFormat: '16:9', // or '9:16'
		combo: false, // after the like, subscribe and ring the bell
		rain: '', // the comments that fall, one per line
		rainSource: 'mine', // or 'video', for its real comments
		countFrom: null, // null: see countRange()
		countTo: null,
		nextUrl: '', // the video to watch next
		camera: 'zoom',
		sounds: false,
		written: '', // the comment typed on that page
		verified: false, // YouTube's API does not tell
		displayChannel: true,
		displayChannelName: true,
		commentFormat: 'wide',
		maxLines: 4, // of a comment; 0 shows all of it
		displayAuthor: true,
		displayBanner: true,
		displayVideos: true,
		displayMeta: true,
		displayCursor: true,
		...CUSTOM_DEFAULTS,
		// Animation tab
		pace: 'normal',
		place: 'center',
		videoSize: 66,
		exitScreen: true,
		handFrom: 'bottom-right',
		burst: 'strong',
		displayDuration: true,
		duration: 0,
		size: 2,
		motion: 'bounce',
		seconds: 4, // an animated card stays on screen
		greenScreen: false,
		autoPaste: false
	};

	/** @type {{ url: string, title: string, thumbnailUrl: string }[]} */
	let recent = [];

	let url = '';

	/** @type {HTMLInputElement} */
	let linkInput;

	let loading = false;
	let mounted = false;
	let lastRequest = 0;
	/** The card being loaded, and the last one whose missing details were asked for. */
	let pending = '';
	let completed = '';

	$: if (mounted) save('config', config);
	$: if (mounted && config.url) save('data', data);
	$: if (mounted) save('recent', recent);
	$: if (mounted) updateAddress(config);

	/**
	 * @param {string} key
	 * @param {any} value
	 */
	const save = (key, value) => {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {
			// storage full or blocked: the page still works, it just forgets
		}
	};

	/** @param {string} key */
	const load = (key) => {
		try {
			return JSON.parse(localStorage.getItem(key) || 'null');
		} catch {
			return null;
		}
	};

	/** @param {any} config */
	const updateAddress = (config) => {
		try {
			const params = new URLSearchParams({ config: encodeConfig(config) });
			history.replaceState(history.state, '', `?${params}`);
		} catch {
			// Safari limits how often the address can change
		}
	};

	/**
	 * Whether a style shows the banner or the latest videos, which are not always loaded.
	 * @param {string} style
	 * @param {any} config
	 */
	const needsBanner = (style, config) =>
		style === 'channel' ||
		(style === 'subscribe' && isPageLayout({ ...config, style })) ||
		// for the other videos
		(style === 'likes' && layoutOf({ ...config, style }) === 'next');

	/** @param {object} body */
	const fetchInfo = async (body) => {
		const response = await fetch(`/_api/info`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...body, language: navigator.language })
		});
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return response.json();
	};

	/**
	 * @param {string} link
	 * @param {boolean} notify
	 * @param {boolean} keepStyle by default, the style follows the kind of link
	 */
	const loadVideo = async (link, notify = true, keepStyle = false) => {
		const videoId = findVideoId(link);
		const channel = videoId ? null : findChannel(link);
		if (!videoId && !channel) {
			if (notify) snacks.error($_('configuration.invalid_url'));
			return;
		}
		// Pasting a link then pressing Enter asks for the same card twice.
		if (loading && pending === cardKey(link)) return;

		const commentId = findCommentId(link);
		let style = config.style;
		if (keepStyle) {
			// the style came with the link or the last visit
		} else if (commentId) style = 'comment';
		else if (channel) {
			if (style !== 'subscribe') style = 'channel';
		} else if (
			(style === 'comment' && !isPageLayout(config)) ||
			(style === 'channel' && data?.isChannel)
		) {
			// back from a link that had picked the style by itself
			style = 'computer';
		}

		const request = ++lastRequest;
		pending = cardKey(link);
		loading = true;
		try {
			const video = await fetchInfo({
				videoId,
				commentId,
				channel,
				full: needsBanner(style, config),
				popular: config.channelVideos === 'popular'
			});
			if (request !== lastRequest) return;

			// A title typed for another video must not stay on this one.
			if (findVideoId(config.url) !== videoId) config.customTitle = undefined;
			// the page shows a comment to write, not the one of the link
			if (commentId && !keepStyle) config.layout = 'card';
			config.style = style;
			config.url = link;
			data = video;
			completed = '';
			recent = [
				{ url: link, title: video.comment?.text || video.title, thumbnailUrl: video.thumbnailUrl },
				...recent.filter((item) => cardKey(item.url) !== cardKey(link))
			].slice(0, 8);
		} catch {
			if (request === lastRequest) snacks.error($_('configuration.error_when_fetching'));
		} finally {
			if (request === lastRequest) loading = false;
		}
	};

	/**
	 * Each style only loads what it shows: fetch the rest when the visitor picks one that needs more.
	 * @param {string} style
	 * @param {any} card
	 * @param {boolean} busy
	 * @param {string} videosKind latest or popular, for the channel card
	 * @param {boolean} full with the banner and the videos
	 * @param {boolean} heart the creator's heart on a comment shows the channel's logo
	 */
	const completeCard = async (style, card, busy, videosKind, full, heart) => {
		if (busy || !card || !config.url) return;
		const needed = full
			? !card.videos || (card.videosKind ?? 'latest') !== videosKind
			: style === 'comment'
				? heart && !card.channelLogo
				: !card.channelLogo;
		if (!needed) return;

		// Once per card and need, or a failure would be retried forever.
		const need = `${cardKey(config.url)} ${full} ${videosKind} ${heart}`;
		if (completed === need) return;
		completed = need;

		// Saved by an older version of the site.
		if (!card.channelId) return loadVideo(config.url, false, true);

		const request = ++lastRequest;
		loading = true;
		try {
			const details = await fetchInfo({
				channel: card.channelId,
				full,
				popular: videosKind === 'popular'
			});
			if (request !== lastRequest) return;
			data = {
				...details,
				...card,
				isChannel: card.isChannel,
				// asked for again on purpose: these replace what the card had
				...(full && {
					banner: details.banner,
					videos: details.videos,
					videosKind: details.videosKind
				})
			};
		} catch {
			if (request === lastRequest) snacks.error($_('configuration.error_when_fetching'));
		} finally {
			if (request === lastRequest) loading = false;
		}
	};

	$: if (mounted)
		completeCard(
			config.style,
			data,
			loading,
			config.channelVideos,
			needsBanner(config.style, config),
			!!config.creatorHeart
		);

	/** What was asked for last, or a failure would be retried forever. */
	let extraAsked = '';

	/**
	 * The real comments of the rain, or the video to watch next, once the card itself is there.
	 * @param {any} config
	 * @param {any} card
	 * @param {boolean} busy
	 */
	const completeExtras = async (config, card, busy) => {
		if (busy || !card) return;
		const layout = layoutOf(config);
		const nextId = findVideoId(config.nextUrl);
		if (layout === 'next' && !nextId && card.next) {
			data = { ...card, next: undefined };
			return;
		}
		const wanted =
			layout === 'rain' && config.rainSource === 'video' && !card.comments
				? { only: 'comments', videoId: findVideoId(config.url) }
				: layout === 'next' && card.next?.id !== nextId
					? { only: 'summary', videoId: nextId }
					: null;
		if (!wanted?.videoId) return;

		const asked = `${wanted.only} ${wanted.videoId} ${cardKey(config.url)}`;
		if (extraAsked === asked) return;
		extraAsked = asked;
		try {
			const found = await fetchInfo(wanted);
			// another card or another link meanwhile
			if (extraAsked !== asked) return;
			data = { ...data, [wanted.only === 'comments' ? 'comments' : 'next']: found };
		} catch {
			if (extraAsked === asked) snacks.error($_('configuration.error_when_fetching'));
		}
	};

	$: if (mounted) completeExtras(config, data, loading);

	// The clipboard is only readable while the page has focus, so check when the user comes back.
	const pasteFromClipboard = async () => {
		if (!config.autoPaste) return;
		try {
			const text = await navigator.clipboard.readText();
			if ((findVideoId(text) || findChannel(text)) && cardKey(text) !== cardKey(config.url)) {
				url = text;
				loadVideo(text);
			}
		} catch {
			// permission refused
		}
	};

	// A channel name typed by hand is valid at every letter: only load it once pasted or submitted.
	const onInput = (/** @type {any} */ event) => {
		const pasted = event.inputType === 'insertFromPaste';
		// Typing after the video's id, such as &t=30, is still the same card.
		if (pasted || (findVideoId(url) && cardKey(url) !== cardKey(config.url))) loadVideo(url, false);
	};

	const toggleAutoPaste = () => {
		config.autoPaste = !config.autoPaste;
		pasteFromClipboard();
	};

	/**
	 * Brings settings saved, or shared, by an older version of the site up to date.
	 * @param {any} old
	 */
	const migrate = (old) => {
		const version = old.version ?? 1;
		if (version < 2) {
			// These were off by default: turn them on once, later choices are kept.
			delete old.displayChannel;
			delete old.displayChannelName;
			delete old.displayMeta;
			// It used to be an advanced option, saved but without effect when those were off.
			if (!old.advanced) delete old.greenScreen;
		}
		// The advanced options switch is gone: what was saved behind it, switched off, did nothing.
		if (version < 3 && !old.advanced) {
			delete old.rounding;
			delete old.textSize;
			delete old.spacing;
		}
		delete old.advanced;
		delete old.version;
		return old;
	};

	onMount(() => {
		const saved = migrate(load('config') || {});
		config = { ...config, ...saved };
		recent = load('recent') || [];
		data = (config.url && load('data')) || demoCard(navigator.language);

		const shared = decodeConfig(new URLSearchParams(location.search).get('config'));
		if (shared) {
			migrate(shared);
			const isOtherVideo = shared.url && shared.url !== config.url;
			config = { ...config, customTitle: undefined, ...shared };
			if (isOtherVideo) loadVideo(shared.url, true, true);
		}
		mounted = true;

		// Ready to paste. Not on touch screens, where the keyboard would cover the page.
		if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
			linkInput.focus({ preventScroll: true });
		}
	});
</script>

<svelte:window on:focus={pasteFromClipboard} />

<main class="layout">
	<form on:submit|preventDefault={() => loadVideo(url)}>
		<input
			type="text"
			inputmode="url"
			autocomplete="off"
			bind:this={linkInput}
			bind:value={url}
			on:input={onInput}
			placeholder={$_('configuration.paste_youtube_url')}
			aria-label={$_('configuration.paste_youtube_url')}
		/>
		<button
			type="button"
			class="auto"
			aria-pressed={config.autoPaste}
			aria-label={$_('configuration.enable_auto_update')}
			title={config.autoPaste
				? $_('configuration.disable_auto_update')
				: $_('configuration.enable_auto_update')}
			on:click={toggleAutoPaste}
		>
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path
					d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2H9z"
				/>
				{#if !config.autoPaste}<path d="M3 3l18 18" />{/if}
			</svg>
		</button>
		<button type="submit" disabled={loading}>{$_('configuration.create')}</button>
	</form>

	<section class="workspace">
		<div class="preview">
			<Card {data} bind:config {loading} />

			{#if recent.length}
				<h2>{$_('configuration.recent')}</h2>
				<ul>
					{#each recent as item (item.url)}
						<li>
							<button
								type="button"
								title={item.title}
								aria-label={item.title}
								on:click={() => loadVideo(item.url)}
							>
								<img src={item.thumbnailUrl} alt="" loading="lazy" />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<Configuration bind:config {data} />
	</section>

	<TrustedBy />

	<!-- Hydration keeps the server's English {@html}; the key redraws it in the visitor's language. -->
	{#key mounted}
		<footer>
			<p>{@html $_('description')}</p>
			<p>{@html $_('configuration.information')}</p>
			<p>{$_('statistics')}</p>
		</footer>
	{/key}
</main>

<style lang="scss">
	.layout {
		width: 100%;
		max-width: 1280px;
		margin: 0 auto;
		padding: 0.75rem 1.5rem 2rem;
	}

	form {
		position: relative; // stays above the stage's glow
		display: flex;
		gap: 0.25rem;
		margin-bottom: 1.5rem;
		padding: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 2rem;
		background: var(--bg);

		&:focus-within {
			border-color: var(--text);
		}

		input {
			flex: 1;
			min-width: 0;
			padding: 0 1rem;
			border: 0;
			outline: 0;
			background: none;
			font-size: 1rem;
		}

		button {
			padding: 0.6rem 1.2rem;
			border: 0;
			border-radius: 2rem;
			background: var(--raised);
			font-weight: 600;
			white-space: nowrap;

			&:hover {
				background: #3a3a3a;
			}
		}

		.auto {
			display: grid;
			place-items: center;
			padding: 0 0.7rem;
			background: none;
			color: var(--muted);

			&[aria-pressed='true'] {
				background: var(--text);
				color: #0f0f0f;
			}
		}
	}

	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		align-items: start;
		gap: 1.5rem;
	}

	.preview {
		min-width: 0;
	}

	h2 {
		margin: 1.5rem 0 0.6rem;
		font-size: 0.95rem;
		font-weight: 600;
	}

	ul {
		display: flex;
		gap: 0.6rem;
		overflow-x: auto;
		padding: 3px 3px 1rem; // the scrollbar sits below the thumbnails, not on them
		scrollbar-width: thin;
		scrollbar-color: #5c5c5c transparent;
		list-style: none;

		button {
			display: block;
			border: 0;
			border-radius: 0.5rem;
			overflow: hidden;
			background: var(--raised);
		}

		img {
			display: block;
			width: 128px;
			aspect-ratio: 16 / 9;
			object-fit: cover;
			transition: opacity 120ms;
		}

		button:hover img {
			opacity: 0.75;
		}
	}

	footer {
		display: grid;
		gap: 0.4rem;
		max-width: 68ch;
		margin-top: 2.5rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);

		:global(a) {
			color: var(--text) !important;
		}
	}

	// phones ask for permission on every clipboard read
	@media (hover: none) and (pointer: coarse) {
		form .auto {
			display: none;
		}
	}

	@media (max-width: 800px) {
		.workspace {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (max-width: 700px) {
		.layout {
			padding: 0.25rem 1rem 2rem;
		}

		form input {
			padding: 0 0.25rem 0 0.75rem;
		}

		form button {
			padding: 0.6rem 0.9rem;
			font-size: 0.85rem;
		}
	}
</style>
