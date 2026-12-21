<script>
	import { _ } from 'svelte-i18n';

	/** @type {any} */
	export let config;

	$: label = $_(config.greenScreen ? 'cards.swap_back' : 'cards.swap_green');
</script>

<!-- Covers the thumbnail. data-ui keeps it out of the exported images and videos. -->
<button
	type="button"
	data-ui
	aria-label={label}
	on:click={() => (config.greenScreen = !config.greenScreen)}
>
	<span>{label}</span>
</button>

<style>
	button {
		position: absolute;
		inset: 0;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 100%;
		border: 0;
		border-radius: inherit;
		background: none;
	}

	button:focus-visible {
		outline: 3px solid #4285f4;
		outline-offset: -3px;
	}

	span {
		max-width: 90%;
		padding: 0.4rem 0.75rem;
		border-radius: 0.5rem;
		background: rgb(0 0 0 / 0.8);
		color: #ffffff;
		font-size: 0.8rem;
		font-weight: 500;
		opacity: 0;
		transition: opacity 120ms;
	}

	button:focus-visible span {
		opacity: 1;
	}

	@media (hover: hover) {
		button:hover span {
			opacity: 1;
		}
	}
</style>
