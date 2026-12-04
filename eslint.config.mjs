import next from 'eslint-config-next'

export default [
  { ignores: ['.next/**', '.open-next/**', 'dist/**', 'node_modules/**', 'n8n/**', '*.d.mts'] },
  ...next,
]
