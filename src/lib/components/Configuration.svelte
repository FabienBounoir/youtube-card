<script>
	import { askForCoffee } from '$lib/coffee';
	import { snacks } from '$lib/stores/snacks';
	import { animateCard, previewAnimation } from '$lib/animate';
	import { previewPerformance } from '$lib/perform';
	import { canRecord, cardOptions, recordAnimation } from '$lib/record';
	import { CAMERAS } from '$lib/camera';
	import { countRange } from '$lib/counter';
	import { canRecordSound } from '$lib/sound';
	import { encodeConfig, findVideoId, layoutOf, LAYOUTS } from '$lib/video';
	import { domToBlob } from 'modern-screenshot';
	import { onMount } from 'svelte';
	import { slide } from 'svelte/transition';
	import { _ } from 'svelte-i18n';
	import { keystrokes, MOTION_NAMES } from '$lib/timeline';
	import { AVATAR_STYLES, avatarUrl, initialColour, nameFor, newSeed } from '$lib/anon';
	import { CUSTOM_DEFAULTS } from '$lib/defaults';
	import Choice from './Choice.svelte';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	let canCopyImage = false;

	let canExportVideo = false;
	let canRecordSounds = false;
	let progress = 0;

	/** @type {'copy' | 'download' | 'video' | 'preview' | null} */
	let action = null;

	const styles = ['computer', 'mobile', 'comment', 'channel', 'likes', 'subscribe'];
	const ANIMATED = '.youtube-card, .comment-card, .channel-card';
	const MAX_LINES = 10; // one notch further on the slider shows the whole comment
	const formats = ['normal', 'wide', 'banner'];
	const scenes = [null, '16:9', '1:1', '9:16'];

	$: isButton = ['likes', 'subscribe'].includes(config.style);
	$: layout = layoutOf(config);
	$: isPage = layout !== 'card';
	$: isTall = isPage && config.pageFormat === '9:16';
	// likes and subscribe, once vertical: see Page.svelte
	// nothing to click: the scene plays by itself
	$: isAutomatic = ['rain', 'counter'].includes(layout);
	$: isShort = isTall && layout === 'page' && isButton;
	// animated by the cursor, rather than coming in and out of the screen
	$: isPerformed = isButton || isPage;
	$: isVideoCard = ['computer', 'mobile'].includes(config.style);

	/** @type {Record<string, [string, string][]>} */
	const togglesByStyle = {
		comment: [
			['displayAuthor', 'display_author'],
			['displayMeta', 'display_statistics']
		],
		channel: [
			['displayVideos', 'display_videos'],
			['displayBanner', 'display_banner'],
			['displayMeta', 'display_statistics']
		]
	};

	/** @type {Record<string, [string, string][]>} */
	const pageToggles = {
		subscribe: [
			['displayBanner', 'display_banner'],
			['displayMeta', 'display_statistics'],
			['verified', 'verified']
		],
		likes: [
			['displayMeta', 'display_statistics'],
			['verified', 'verified']
		],
		comment: []
	};

	/** @type {[string, string][]} */
	const shortToggles = [['verified', 'verified']];

	$: toggles =
		(isShort || layout === 'counter'
			? shortToggles
			: (isPage ? pageToggles : togglesByStyle)[config.style]) ??
		(isVideoCard
			? [
					['displayChannel', 'display_channel'],
					['displayMeta', 'display_statistics'],
					['displayDuration', 'display_duration']
				]
			: [
					['displayChannel', 'display_channel'],
					['displayChannelName', 'display_channel_name'],
					['displayMeta', 'display_statistics']
				]);

	// A channel link brings no video to show.
	$: needsVideo = data?.isChannel ? ['computer', 'mobile', 'likes'] : [];

	$: range = countRange(config, data?.subscribers);

	$: sliders = [
		{ key: 'rounding', label: 'rounding', min: 0, max: 5 },
		{ key: 'textSize', label: 'text_size', min: 0.5, max: 1.5 },
		{ key: 'spacing', label: 'spacing', min: 0, max: 2 }
	].filter(({ key }) => !isPage || key !== 'spacing');

	/**
	 * @param {'download' | 'copy' | 'video'} kind
	 * @param {string} message
	 */
	const celebrate = (kind, message) => {
		if (!askForCoffee(message)) snacks.success(message);

		// Statistics: what was made, nothing about who made it. They must never get in the way.
		fetch('/_api/export', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			keepalive: true,
			body: JSON.stringify({
				action: kind,
				style: config.style,
				url: config.url,
				title: data.title,
				channel: data.channel,
				scene: isPerformed ? null : config.scene,
				layout,
				format: isTall ? '9:16' : null,
				motion: kind === 'video' && !isPerformed ? config.motion : null
			})
		}).catch(() => {});
	};

	const renderImage = async () => {
		// The scene wraps the card, so when there is one it comes first in document order.
		const node = /** @type {HTMLElement} */ (
			document.querySelector(
				'.page-frame, .scene, .youtube-card, .comment-card, .channel-card, .likes-card, .subscribe-card'
			)
		);
		const blob = await domToBlob(node, cardOptions(node, 1 + (config.size || 1)));
		if (!blob) throw new Error('Empty image');
		return blob;
	};

	/**
	 * @param {Blob} blob
	 * @param {string} name
	 */
	const saveFile = (blob, name) => {
		const href = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = href;
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(href), 10000);
	};

	/** About how long the scene of perform.js lasts, in seconds, for the progress shown. */
	const performanceLength = () => {
		const page = /** @type {HTMLElement | null} */ (document.querySelector('.page'));
		if (page?.dataset.length) return Number(page.dataset.length) / 1000;
		const isWritten = isPage && config.style === 'comment';
		const typed =
			layout === 'search'
				? data.channel
				: isWritten
					? config.written || $_('cards.example_call')
					: '';
		const typing = keystrokes(typed, config.pace).reduce((sum, { delay }) => sum + delay, 0) / 1000;
		const isCombo = layout === 'page' && config.style === 'likes' && config.combo;
		const isCard = config.style === 'subscribe' && !isPage;
		const clicks = layout === 'search' ? 4 : isCombo ? 3 : isWritten || isCard ? 2 : 1;
		return 1.8 + 1.9 * clicks + typing;
	};

	const direction = () => ({
		showCursor: config.displayCursor,
		side: config.handFrom,
		pace: config.pace,
		// a green screen has nothing around to come closer to
		camera: isPage && layout !== 'rain' ? config.camera : 'still',
		sounds: canRecordSounds && config.sounds
	});

	const downloadVideo = async () => {
		action = 'video';
		progress = 0;
		try {
			const onProgress = (/** @type {number} */ value) => (progress = value);
			const length = performanceLength();
			const video = isPerformed
				? await recordAnimation(
						/** @type {HTMLElement} */ (document.querySelector('.frame')),
						direction(),
						(seconds) => onProgress(Math.min(0.99, seconds / length))
					)
				: await animateCard(
						/** @type {HTMLElement} */ (document.querySelector(ANIMATED)),
						document.querySelector('.scene'),
						sceneOptions(),
						onProgress
					);
			saveFile(video, `ytb-${data.channel}-${config.style}.mp4`);
			celebrate('video', $_('configuration.video_downloaded'));
		} catch (error) {
			console.error(error);
			snacks.error($_('configuration.video_error'));
		}
		action = null;
	};

	const TABS = ['card', 'animation', 'custom'];
	let tab = 'card';
	$: tabs = canExportVideo ? TABS : TABS.filter((name) => name !== 'animation');

	/** Arrows move between tabs, as in any tab list. @param {KeyboardEvent} event */
	const moveTab = (event) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
		if (!step) return;
		tab = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
		/** @type {HTMLElement | null} */ (
			/** @type {HTMLElement} */ (event.currentTarget).querySelector(`[data-tab="${tab}"]`)
		)?.focus();
	};

	// A new made-up viewer for an anonymised comment.
	const newViewer = () => {
		config.anonSeed = newSeed();
		config.anonName = nameFor(config.anonSeed);
	};

	const resetCustom = () => {
		config = { ...config, ...CUSTOM_DEFAULTS };
	};

	/** @returns {import('$lib/animate').Scene} */
	const sceneOptions = () => ({
		motion: config.motion,
		seconds: config.seconds,
		pace: config.pace,
		exit: config.exitScreen !== false,
		place: config.place,
		size: (config.videoSize || 66) / 100
	});

	const preview = async () => {
		action = 'preview';
		try {
			if (isPerformed) {
				const frame = /** @type {HTMLElement} */ (document.querySelector('.frame'));
				await previewPerformance(frame, direction());
			} else {
				const card = /** @type {HTMLElement} */ (document.querySelector(ANIMATED));
				const frame = /** @type {HTMLElement} */ (card.closest('.scene, .stage'));
				await previewAnimation(card, frame, sceneOptions());
			}
		} catch {
			// another card was loaded meanwhile
		}
		action = null;
	};

	const download = async () => {
		action = 'download';
		try {
			saveFile(await renderImage(), `ytb-${data.channel}-${config.customTitle || data.title}.png`);
			celebrate('download', $_('configuration.downloaded'));
		} catch (error) {
			console.error(error);
			snacks.error($_('configuration.export_error'));
		}
		action = null;
	};

	const copyImage = async () => {
		action = 'copy';
		try {
			// Safari only allows the copy if the promise is handed over during the click.
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': renderImage() })]);
			celebrate('copy', $_('configuration.copied'));
		} catch (error) {
			console.error(error);
			snacks.error($_('configuration.copy_error'));
		}
		action = null;
	};

	const copyLink = async () => {
		const link = new URL(location.pathname, location.origin);
		link.searchParams.set('config', encodeConfig(config));
		try {
			await navigator.clipboard.writeText(link.href);
			snacks.success($_('configuration.link_copied'));
		} catch {
			snacks.error($_('configuration.copy_error'));
		}
	};

	onMount(() => {
		canExportVideo = canRecord();
		canRecordSound().then((can) => (canRecordSounds = can));
		canCopyImage = typeof ClipboardItem !== 'undefined';
	});
</script>

<!-- Frozen while a video is computed: a change halfway would end up in it. -->
<aside aria-label={$_('configuration.options')} inert={action === 'video' || action === 'preview'}>
	<div class="group">
		<h2>{$_('configuration.style')}</h2>
		<div class="styles">
			{#each styles as style}
				<button
					type="button"
					aria-pressed={config.style === style}
					disabled={needsVideo.includes(style)}
					on:click={() => (config.style = style)}
				>
					<svg viewBox="0 0 48 32" aria-hidden="true">
						{#if style === 'computer'}
							<rect x="10" y="3" width="28" height="16" rx="2" />
							<rect x="10" y="22" width="22" height="3" rx="1.5" opacity=".55" />
							<rect x="10" y="27" width="14" height="2.5" rx="1.25" opacity=".55" />
						{:else if style === 'mobile'}
							<rect x="4" y="9" width="20" height="13" rx="2" />
							<rect x="27" y="10" width="17" height="3" rx="1.5" opacity=".55" />
							<rect x="27" y="16" width="11" height="2.5" rx="1.25" opacity=".55" />
						{:else if style === 'comment'}
							<circle cx="11" cy="11" r="6" />
							<rect x="21" y="5" width="22" height="4" rx="2" />
							<rect x="21" y="12" width="17" height="3" rx="1.5" opacity=".55" />
							<rect x="21" y="18" width="20" height="3" rx="1.5" opacity=".55" />
							<rect x="21" y="24" width="10" height="3" rx="1.5" opacity=".55" />
						{:else if style === 'channel'}
							<circle cx="12" cy="9" r="6" />
							<rect x="21" y="7" width="20" height="4" rx="2" opacity=".55" />
							<rect x="6" y="20" width="11" height="8" rx="1.5" />
							<rect x="19" y="20" width="11" height="8" rx="1.5" />
							<rect x="32" y="20" width="11" height="8" rx="1.5" />
						{:else if style === 'likes'}
							<path
								transform="translate(11 3)"
								d="M18.77 11h-4.23l1.52-4.94C16.38 5.03 15.54 4 14.38 4c-.58 0-1.14.24-1.52.65L8 10.2V21h9.43c1.06 0 1.98-.67 2.19-1.61l1.34-6c.27-1.24-.78-2.39-2.19-2.39zM3 11h3.5v10H3z"
							/>
						{:else}
							<path
								transform="translate(12 4)"
								d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"
							/>
						{/if}
					</svg>
					{$_(`configuration.style_${style}`)}
				</button>
			{/each}
		</div>
	</div>

	<!-- svelte-ignore a11y-interactive-supports-focus -->
	<div class="tabs" role="tablist" on:keydown={moveTab}>
		{#each tabs as name}
			<button
				type="button"
				role="tab"
				data-tab={name}
				aria-selected={tab === name}
				tabindex={tab === name ? 0 : -1}
				on:click={() => (tab = name)}>{$_(`configuration.tab_${name}`)}</button
			>
		{/each}
	</div>

	<div class="panel" role="tabpanel" aria-label={$_(`configuration.tab_${tab}`)}>
		{#if tab === 'card'}
			{#if LAYOUTS[config.style]}
				<Choice
					label={$_('configuration.layout')}
					value={layout}
					options={LAYOUTS[config.style]}
					text={(layout) => $_(`configuration.layout_${layout}`)}
					on:pick={(event) => (config.layout = event.detail)}
				/>
			{/if}

			{#if isPage}
				<Choice
					label={$_('configuration.format')}
					value={isTall ? '9:16' : '16:9'}
					options={['16:9', '9:16']}
					text={String}
					on:pick={(event) => (config.pageFormat = event.detail)}
				/>
				{#if config.style === 'likes' && layout === 'page'}
					<label class="row">
						<span>{$_('configuration.combo')}</span>
						<input type="checkbox" role="switch" class="switch" bind:checked={config.combo} />
					</label>
				{/if}
			{/if}

			{#if layout === 'counter'}
				<div class="range">
					<label class="field">
						<span>{$_('configuration.count_from')}</span>
						<input
							type="number"
							min="0"
							bind:value={config.countFrom}
							placeholder={String(range.from)}
						/>
					</label>
					<label class="field">
						<span>{$_('configuration.count_to')}</span>
						<input
							type="number"
							min="0"
							bind:value={config.countTo}
							placeholder={String(range.to)}
						/>
					</label>
				</div>
			{:else if layout === 'next'}
				<label class="field">
					<span>{$_('configuration.next_url')}</span>
					<input
						type="text"
						inputmode="url"
						bind:value={config.nextUrl}
						placeholder={$_('configuration.next_placeholder')}
					/>
				</label>
			{:else if layout === 'rain'}
				<Choice
					label={$_('configuration.rain_source')}
					bind:value={config.rainSource}
					options={['mine', 'video']}
					text={(source) => $_(`configuration.rain_${source}`)}
				/>
				{#if config.rainSource === 'video' && !data?.comments?.length}
					<p class="hint">
						{$_(
							findVideoId(config.url) && data?.comments
								? 'configuration.rain_none'
								: 'configuration.rain_link'
						)}
					</p>
				{/if}
			{/if}

			{#if layout === 'rain' && config.rainSource === 'video'}
				<label class="row">
					<span>{$_('configuration.anonymize')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.anonymize} />
				</label>
			{:else if layout === 'rain'}
				<label class="field">
					<span>{$_('configuration.rain')}</span>
					<textarea
						rows="6"
						bind:value={config.rain}
						placeholder={$_('cards.example_rain')}
						maxlength="600"
					></textarea>
				</label>
			{:else if isPage && config.style === 'comment'}
				<label class="field">
					<span>{$_('configuration.written')}</span>
					<input
						type="text"
						bind:value={config.written}
						placeholder={$_('cards.example_call')}
						maxlength="200"
					/>
				</label>
			{:else if config.style === 'comment'}
				<div class="group">
					<h2>{$_('configuration.format')}</h2>
					<div class="chips">
						{#each formats as format}
							<button
								type="button"
								aria-pressed={format ===
									(formats.includes(config.commentFormat) ? config.commentFormat : 'normal')}
								on:click={() => (config.commentFormat = format)}
								>{$_(`configuration.format_${format}`)}</button
							>
						{/each}
					</div>
				</div>

				<label class="row">
					<span>{$_('configuration.lines')}</span>
					<input
						type="range"
						min="1"
						max={MAX_LINES + 1}
						value={config.maxLines || MAX_LINES + 1}
						on:input={(e) => {
							const lines = e.currentTarget.valueAsNumber;
							config.maxLines = lines > MAX_LINES ? 0 : lines;
						}}
					/>
					<output>{config.maxLines || $_('configuration.lines_all')}</output>
				</label>
			{/if}

			{#if toggles.length}
				<div class="group">
					<h2>{$_('configuration.display')}</h2>
					<div class="chips">
						{#each toggles as [key, label]}
							<button
								type="button"
								aria-pressed={!!config[key]}
								on:click={() => (config[key] = !config[key])}>{$_(`configuration.${label}`)}</button
							>
						{/each}
					</div>
				</div>
			{/if}

			{#if !isShort}
				<div class="group">
					<h2>{$_('configuration.theme')}</h2>
					<div class="chips">
						{#each ['light', 'dark', 'tinted'] as theme}
							<button
								type="button"
								aria-pressed={theme === (config.theme === 'white' ? 'light' : config.theme)}
								on:click={() => (config.theme = theme)}>{$_(`configuration.${theme}`)}</button
							>
						{/each}
					</div>
				</div>
			{/if}

			{#if !isPerformed}
				<div class="group">
					<h2>{$_('configuration.background')}</h2>
					<div class="chips">
						{#each scenes as scene}
							<button
								type="button"
								aria-pressed={(config.scene ?? null) === scene}
								on:click={() => (config.scene = scene)}
								>{scene ?? $_('configuration.background_none')}</button
							>
						{/each}
					</div>
				</div>
			{/if}

			{#if isVideoCard}
				<label class="row">
					<span>{$_('configuration.progress')}</span>
					<input type="range" bind:value={config.duration} min="0" max="100" />
					<output>{config.duration}%</output>
				</label>
			{/if}

			<label class="row">
				<span>{$_('configuration.size')}</span>
				<input type="range" bind:value={config.size} min="1" max="4" step="1" />
				<output>x{config.size || 1}</output>
			</label>
		{:else if tab === 'animation'}
			{#if layout === 'rain'}
				<label class="row">
					<span>{$_('configuration.seconds')}</span>
					<input type="range" bind:value={config.seconds} min="1" max="10" step="1" />
					<output>{config.seconds} s</output>
				</label>
				<label class="row">
					<span>{$_('configuration.exit_screen')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.exitScreen} />
				</label>
			{:else if layout === 'counter'}
				<Choice
					label={$_('configuration.speed')}
					bind:value={config.pace}
					options={['slow', 'normal', 'fast']}
					text={(pace) => $_(`configuration.speed_${pace}`)}
				/>
			{:else if isPerformed}
				<label class="row">
					<span>{$_('configuration.display_cursor')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.displayCursor} />
				</label>
				{#if config.displayCursor}
					<Choice
						label={$_('configuration.hand_from')}
						bind:value={config.handFrom}
						options={['bottom-right', 'bottom-left', 'top']}
						text={(side) => $_(`configuration.hand_${side.replace('-', '_')}`)}
					/>
				{/if}
				{#if config.style === 'comment' || layout === 'search'}
					<Choice
						label={$_('configuration.typing_speed')}
						bind:value={config.pace}
						options={['slow', 'normal', 'fast']}
						text={(pace) => $_(`configuration.speed_${pace}`)}
					/>
				{/if}
			{:else}
				<Choice
					label={$_('configuration.animation')}
					value={config.motion}
					options={MOTION_NAMES}
					text={(motion) => $_(`configuration.motion_${motion}`)}
					disabled={!!action}
					on:pick={(event) => {
						config.motion = event.detail;
						preview();
					}}
				/>
				<Choice
					label={$_('configuration.speed')}
					bind:value={config.pace}
					options={['slow', 'normal', 'fast']}
					text={(pace) => $_(`configuration.speed_${pace}`)}
				/>
				<Choice
					label={$_('configuration.place')}
					bind:value={config.place}
					options={['center', 'bottom-left', 'bottom-right']}
					text={(place) => $_(`configuration.place_${place.replace('-', '_')}`)}
				/>
				<label class="row">
					<span>{$_('configuration.video_size')}</span>
					<input type="range" bind:value={config.videoSize} min="35" max="90" step="1" />
					<output>{config.videoSize}%</output>
				</label>
				<label class="row">
					<span>{$_('configuration.seconds')}</span>
					<input type="range" bind:value={config.seconds} min="1" max="10" step="1" />
					<output>{config.seconds} s</output>
				</label>
				<label class="row">
					<span>{$_('configuration.exit_screen')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.exitScreen} />
				</label>
			{/if}

			{#if isPerformed}
				{#if config.style !== 'comment' && layout !== 'next'}
					<Choice
						label={$_('configuration.burst')}
						bind:value={config.burst}
						options={['strong', 'soft', 'none']}
						text={(power) => $_(`configuration.burst_${power}`)}
					/>
				{/if}
				{#if isPage && layout !== 'rain'}
					<Choice
						label={$_('configuration.camera')}
						value={config.camera}
						options={CAMERAS.filter((camera) => camera !== 'follow' || !isAutomatic)}
						text={(camera) => $_(`configuration.camera_${camera}`)}
						disabled={!!action}
						on:pick={(event) => {
							config.camera = event.detail;
							preview();
						}}
					/>
				{/if}
				{#if canRecordSounds}
					<label class="row">
						<span>{$_('configuration.sounds')}</span>
						<input type="checkbox" role="switch" class="switch" bind:checked={config.sounds} />
					</label>
				{/if}
			{/if}
		{:else}
			<p class="hint">{$_('configuration.custom_hint')}</p>
			{#each sliders as { key, label, min, max }}
				<label class="row">
					<span>{$_(`configuration.${label}`)}</span>
					<input type="range" bind:value={config[key]} {min} {max} step="0.1" />
					<output
						>{key === 'rounding' && config[key] <= 0
							? $_('configuration.square')
							: `x${config[key]}`}</output
					>
				</label>
			{/each}

			{#if isVideoCard}
				<div class="group">
					<h2>{$_(`configuration.style_${config.style}`)}</h2>
					<div class="chips">
						<button
							type="button"
							aria-pressed={config.showViews !== false}
							on:click={() => (config.showViews = config.showViews === false)}
							>{$_('configuration.views')}</button
						>
						<button
							type="button"
							aria-pressed={config.showDate !== false}
							on:click={() => (config.showDate = config.showDate === false)}
							>{$_('configuration.date')}</button
						>
					</div>
				</div>
				<label class="row">
					<span>{$_('configuration.progress_color')}</span>
					<input type="color" class="colour" bind:value={config.progressColor} />
				</label>
			{:else if config.style === 'comment' && !isPage}
				<div class="group">
					<h2>{$_('configuration.style_comment')}</h2>
					<label class="row">
						<span>{$_('configuration.anonymize')}</span>
						<input
							type="checkbox"
							role="switch"
							class="switch"
							checked={config.anonymize}
							on:change={(event) => {
								config.anonymize = event.currentTarget.checked;
								if (config.anonymize && !config.anonSeed) newViewer();
							}}
						/>
					</label>
				</div>
				{#if config.anonymize}
					<div class="viewer">
						<input
							type="text"
							bind:value={config.anonName}
							aria-label={$_('configuration.anon_name')}
							maxlength="40"
						/>
						<button type="button" on:click={newViewer}>{$_('configuration.anon_new')}</button>
					</div>
					<div class="avatars" role="group" aria-label={$_('configuration.anon_style')}>
						{#each AVATAR_STYLES as style}
							<button
								type="button"
								aria-pressed={(config.anonStyle || 'initial') === style}
								title={style === 'initial' ? $_('configuration.anon_initial') : style}
								on:click={() => (config.anonStyle = style)}
							>
								{#if style === 'initial'}
									<span style="background: {initialColour(config.anonSeed)}"
										>{(config.anonName || nameFor(config.anonSeed))
											.replace('@', '')
											.charAt(0)
											.toUpperCase()}</span
									>
								{:else}
									<img src={avatarUrl(style, config.anonSeed)} alt={style} loading="lazy" />
								{/if}
							</button>
						{/each}
					</div>
				{/if}
				<label class="row">
					<span>{$_('configuration.pinned')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.pinned} />
				</label>
				<label class="row">
					<span>{$_('configuration.creator_heart')}</span>
					<input type="checkbox" role="switch" class="switch" bind:checked={config.creatorHeart} />
				</label>
				<label class="row">
					<span>{$_('configuration.replies')}</span>
					<input type="number" class="number" bind:value={config.replies} min="0" max="9999" />
				</label>
				<label class="field">
					<span>{$_('configuration.highlight')}</span>
					<input
						type="text"
						bind:value={config.highlight}
						placeholder={$_('configuration.highlight_placeholder')}
						maxlength="120"
					/>
				</label>
			{:else if config.style === 'channel'}
				<div class="group">
					<h2>{$_('configuration.style_channel')}</h2>
				</div>
				<Choice
					label={$_('configuration.channel_videos')}
					bind:value={config.channelVideos}
					options={['latest', 'popular']}
					text={(kind) => $_(`configuration.${kind}`)}
				/>
				<Choice
					label={$_('configuration.channel_video_count')}
					bind:value={config.channelVideoCount}
					options={[1, 2, 3]}
					text={String}
				/>
				<label class="row">
					<span>{$_('configuration.display_description')}</span>
					<input
						type="checkbox"
						role="switch"
						class="switch"
						bind:checked={config.displayDescription}
					/>
				</label>
			{:else if config.style === 'subscribe'}
				<Choice
					label={$_('configuration.subscribe_button')}
					bind:value={config.subscribeStyle}
					options={['red', 'black']}
					text={(colour) => $_(`configuration.button_${colour}`)}
				/>
			{/if}
			<button type="button" class="reset" on:click={resetCustom}>{$_('configuration.reset')}</button
			>
		{/if}
	</div>

	<!-- What to export follows the tab: a video from the animation tab, a picture otherwise. -->
	<div class="actions">
		{#if tab === 'animation'}
			<button type="button" class="primary" on:click={downloadVideo} disabled={!!action}>
				{action === 'video'
					? `${$_('configuration.generating')} ${Math.round(progress * 100)} %`
					: $_('configuration.download_video')}
			</button>
			<button type="button" on:click={preview} disabled={!!action}>
				{$_('configuration.preview')}
			</button>
		{:else}
			<button type="button" class="primary" on:click={download} disabled={!!action}>
				{$_(action === 'download' ? 'configuration.generating' : 'configuration.download')}
			</button>
			{#if canCopyImage}
				<button type="button" on:click={copyImage} disabled={!!action}>
					{$_(action === 'copy' ? 'configuration.generating' : 'configuration.copy')}
				</button>
			{/if}
		{/if}
		<button type="button" class="link" on:click={copyLink}>{$_('configuration.copy_link')}</button>
	</div>
</aside>

<style lang="scss">
	aside {
		position: relative; // stays above the stage's glow
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		padding: 1.25rem;
		border-radius: 1rem;
		background: var(--surface);
		font-size: 0.9rem;
	}

	h2 {
		margin-bottom: 0.5rem;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--muted);
	}

	button {
		border: 0;
		background: var(--raised);
		font-weight: 500;
		transition: background 120ms;

		&:hover {
			background: #3a3a3a;
		}

		&[aria-pressed='true'] {
			background: var(--text);
			color: #0f0f0f;
		}

		&:disabled {
			cursor: default;
			opacity: 0.45;
		}
	}

	.styles {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.4rem;

		button {
			display: grid;
			justify-items: center;
			gap: 0.25rem;
			padding: 0.6rem 0.1rem 0.5rem;
			border-radius: 0.6rem;
			font-size: 0.75rem;
		}

		svg {
			width: 48px;
			height: 32px;
			fill: currentColor;
		}
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;

		button {
			padding: 0.4rem 0.75rem;
			border-radius: 0.5rem;
		}
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 24px;

		span {
			flex: 1;
		}

		input {
			width: 120px;
			accent-color: var(--text);
		}

		output {
			width: 2.6rem;
			text-align: right;
			font-variant-numeric: tabular-nums;
			color: var(--muted);
		}
	}

	.tabs {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		gap: 0.25rem;
		padding: 0.25rem;
		border-radius: 0.75rem;
		background: var(--bg);

		button {
			padding: 0.5rem 0.25rem;
			border-radius: 0.55rem;
			background: none;
			color: var(--muted);
			font-weight: 600;

			&:hover {
				background: none;
				color: var(--text);
			}

			&[aria-selected='true'] {
				background: var(--raised);
				color: var(--text);
			}
		}
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		min-height: 13rem;
	}

	.hint {
		color: var(--muted);
		line-height: 1.4;
	}

	.reset {
		align-self: flex-start;
		padding: 0.4rem 0.75rem;
		border-radius: 0.5rem;
	}

	// .row input would stretch it like a slider
	.colour {
		width: 44px;
		height: 28px;
		padding: 0;
		border: 0;
		border-radius: 0.4rem;
		background: none;
		cursor: pointer;
	}

	.number,
	.viewer input,
	.field input,
	.field textarea {
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: var(--bg);
	}

	.range {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;

		input {
			width: 100%;
		}
	}

	.field textarea {
		color: inherit;
		font: inherit;
		line-height: 1.4;
		resize: vertical;
	}

	.row .number {
		width: 5.5rem;
	}

	.viewer {
		display: flex;
		gap: 0.5rem;

		input {
			flex: 1;
			min-width: 0;
		}

		button {
			flex: none;
			padding: 0.4rem 0.75rem;
			border-radius: 0.5rem;
		}
	}

	.avatars {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.45rem;

		button {
			display: grid;
			place-items: center;
			aspect-ratio: 1;
			padding: 0.3rem;
			border: 2px solid transparent;
			border-radius: 50%;
			background: none;

			&[aria-pressed='true'] {
				border-color: var(--text);
			}
		}

		img,
		span {
			width: 100%;
			height: 100%;
			border-radius: 50%;
		}

		span {
			display: grid;
			place-items: center;
			color: #fff;
			font-size: 1.3rem;
		}
	}

	.field {
		display: grid;
		gap: 0.4rem;
	}

	.row .switch {
		appearance: none;
		flex: none;
		width: 40px;
		height: 24px;
		padding: 3px;
		border-radius: 12px;
		background: #5c5c5c;
		cursor: pointer;
		transition: background 150ms;

		&::before {
			content: '';
			display: block;
			width: 18px;
			height: 18px;
			border-radius: 50%;
			background: #fff;
			transition: transform 150ms;
		}

		&:checked {
			background: var(--red);
		}

		&:checked::before {
			transform: translateX(16px);
		}
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;

		button {
			flex: 1;
			padding: 0.7rem 1rem;
			border-radius: 2rem;
			font-weight: 600;
		}

		.primary {
			flex: 1.6;
			background: var(--red);

			&:hover {
				background: #c00026;
			}
		}

		.link {
			flex-basis: 100%;
			padding: 0.3rem;
			background: none;
			font-weight: 500;
			color: var(--muted);

			&:hover {
				color: var(--text);
			}
		}
	}
</style>
