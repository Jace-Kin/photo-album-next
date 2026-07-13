const https = require('https')
const http = require('http')
const fs = require('fs')
const path = require('path')

const BIN_DIR = path.join(__dirname, '..', 'bin')

const DOWNLOADS = [
  {
    platform: 'windows',
    arch: 'amd64',
    filename: 'cloudflared-windows-amd64.exe',
    url: 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'
  },
  {
    platform: 'linux',
    arch: 'amd64',
    filename: 'cloudflared-linux-amd64',
    url: 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64'
  }
]

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http
    
    console.log(`Downloading: ${url}`)
    console.log(`Destination: ${dest}`)
    
    const file = fs.createWriteStream(dest)
    
    const request = protocol.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        file.close()
        fs.unlinkSync(dest)
        downloadFile(response.headers.location, dest).then(resolve).catch(reject)
        return
      }
      
      if (response.statusCode !== 200) {
        file.close()
        fs.unlinkSync(dest)
        reject(new Error(`Failed to download: HTTP ${response.statusCode}`))
        return
      }
      
      const totalBytes = parseInt(response.headers['content-length'], 10)
      let downloadedBytes = 0
      
      response.on('data', (chunk) => {
        downloadedBytes += chunk.length
        const percent = totalBytes ? Math.round((downloadedBytes / totalBytes) * 100) : 0
        process.stdout.write(`\rDownloading: ${percent}% (${(downloadedBytes / 1024 / 1024).toFixed(2)} MB)`)
      })
      
      response.pipe(file)
      
      file.on('finish', () => {
        file.close()
        console.log('\nDownload complete!')
        resolve()
      })
    })
    
    request.on('error', (err) => {
      file.close()
      fs.unlinkSync(dest)
      reject(err)
    })
    
    request.setTimeout(300000, () => {
      request.destroy()
      reject(new Error('Download timeout'))
    })
  })
}

async function main() {
  console.log('=== Downloading cloudflared binaries (latest version) ===\n')
  
  if (!fs.existsSync(BIN_DIR)) {
    fs.mkdirSync(BIN_DIR, { recursive: true })
    console.log(`Created directory: ${BIN_DIR}\n`)
  }
  
  for (const download of DOWNLOADS) {
    const dest = path.join(BIN_DIR, download.filename)
    
    if (fs.existsSync(dest)) {
      console.log(`\n[DELETE] Removing old ${download.filename}...`)
      fs.unlinkSync(dest)
    }
    
    console.log(`\n[${download.platform}-${download.arch}]`)
    try {
      await downloadFile(download.url, dest)
      
      if (download.platform !== 'windows') {
        fs.chmodSync(dest, '755')
        console.log('Set executable permissions')
      }
    } catch (error) {
      console.error(`\nFailed to download ${download.filename}:`, error.message)
    }
  }
  
  console.log('\n=== Download complete ===')
  console.log('\nBinaries location:', BIN_DIR)
  
  const files = fs.readdirSync(BIN_DIR)
  console.log('\nDownloaded files:')
  for (const file of files) {
    const stats = fs.statSync(path.join(BIN_DIR, file))
    console.log(`  - ${file} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`)
  }
}

main().catch(console.error)
