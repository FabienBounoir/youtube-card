import adapter from '@sveltejs/adapter-vercel';
import preprocess from "svelte-preprocess";

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: preprocess(),
	kit: {
		// explicit, as the adapter refuses to build locally on a Node it does not know yet
		adapter: adapter({ runtime: 'nodejs26.x' }),
		alias: {
			$lib: "./src/lib"
		}
	}
};
export default config;
