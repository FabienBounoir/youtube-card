<script>
	/** A channel's name, cut when there is no room, and its badge. */
	export let name = '';
	export let verified = false;
</script>

<div>
	<strong>{name}</strong>
	{#if verified}
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="12" cy="12" r="10" />
			<path d="M7.5 12.3l3 3 6-6.3" />
		</svg>
	{/if}
</div>

<style>
	div {
		display: flex;
		align-items: center;
		gap: 0.3em;
		min-width: 0;
	}

	strong {
		min-width: 0;
		overflow: hidden;
		/* letters can be a hair wider once drawn larger, in the video */
		padding-right: 2px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	svg {
		flex: none;
		width: 0.75em;
		height: 0.75em;
		fill: var(--muted);
	}

	path {
		fill: none;
		stroke: var(--card);
		stroke-width: 2.4;
		stroke-linecap: round;
	}
</style>
