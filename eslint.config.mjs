import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["dist/**", "release-output/**", "installer-output/**"],
  },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
    },
  },
  {
    files: ["main.js", "preload.js"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["renderer.js", "installer.js", "i18n.js"],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: [".github/scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    rules: {
      "no-control-regex": "warn",
      "no-dupe-keys": "warn",
      "no-empty": ["warn", { allowEmptyCatch: true }],
      "no-redeclare": "warn",
      "no-undef": ["warn", { typeof: true }],
      "no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
      "no-useless-assignment": "warn",
      "no-useless-escape": "warn",
    },
  },
];
