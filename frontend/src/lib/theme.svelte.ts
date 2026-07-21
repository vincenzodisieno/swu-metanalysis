import { browser } from '$app/environment';

export type Theme = 'light' | 'dark';

function createThemeState() {
	let theme = $state<Theme>(
		browser ? ((document.documentElement.getAttribute('data-theme') as Theme) ?? 'light') : 'light'
	);

	function apply(next: Theme) {
		theme = next;
		if (!browser) return;
		document.documentElement.setAttribute('data-theme', next);
		localStorage.setItem('theme', next);
	}

	return {
		get current() {
			return theme;
		},
		set: apply,
		toggle() {
			apply(theme === 'dark' ? 'light' : 'dark');
		}
	};
}

export const themeState = createThemeState();
