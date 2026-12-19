<script>
	/**
	 * Scales a card's preview down to the room there is. The card inside keeps its real size,
	 * which is the one exported.
	 */

	/** Width of the stage, in px. */
	export let room = 640;

	/** @type {[number, number] | undefined} Size of the picture around the card, if any. */
	export let scene = undefined;

	/** @type {DOMRectReadOnly | undefined} */
	let size;

	$: scale = size?.width
		? Math.min(
				1,
				(scene ? scene[0] - 32 : room) / size.width,
				scene ? (scene[1] - 32) / size.height : 1
			)
		: 1;
</script>

<div style={size ? `width: ${size.width * scale}px; height: ${size.height * scale}px` : ''}>
	<div class="content" style="transform: scale({scale})" bind:contentRect={size}>
		<slot />
	</div>
</div>

<style>
	.content {
		width: max-content;
		transform-origin: 0 0;
	}
</style>
