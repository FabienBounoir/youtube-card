<script>
	/** The like button of the pages, with its burst. */
	import { _ } from 'svelte-i18n';
	import Burst from './Burst.svelte';
	import { THUMB, THUMB_OUTLINE } from '$lib/icons';

	/** @type {any} */
	export let config;

	/** Written in the button; a Short writes it below. */
	export let label = '';

	/** Only for show otherwise: perform.js clicks every real button. */
	export let live = true;

	let liked = false;
</script>

<div class="action">
	{#if live}
		<button
			type="button"
			class="like"
			class:round={!label}
			class:liked
			data-sound="pop"
			aria-pressed={liked}
			title={$_('cards.like')}
			on:click={() => (liked = !liked)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={liked ? THUMB : THUMB_OUTLINE} /></svg>
			{label}
		</button>
		{#if liked && config.burst !== 'none'}
			<Burst
				icon={THUMB}
				colors={['#065fd4', '#ff0033', '#ffc800', '#3ea6ff']}
				soft={config.burst === 'soft'}
			/>
		{/if}
	{:else}
		<span class="like" class:round={!label}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={THUMB_OUTLINE} /></svg>{label}
		</span>
	{/if}
</div>

<style lang="scss">
	/* the burst stays above the page but behind the button */
	.action {
		position: relative;
		isolation: isolate;
	}

	.like {
		--round: calc(20px * var(--rounding, 1));

		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4em;
		height: 2.5em;
		padding: 0 0.9em;
		border: 0;
		border-radius: var(--round) 0 0 var(--round);
		background: var(--chip);
		color: var(--ink);
		cursor: pointer;
		user-select: none;
		font-family: inherit;
		font-size: inherit;
		font-weight: 500;
		white-space: nowrap;

		&.round {
			gap: 0;
			width: 44px;
			height: 44px;
			padding: 0;
			border-radius: 50%;
		}
	}

	svg {
		width: 1.6em;
		height: 1.6em;
		fill: currentColor;
	}

	.round svg {
		width: 24px;
		height: 24px;
	}

	.liked {
		background: #065fd4;
		color: #ffffff;
		animation: pop 450ms ease-out;

		svg {
			transform-origin: 20% 90%;
			animation: thumb 550ms ease-out;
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
</style>
