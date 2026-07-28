import localFont from 'next/font/local'

interface FontConfig {
  name: string
  className: string
  variable: string
  preload: boolean
}

export const bellamystevenson = localFont({
  src: [
    {
      path: '../public/fonts/Bellamy-Stevenson-2.otf',
      weight: '400',
      style: 'normal',
    }
  ],
  variable: '--font-bellamy-stevenson',
  display: 'swap',
  preload: false,
})

export const cervanttis = localFont({
  src: [
    {
      path: '../public/fonts/Cervanttis.ttf',
      weight: '400',
      style: 'normal',
    }
  ],
  variable: '--font-cervanttis',
  display: 'swap',
  preload: false,
})

export const gilroy = localFont({
  src: [
    {
      path: '../public/fonts/Gilroy-Bold.ttf',
      weight: '700',
      style: 'normal',
    }
  ],
  variable: '--font-gilroy',
  display: 'swap',
  preload: false,
})

export const zihunzhengku = localFont({
  src: [
    {
      path: '../public/fonts/zihunzhengku.ttf',
      weight: '400',
      style: 'normal',
    }
  ],
  variable: '--font-zihunzhengku',
  display: 'swap',
  preload: false,
})

export const zqmqw = localFont({
  src: [
    {
      path: '../public/fonts/zqmqw.ttf',
      weight: '400',
      style: 'normal',
    }
  ],
  variable: '--font-zqmqw',
  display: 'swap',
  preload: false,
})

export const ziqumiaowu = zqmqw

export const allFonts = [
  bellamystevenson,
  cervanttis,
  gilroy,
  zihunzhengku,
  zqmqw
]

export const fontVariables = allFonts.map(f => f.variable).join(' ')

export const fontConfigs: FontConfig[] = [
  { name: 'Bellamy Stevenson', className: 'font-bellamy-stevenson', variable: bellamystevenson.variable, preload: false },
  { name: 'Cervanttis', className: 'font-cervanttis', variable: cervanttis.variable, preload: false },
  { name: 'Gilroy', className: 'font-gilroy', variable: gilroy.variable, preload: false },
  { name: 'zihunzhengku', className: 'font-zihunzhengku', variable: zihunzhengku.variable, preload: false },
  { name: 'zqmqw', className: 'font-zqmqw', variable: zqmqw.variable, preload: false }
]
