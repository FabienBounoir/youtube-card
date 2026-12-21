<script>
	import { fly } from 'svelte/transition';
	import { _ } from 'svelte-i18n';
	import { answerCoffee, coffeePrompt } from '$lib/coffee';
	import CoffeeLink from './CoffeeLink.svelte';
</script>

<!-- Always in the page, so that screen readers announce what appears in it. -->
<div class="place" role="status">
	{#if $coffeePrompt}
		<div class="prompt" transition:fly={{ y: 24, duration: 250 }}>
			<strong>{$coffeePrompt}</strong>
			<p>{$_('coffee.text')}</p>
			<div class="answers">
				<CoffeeLink />
				<button type="button" on:click={() => answerCoffee('declined')}>
					{$_('coffee.decline')}
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.place {
		position: fixed;
		z-index: 1001; /* above the notifications, which would cover the buttons on a phone */
		right: 0;
		bottom: 1.25rem;
		left: 0;
		display: grid;
		justify-items: center;
		padding: 0 1rem;
		pointer-events: none;
	}

	.prompt {
		width: 100%;
		max-width: 380px;
		padding: 1.1rem 1.25rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--raised);
		box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
		pointer-events: auto;
	}

	p {
		margin: 0.3rem 0 0.9rem;
		font-size: 0.95rem;
		line-height: 1.45;
		color: #d0d0d0;
	}

	.answers {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	button {
		padding: 0.55rem 0.9rem;
		border: 0;
		border-radius: 2rem;
		background: none;
		font-size: 0.9rem;
		font-weight: 500;
		color: #d0d0d0;
	}

	button:hover {
		color: var(--text);
	}
</style>
