const fs = require('fs')
const path = require('path')

const FONTS_DIR = path.join(__dirname, '..', 'public', 'fonts')
const OUTPUT_FILE = path.join(__dirname, '..', 'lib', 'fonts.ts')

const FONT_EXTENSIONS = ['.ttf', '.otf', '.woff', '.woff2', '.eot']

const PRELOAD_FONTS = ['字趣奇妙物语']

const VARIABLE_NAME_MAP = {
  'gilroy': 'gilroy',
  'cervanttis': 'cervanttis',
  '字趣奇妙物语': 'ziqumiaowu',
  '字魂正酷超级黑': 'zihunzhengku',
}

let variableCounter = 0

function getFontWeight(filename) {
  const lowerName = filename.toLowerCase()
  if (lowerName.includes('thin') || lowerName.includes('hairline')) return 100
  if (lowerName.includes('extralight') || lowerName.includes('ultralight')) return 200
  if (lowerName.includes('light')) return 300
  if (lowerName.includes('regular') || lowerName.includes('normal')) return 400
  if (lowerName.includes('medium')) return 500
  if (lowerName.includes('semibold') || lowerName.includes('demibold')) return 600
  if (lowerName.includes('extrabold') || lowerName.includes('ultrabold')) return 800
  if (lowerName.includes('black') || lowerName.includes('heavy')) return 900
  if (lowerName.includes('bold')) return 700
  return 400
}

function getFontStyle(filename) {
  const lowerName = filename.toLowerCase()
  if (lowerName.includes('italic') || lowerName.includes('oblique')) return 'italic'
  return 'normal'
}

function getFontFamily(filename) {
  let family = path.basename(filename, path.extname(filename))
  
  family = family
    .replace(/[-_](bold|light|medium|regular|thin|black|italic|oblique|semibold|extralight|extrabold|heavy|hairline|ultralight|ultrabold|demibold|extra)/gi, '')
    .replace(/[-_]\d+/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  
  return family
}

function getVariableName(family) {
  for (const [key, value] of Object.entries(VARIABLE_NAME_MAP)) {
    if (family.includes(key) || family.toLowerCase().includes(key.toLowerCase())) {
      return value
    }
  }
  
  const latinOnly = family.replace(/[^\x00-\x7F]/g, '').trim()
  if (latinOnly) {
    return latinOnly.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '')
  }
  
  variableCounter++
  return `font${variableCounter}`
}

function shouldPreload(family) {
  return PRELOAD_FONTS.some(preload => family.includes(preload))
}

function scanFonts() {
  if (!fs.existsSync(FONTS_DIR)) {
    console.log('Fonts directory does not exist, creating...')
    fs.mkdirSync(FONTS_DIR, { recursive: true })
    return []
  }

  const files = fs.readdirSync(FONTS_DIR)

  const fontMap = new Map()

  files.forEach(file => {
    const ext = path.extname(file).toLowerCase()
    if (!FONT_EXTENSIONS.includes(ext)) return

    const family = getFontFamily(file)
    const weight = getFontWeight(file)
    const style = getFontStyle(file)
    const key = `${family}-${weight}-${style}`

    if (!fontMap.has(key)) {
      fontMap.set(key, {
        family,
        weight,
        style,
        files: [],
        preload: shouldPreload(family),
        variableName: getVariableName(family)
      })
    }
    
    fontMap.get(key).files.push(file)
  })

  const fonts = []
  fontMap.forEach(font => {
    fonts.push(font)
  })

  return fonts
}

function generateFontsFile(fonts) {
  const fontExports = fonts.map((font) => {
    const varName = font.variableName
    const cssVariable = `--font-${font.family.toLowerCase().replace(/\s+/g, '-')}`
    
    const srcItems = font.files.map(f => {
      return `    {
      path: '../public/fonts/${f}',
      weight: '${font.weight}',
      style: '${font.style}',
    }`
    }).join(',\n')

    return `export const ${varName} = localFont({
  src: [
${srcItems}
  ],
  variable: '${cssVariable}',
  display: 'swap',
  preload: ${font.preload},
})`
  })

  const fontList = fonts.map((font) => {
    return `  ${font.variableName}`
  }).join(',\n')

  const fontConfigs = fonts.map((font) => {
    const className = `font-${font.family.toLowerCase().replace(/\s+/g, '-')}`
    return `  { name: '${font.family}', className: '${className}', variable: ${font.variableName}.variable, preload: ${font.preload} }`
  }).join(',\n')

  const content = `import localFont from 'next/font/local'

interface FontConfig {
  name: string
  className: string
  variable: string
  preload: boolean
}

${fontExports.join('\n\n')}

export const allFonts = [
${fontList}
]

export const fontVariables = allFonts.map(f => f.variable).join(' ')

export const fontConfigs: FontConfig[] = [
${fontConfigs}
]
`

  return content
}

function main() {
  console.log('Scanning fonts directory...')
  const fonts = scanFonts()
  console.log(`Found ${fonts.length} fonts:`)
  fonts.forEach(f => console.log(`  - ${f.family} (${f.files.join(', ')}) -> ${f.variableName}`))

  const content = generateFontsFile(fonts)
  
  const libDir = path.dirname(OUTPUT_FILE)
  if (!fs.existsSync(libDir)) {
    fs.mkdirSync(libDir, { recursive: true })
  }
  
  fs.writeFileSync(OUTPUT_FILE, content, 'utf-8')
  console.log(`Generated: ${OUTPUT_FILE}`)
}

main()
