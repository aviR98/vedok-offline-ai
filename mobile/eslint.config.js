const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['node_modules/**', '.expo/**', 'ios/**', 'android/**', 'coverage/**'],
  },
  {
    files: ['src/**/*.{js,jsx}', 'app/**/*.{js,jsx}'],
    rules: {
      'no-console': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name=/Style$/i] > JSXExpressionContainer > ObjectExpression',
          message:
            'Inline style objects are disallowed. Use StyleSheet.create + useMemo(() => createStyles(theme), [theme]).',
        },
        {
          selector:
            'JSXAttribute[name.name=/Style$/i] > JSXExpressionContainer > ArrayExpression > ObjectExpression',
          message:
            'Inline style objects inside style arrays are disallowed. Move styles to createStyles(theme).',
        },
        {
          selector:
            'JSXAttribute[name.name=/Style$/i] > JSXExpressionContainer > ArrowFunctionExpression > ArrayExpression > ObjectExpression',
          message:
            'Inline style objects inside style callbacks are disallowed. Move styles to createStyles(theme).',
        },
        {
          selector:
            'JSXAttribute[name.name=/Style$/i] > JSXExpressionContainer > ArrayExpression > LogicalExpression > ObjectExpression',
          message:
            'Inline conditional style objects are disallowed. Define named variants in createStyles(theme).',
        },
        {
          selector:
            'JSXAttribute[name.name=/Style$/i] > JSXExpressionContainer > ArrayExpression > ConditionalExpression > ObjectExpression',
          message:
            'Inline ternary style objects are disallowed. Define named variants in createStyles(theme).',
        },
      ],
    },
  },
  {
    files: ['src/utils/logger.js'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['plugins/**/*.js', '*.config.js', 'jest.setup.js'],
    languageOptions: {
      globals: {
        require: 'readonly',
        module: 'readonly',
        exports: 'readonly',
        __dirname: 'readonly',
        process: 'readonly',
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
      },
    },
  },
  {
    files: ['__tests__/**/*.js'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        require: 'readonly',
      },
    },
  },
];
