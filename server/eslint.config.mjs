import js from "@eslint/js";
import globals from "globals";
import prettierPlugin from "eslint-plugin-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
	globalIgnores(["node_modules", "dist", "coverage"]),
	{
		files: ["**/*.{js,mjs,cjs}"],
		extends: [js.configs.recommended],
		languageOptions: {
			ecmaVersion: "latest",
			sourceType: "module",
			globals: globals.node,
		},
		plugins: {
			prettier: prettierPlugin,
		},
		rules: {
			"prettier/prettier": [
				"error",
				{
					useTabs: true,
					tabWidth: 4,
					singleQuote: false,
					jsxSingleQuote: false,
					trailingComma: "es5",
					endOfLine: "auto",
					semi: true,
					printWidth: 80,
					bracketSpacing: true,
					arrowParens: "avoid",
				},
			],
		},
	},
]);
