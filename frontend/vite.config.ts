import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

const { PUBLIC_API_URL } = loadEnv('development', process.cwd(), '');

export default defineConfig({
	/*
	 * @lucide/svelte ships uncompiled .svelte sources (dist/icons/sun.js just
	 * re-exports ./sun.svelte) but declares no top-level "svelte" field, so
	 * vite-plugin-svelte's auto-detection does not pick it up and Vite
	 * externalizes it for SSR - where Node then chokes on the .svelte
	 * extension. Bundling it instead is the documented fix.
	 */
	ssr: { noExternal: ['@lucide/svelte'] },
	server: {
		fs: { allow: ['..'] },
		proxy: {
			'/api': { target: PUBLIC_API_URL, changeOrigin: true },
			'/__transmit': { target: PUBLIC_API_URL, changeOrigin: true }
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			alias: {
				'$api-registry': '../backend/.adonisjs/client/registry',
				$shared: '../backend/app/constants'
			},
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			/*
			 * `preferredLanguage` between the cookie and the fallback: a reader who
			 * has chosen a language keeps it, and one who never has lands in the one
			 * their browser asks for instead of always in English.
			 *
			 * Below the cookie, never above it. Above, a German laptop would drag an
			 * Italian reader back to German on every visit and the toggle would look
			 * broken.
			 */
			strategy: ['cookie', 'globalVariable', 'preferredLanguage', 'baseLocale']
		})
	]
});
