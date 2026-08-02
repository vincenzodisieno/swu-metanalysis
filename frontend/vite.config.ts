import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

const { PUBLIC_API_URL } = loadEnv('development', process.cwd(), '');

export default defineConfig({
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
			emitTsDeclarations: true
		})
	]
});
