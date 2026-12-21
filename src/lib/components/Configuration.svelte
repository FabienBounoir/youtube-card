<script>
	import { askForCoffee } from '$lib/coffee';
	import { snacks } from '$lib/stores/snacks';
	import { animateCard, previewAnimation } from '$lib/animate';
	import { previewPerformance } from '$lib/perform';
	import { canRecord, cardOptions, recordAnimation } from '$lib/record';
	import { encodeConfig } from '$lib/video';
	import { domToBlob } from 'modern-screenshot';
	import { onMount } from 'svelte';
	import { slide } from 'svelte/transition';
	import { _ } from 'svelte-i18n';
	import { MOTION_NAMES } from '$lib/timeline';
	import Switch from './Switch.svelte';

	/** @type {any} */
	export let data;

	/** @type {any} */
	export let config;

	let canCopyImage = false;

	let canExportVideo = false;
	let progress = 0;

	/** @type {'copy' | 'download' | 'video' | 'preview' | null} */
	let action = null;

	const styles = ['computer', 'mobile', 'comment', 'channel', 'likes', 'subscribe'];
	const ANIMATED = '.youtube-card, .comment-card, .channel-card';
	const MAX_LINES = 10; // one notch further on the slider shows the whole comment
	const formats = ['normal', 'wide', 'banner'];
	const scenes = [null, '16:9', '1:1', '9:16'];

	$: isButton = ['likes', 'subscribe'].includes(config.style);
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

	$: toggles =
		togglesByStyle[config.style] ??
		(isVideoCard
			? [
					['displayChannel', 'display_channel'],
					['displayMeta', 'display_statistics'],
					['displayDuration', 'display_duration']
				]
			: [
					['displayChannel', 'display_channel'],
					['displayChannelName', 'display_channel_name'],
					['displayMeta', 'display_statistics'],
					['displayCursor', 'display_cursor']
				]);

	// A channel link brings no video to show.
	$: needsVideo = data?.isChannel ? ['computer', 'mobile', 'likes'] : [];

	$: sliders = [
		{ key: 'rounding', label: 'rounding', min: -0.1, max: 5 },
		{ key: 'textSize', label: 'text_size', min: 0.5, max: 1.5 },
		{ key: 'spacing', label: 'spacing', min: 0, max: 2 }
	];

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
				scene: isButton ? null : config.scene,
				motion: kind === 'video' && !isButton ? config.motion : null
			})
		}).catch(() => {});
	};

	const renderImage = async () => {
		// The scene wraps the card, so when there is one it comes first in document order.
		const node = /** @type {HTMLElement} */ (
			document.querySelector(
				'.scene, .youtube-card, .comment-card, .channel-card, .likes-card, .subscribe-card'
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

	const downloadVideo = async () => {
		action = 'video';
		progress = 0;
		try {
			const onProgress = (/** @type {number} */ value) => (progress = value);
			const video = isButton
				? await recordAnimation(
						/** @type {HTMLElement} */ (document.querySelector('.frame')),
						config.displayCursor,
						// about how long the scene of each card lasts
						(seconds) =>
							onProgress(Math.min(0.99, seconds / (config.style === 'likes' ? 3.7 : 5.6)))
					)
				: await animateCard(
						/** @type {HTMLElement} */ (document.querySelector(ANIMATED)),
						document.querySelector('.scene'),
						config.motion,
						config.seconds,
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

	const preview = async () => {
		action = 'preview';
		try {
			if (isButton) {
				const frame = /** @type {HTMLElement} */ (document.querySelector('.frame'));
				await previewPerformance(frame, config.displayCursor);
			} else {
				const card = /** @type {HTMLElement} */ (document.querySelector(ANIMATED));
				const frame = /** @type {HTMLElement} */ (card.closest('.scene, .stage'));
				await previewAnimation(card, frame, config.motion, config.seconds);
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

	{#if config.style === 'comment'}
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

	<div class="group">
		<h2>{$_('configuration.theme')}</h2>
		<div class="chips">
			<button
				type="button"
				aria-pressed={config.theme !== 'dark'}
				on:click={() => (config.theme = 'light')}>{$_('configuration.light')}</button
			>
			<button
				type="button"
				aria-pressed={config.theme === 'dark'}
				on:click={() => (config.theme = 'dark')}>{$_('configuration.dark')}</button
			>
		</div>
	</div>

	{#if !isButton}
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

	<label class="row">
		<span>{$_('configuration.advanced')}</span>
		<Switch bind:value={config.advanced} />
	</label>

	{#if config.advanced}
		<div class="advanced" transition:slide={{ duration: 200 }}>
			{#each sliders as { key, label, min, max }}
				<label class="row">
					<span>{$_(`configuration.${label}`)}</span>
					<input type="range" bind:value={config[key]} {min} {max} step="0.1" />
					<output>x{config[key]}</output>
				</label>
			{/each}
		</div>
	{/if}

	<div class="actions">
		{#if isButton && canExportVideo}
			<div class="buttons video">
				<button type="button" class="primary" on:click={downloadVideo} disabled={!!action}>
					{action === 'video'
						? `${$_('configuration.generating')} ${Math.round(progress * 100)} %`
						: $_('configuration.download_video')}
				</button>
				<button type="button" on:click={preview} disabled={!!action}>
					{$_('configuration.preview')}
				</button>
			</div>
		{/if}
		<button
			type="button"
			class:primary={!isButton || !canExportVideo}
			on:click={download}
			disabled={!!action}
		>
			{$_(action === 'download' ? 'configuration.generating' : 'configuration.download')}
		</button>
		{#if canCopyImage}
			<button type="button" on:click={copyImage} disabled={!!action}>
				{$_(action === 'copy' ? 'configuration.generating' : 'configuration.copy')}
			</button>
		{/if}
		{#if !isButton && canExportVideo}
			<div class="animation">
				<h2>{$_('configuration.animation')}</h2>
				<div class="chips">
					{#each MOTION_NAMES as motion}
						<button
							type="button"
							aria-pressed={config.motion === motion}
							on:click={() => {
								config.motion = motion;
								preview();
							}}
							disabled={!!action}>{$_(`configuration.motion_${motion}`)}</button
						>
					{/each}
				</div>
				<label class="row">
					<span>{$_('configuration.seconds')}</span>
					<input type="range" bind:value={config.seconds} min="1" max="10" step="1" />
					<output>{config.seconds} s</output>
				</label>
				<div class="buttons">
					<button type="button" on:click={downloadVideo} disabled={!!action}>
						{action === 'video'
							? `${$_('configuration.generating')} ${Math.round(progress * 100)} %`
							: $_('configuration.download_video')}
					</button>
					<button type="button" on:click={preview} disabled={!!action}>
						{$_('configuration.preview')}
					</button>
				</div>
			</div>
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

	.advanced {
		display: grid;
		gap: 0.9rem;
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

		.animation {
			flex-basis: 100%;
			margin: 0.6rem 0 0.2rem;

			.chips {
				margin-bottom: 0.8rem;
			}

			.chips button {
				flex: none;
				padding: 0.4rem 0.75rem;
				border-radius: 0.5rem;
				font-weight: 500;
			}

			.buttons {
				margin-top: 0.7rem;
			}
		}

		.buttons {
			display: flex;
			gap: 0.5rem;

			button:first-child {
				flex: 2.4;
				padding: 0.7rem 0.5rem;
			}
		}

		.primary {
			flex: 1.6;
		}

		.primary {
			background: var(--red);

			&:hover {
				background: #c00026;
			}
		}

		.video {
			flex-basis: 100%;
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
