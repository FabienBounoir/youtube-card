<script>
	/** A number on wheels, like a mechanical counter: see odometer(). */
	import { locale } from 'svelte-i18n';
	import { odometer } from '$lib/counter';

	/** @type {number} */
	export let value;

	/** How many wheels, whatever the value: the room for the largest number. */
	export let wheels = 1;

	$: separator =
		new Intl.NumberFormat($locale ?? 'en').formatToParts(1e6).find(({ type }) => type === 'group')
			?.value ?? ' ';
	$: columns = odometer(value, wheels);
</script>

<div class="counter">
	{#each columns as { digit, next, roll, shown }, i}
		{#if i && (wheels - i) % 3 === 0}
			<!-- comes with the wheel on its left -->
			<span class="column" style="width: {0.28 * columns[i - 1].shown}em">
				<span class="separator">{separator}</span>
			</span>
		{/if}
		<span class="column" style="width: {0.58 * shown}em">
			<span class="wheel" style="transform: translateY({-1.15 * roll}em)">
				<b>{shown < 1 ? '' : digit}</b>
				<b>{next}</b>
			</span>
		</span>
	{/each}
</div>

<style>
	.counter {
		display: flex;
		justify-content: center;
		font-weight: 700;
		line-height: 1.15;
	}

	.column {
		display: block;
		height: 1.15em;
		overflow: hidden;
	}

	.wheel {
		display: block;
	}

	b,
	.separator {
		display: block;
		height: 1.15em;
		text-align: center;
		white-space: pre;
	}
</style>
