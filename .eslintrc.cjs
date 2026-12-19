module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs'],
  parser: '@typescript-eslint/parser',
  plugins: ['react-refresh'],
  rules: {
    // Blind spots (setters, refs, intentionally-once effects, plain functions
    // closed over by mount-time listeners) make this rule mostly noise here.
    'react-hooks/exhaustive-deps': 'off',
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
  },
  overrides: [
    {
      // Entry point: renders the root component but exports nothing, so the
      // fast-refresh rule does not apply.
      files: ['src/main.tsx'],
      rules: {
        'react-refresh/only-export-components': 'off',
      },
    },
  ],
}
