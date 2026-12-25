<script>
	/** The subscribe button of the pages, with its burst, and the bell that shows up after it. */
	import { _ } from 'svelte-i18n';
	import Burst from './Burst.svelte';
	import { BELL, PLAY } from '$lib/icons';

	/** @type {any} */
	export let config;

	/** Only for show otherwise: perform.js clicks every real button. */
	export let live = true;

	/** A bell to click too, instead of the one drawn in the button. */
	export let bell = false;

	let subscribed = false;
	let notified = false;

	const toggle = () => {
		subscribed = !subscribed;
		notified = false;
	};
</script>

{#if live}
	<div class="row">
		<div class="action">
			<button
				type="button"
				class="pill"
				class:black={config.subscribeStyle === 'black'}
				class:subscribed
				data-step="1"
				data-sound={bell ? 'pop' : 'bell'}
				aria-pressed={subscribed}
				on:click={toggle}
			>
				<!-- Both labels share one cell, so the button keeps its width when the text changes. -->
				<span class:hidden={subscribed}>{$_('cards.subscribe')}</span>
				<span class="done" class:hidden={!subscribed}>
					{#if !bell}
						{#key subscribed}
							<svg class:ring={subscribed} viewBox="0 0 24 24" aria-hidden="true">
								<path d={BELL} />
							</svg>
						{/key}
					{/if}
					{$_('cards.subscribed')}
				</span>
			</button>
			{#if subscribed && config.burst !== 'none'}
				<Burst
					icon={PLAY}
					colors={['#ff0033', '#ffc800', '#ff0033', '#ff7a1a']}
					soft={config.burst === 'soft'}
				/>
			{/if}
		</div>
		{#if bell && subscribed}
			<button
				type="button"
				class="bell"
				class:notified
				data-step="2"
				data-sound="bell"
				aria-pressed={notified}
				title={$_('cards.all_notifications')}
				on:click={() => (notified = !notified)}
			>
				{#key notified}
					<svg class:ring={notified} viewBox="0 0 24 24" aria-hidden="true">
						<path d={BELL} />
					</svg>
				{/key}
			</button>
		{/if}
	</div>
{:else}
	<span class="pill" class:black={config.subscribeStyle === 'black'}>{$_('cards.subscribe')}</span>
{/if}

<style lang="scss">
	.row {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.6em;
	}

	/* the burst stays above the page but behind the button */
	.action {
		position: relative;
		isolation: isolate;
	}

	button {
		border: 0;
		cursor: pointer;
		user-select: none;
		font-family: inherit;
		font-size: inherit;
	}

	.pill {
		display: inline-grid;
		flex: none;
		place-items: center;
		padding: 0 1.2em;
		border-radius: calc(20px * var(--rounding, 1));
		background: #cc0000;
		color: #ffffff;
		font-weight: 500;
		line-height: 2.5;
		white-space: nowrap;

		span {
			grid-area: 1 / 1;
		}

		&.black {
			background: var(--ink);
			color: var(--card);
		}

		&.subscribed {
			background: var(--chip);
			color: var(--ink);
			animation: pop 450ms ease-out;
		}
	}

	.hidden {
		visibility: hidden;
	}

	.done {
		display: flex;
		align-items: center;
		gap: 0.35em;
	}

	svg {
		width: 1.35em;
		height: 1.35em;
		fill: currentColor;
		transform-origin: 50% 10%;
	}

	.ring {
		animation: ring 700ms ease-out 150ms;
	}

	.bell {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.5em;
		height: 2.5em;
		border-radius: 50%;
		background: var(--chip);
		color: var(--ink);
		animation: reveal 300ms ease-out 450ms both;

		&.notified {
			background: var(--ink);
			color: var(--card);
		}
	}

	@keyframes reveal {
		from {
			scale: 0;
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
</style>
