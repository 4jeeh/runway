import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**'] },
  js.configs.recommended,
  { rules: { 'no-console': 'error', 'no-empty': 'error', 'no-eval': 'error',
    'no-restricted-syntax': ['error', {
      selector: "AssignmentExpression[left.property.name='innerHTML']",
      message: 'Gunakan textContent atau elemen DOM untuk data simulasi.',
    }] } },
  { files: ['src/main.js', 'src/ui/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['src/cli.js', 'tests/**/*.js'], languageOptions: { globals: globals.node } },
  { files: ['tests/web.smoke.js'], languageOptions: { globals: globals.browser } },
];
