<script>
	export let value = false;
</script>

<input type="checkbox" role="switch" bind:checked={value} {...$$restProps} />

<style>
	input {
		appearance: none;
		flex: none;
		width: 40px;
		height: 24px;
		padding: 3px;
		border-radius: 12px;
		background: #5c5c5c;
		cursor: pointer;
		transition: background 150ms;
	}

	input::before {
		content: '';
		display: block;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: #fff;
		transition: transform 150ms;
	}

	input:checked {
		background: var(--red);
	}

	input:checked::before {
		transform: translateX(16px);
	}
</style>
