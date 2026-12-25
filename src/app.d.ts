// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
	namespace svelteHTML {
		interface HTMLAttributes<T> {
			// sent by perform.js for each key typed in a field
			'on:type'?: (event: CustomEvent<string>) => void;
			// and before and after a page's scene
			'on:restart'?: () => void;
			'on:rest'?: () => void;
			'on:clock'?: (event: CustomEvent<number>) => void;
		}
	}
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
