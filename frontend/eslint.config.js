import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

/*
 * Emoji, variation selectors and dingbats. Deliberately excludes General
 * Punctuation and Geometric Shapes, so the typography the UI does use
 * (— … · – ×) stays legal.
 */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}/gu;

/**
 * The UI is SVG-icons-only (see CLAUDE.md). This scans raw source text rather
 * than string literals on purpose: an emoji sitting in Svelte markup is
 * template text, not a Literal node, so a node-based rule would wave through
 * exactly the case that matters.
 */
const noEmoji = {
	meta: {
		type: 'problem',
		docs: { description: 'Disallow emoji; the UI uses SVG icons only.' },
		schema: [],
		messages: {
			found: 'Emoji "{{emoji}}" is not allowed - use an SVG icon instead (see CLAUDE.md).'
		}
	},
	create(context) {
		return {
			Program() {
				const source = context.sourceCode;
				for (const match of source.text.matchAll(EMOJI)) {
					context.report({
						loc: {
							start: source.getLocFromIndex(match.index),
							end: source.getLocFromIndex(match.index + match[0].length)
						},
						messageId: 'found',
						data: { emoji: match[0] }
					});
				}
			}
		};
	}
};

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		plugins: { house: { rules: { 'no-emoji': noEmoji } } },
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			'no-undef': 'off',
			'house/no-emoji': 'error'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		rules: {}
	}
);
