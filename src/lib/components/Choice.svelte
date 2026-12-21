<script>
	import { createEventDispatcher } from 'svelte';

	/** A row of buttons, one of which is chosen. */
	export let label = '';

	/** @type {any} */
	export let value;

	/** @type {any[]} */
	export let options;

	/** @type {(option: any) => string} */
	export let text;

	export let disabled = false;

	const dispatch = createEventDispatcher();
</script>

<div class="choice" role="group" aria-label={label}>
	<h2>{label}</h2>
	<div class="options">
		{#each options as option}
			<button
				type="button"
				aria-pressed={value === option}
				{disabled}
				on:click={() => {
					value = option;
					dispatch('pick', option);
				}}>{text(option)}</button
			>
		{/each}
	</div>
</div>

<style>
	h2 {
		margin-bottom: 0.5rem;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--muted);
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	button {
		padding: 0.4rem 0.75rem;
		border: 0;
		border-radius: 0.5rem;
		background: var(--raised);
		font-weight: 500;
		transition: background 120ms;
	}

	button:hover {
		background: #3a3a3a;
	}

	button[aria-pressed='true'] {
		background: var(--text);
		color: #0f0f0f;
	}

	button:disabled {
		cursor: progress;
		opacity: 0.6;
	}
</style>
