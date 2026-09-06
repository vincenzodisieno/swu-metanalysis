import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

const { PUBLIC_API_URL, FRONTEND_PORT } = loadEnv('development', process.cwd(), '');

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
		/*
		 * Vite's own default, unless `.env` names another.
		 *
		 * `pnpm dev` starts everything at once, so the port cannot be passed on the
		 * command line - and a machine that already has something on 5173 needs to
		 * move this one without editing a tracked file. `.env` is where the API's
		 * address already lives, so it is where this belongs too.
		 */
		port: Number(FRONTEND_PORT) || 5173,
		fs: { allow: ['..'] },
		proxy: {
			'/api': { target: PUBLIC_API_URL, changeOrigin: true },
			'/__transmit': { target: PUBLIC_API_URL, changeOrigin: true }
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			/*
			 * Root-relative links, not page-relative ones.
			 *
			 * SvelteKit's default is `../meta` - portable if the app is ever served
			 * from a subdirectory, which it is not. It also defeats the locale
			 * prefix: paraglide can only keep a link relative when it starts at the
			 * root, so every `../meta` came back as a full `http://host/it/meta`,
			 * with an origin guessed from the request. Behind a proxy that
			 * terminates TLS that guess is `http://`, and every link in the page
			 * would have pointed at it.
			 */
			paths: { relative: false },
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
			 * `url` first, and that is the one that matters for anything other than a
			 * browser: with it, `/meta` is the English page and `/it/meta` the
			 * Italian one, and each has an address a search engine can index and a
			 * reader can send. Under the cookie alone both languages lived at the
			 * same address, so whichever one a crawler happened to be served was the
			 * only one that existed - and the Italian pages, which are the thing no
			 * competitor has, were the ones nobody could find.
			 *
			 * `preferredLanguage` between the cookie and the fallback: a reader who
			 * has chosen a language keeps it, and one who never has lands in the one
			 * their browser asks for instead of always in English.
			 *
			 * Below the cookie, never above it. Above, a German laptop would drag an
			 * Italian reader back to German on every visit and the toggle would look
			 * broken.
			 */
			strategy: ['url', 'cookie', 'globalVariable', 'preferredLanguage', 'baseLocale']
		})
	]
});
