export const APP_NAME = '溪溪成长影集'

// 站点展示标题(GalleryHeader 头部与导出分享相册顶栏共用)
export const SITE_TITLE = "Xixi's Growth Journey"

// 自动播放间隔:前端唯一来源。DB Settings.autoPlayInterval 是遗留未消费字段(supa 检验前后端零引用),勿双写。
export const AUTO_PLAY_INTERVAL = 2700

export const BANNER_INTERVAL = 3000

export const TYPING_SPEED = 80

export const GRID_COLUMNS = 3

export const GRID_GAP = 16

export const HEADER_HEIGHT = 72

export const HEADER_HEIGHT_MOBILE = 60

export const EXPIRY_OPTIONS = [
  { value: 1, label: '1天' },
  { value: 3, label: '3天' },
  { value: 7, label: '7天' },
  { value: 30, label: '30天' },
  { value: 0, label: '永久有效' },
] as const

export const DEFAULT_TAGS = ['宝宝', '婴儿', '幼儿', '成长', '记录']

export const WELCOME_MESSAGE = `致我们的小天使溪溪：
2025年7月26日，小小的你是落在我们生命里的一束光
从你第一声啼哭撞进我们的生命里，我们的世界有了新的刻度
从此，平凡的日子变了不平凡的意义
你努力抬头看世界的样子，是爸爸妈妈见过最美的风景
虽然新手爸妈的日子有点忙碌，但只要看到你的笑脸，所有的疲惫都烟消云散
你是上天送来的礼物，这本影集，装着你第一次吃奶、第一次微笑、第一次抬头……
装着爸爸妈妈藏不住的欢喜与小心翼翼。
愿你往后余生，平安、健康、快乐，被爱包围，慢慢长大，每一步都走得坚定而温柔。
往后，我们会继续做你的 "专属摄影师"，陪你慢慢探索这个美好的世界，陪你走过岁岁年年
这是我们写给你的第一封 "时光情书"
—— 爱你的爸爸妈妈`

export const DEFAULT_DESCRIPTION = '宝宝成长记录'
