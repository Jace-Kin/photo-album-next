// Next.js 16 removed the "next lint" subcommand.
// Project lint now runs eslint directly with eslint-config-next flat config.
import nextConfig from 'eslint-config-next'

/** @type {import('eslint').Linter.Config[]} */
const config = [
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
    // 必须与 eslint-config-next 注册 react-hooks 插件时用的 files glob 一致。
    // flat config 中不带 files 的对象会应用到所有被 lint 的文件,包括不匹配该
    // glob 的文件,那些文件上就找不到插件 → "could not find plugin react-hooks"。
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    rules: {
      // react-hooks/set-state-in-effect (React 19 新规)对以下合法模式过严,本项目均为有意保留:
      //   - *Safe hooks(useBreakpoint/useDpr/useLayoutConfig/useResponsive)与 ThemeProvider:SSR 水合 mount 守卫,客户端首渲染后 setMounted(true) 启用客户端专用计算,避免水合不匹配;
      //   - CursorLightFollow:matchMedia('pointer: fine') 能力检测后 setEnabled(true);
      //   - useBreakpoint/useResponsive/useDpr:matchMedia/resize mount 初始化布局信息;
      //   - GalleryClient:进入 gallery 时同步纠正 isWelcomePage 导航标记、fetch 欢迎语后异步 setState。
      // 真派生 state 反模式(如原 web-vitals 的 violations via effect)已改 useMemo 派生消除。
      // 规则保留 'warn' 不关,新增的 effect 同步 setState 仍会被抓出由 review 复核;对存量合法模式不再逐行 disable。
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]

export default config
