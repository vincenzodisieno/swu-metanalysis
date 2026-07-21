import { authState } from '$lib/auth.svelte';

function createPermissionsState() {
	return {
		get slugs() {
			return authState.user?.permissions ?? [];
		},
		has(slug: string) {
			return this.slugs.includes(slug);
		},
		hasAny(slugs: string[]) {
			return slugs.some((slug) => this.has(slug));
		},
		hasAll(slugs: string[]) {
			return slugs.every((slug) => this.has(slug));
		}
	};
}

export const permissionsState = createPermissionsState();
