<script>
	import CoffeeLink from '$lib/components/CoffeeLink.svelte';
	import CoffeePrompt from '$lib/components/CoffeePrompt.svelte';
	import Snacks from '$lib/components/Snacks.svelte';
	import '../app.scss';
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { inject } from '@vercel/analytics';

	onMount(() => {
		inject();
		document.documentElement.lang = navigator.language;
	});
</script>

<div class="shell">
	<header class="topbar">
		<img src="/favicon.svg" alt="" width="36" height="36" />
		<h1>{$_('title')}</h1>

		<CoffeeLink />
	</header>

	<slot />
	<Snacks />
	<CoffeePrompt />
</div>

<style lang="scss">
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	.topbar {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		height: 56px;
		padding: 0 1.5rem;

		> :global(.coffee) {
			margin-left: auto;
		}

		h1 {
			font-size: 1.1rem;
			font-weight: 700;
			letter-spacing: -0.02em;
		}
	}

	@media (max-width: 700px) {
		.topbar {
			padding: 0 1rem;
		}
	}
</style>
