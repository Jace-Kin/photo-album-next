// Next.js 16 removed the "next lint" subcommand.
// Project lint now runs eslint directly with eslint-config-next flat config.
import nextConfig from 'eslint-config-next'

/** @type {import('eslint').Linter.Config[]} */
export default [
  ...nextConfig,
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'dist/**',
      'public/**',
      '*.bak',
      'scripts/**',
    ],
  },
  {
    rules: {
      // 挂载/订阅期的同步 setState 是 React 文档认可的「同步外部系统」模式（如 ThemeProvider 的 setMounted(true)），
      // 非 bug。降级为 warn 保留可见度，后续可逐个用「派生 state / 外部 store / useSyncExternalStore」消除。
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]
