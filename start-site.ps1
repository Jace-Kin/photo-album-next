# start-site.ps1 — 溪溪成长影集一键启动器
# 双击 start-site.cmd 调用。跨磁盘/跨设备可移植:自动判磁盘速度选 dev/prod,
# 自动避让占用端口,自动装依赖/生成 Prisma Client/补 .env,启动后自动开浏览器。
param(
  [ValidateSet('auto','dev','prod')] [string]$Mode = 'auto',
  [int]$Port = 0,
  [string]$HostName = '0.0.0.0',     # 默认监听全部网卡,便于手机同局域网直接访问
  [switch]$Rebuild,                   # 生产模式强制重新构建
  [switch]$NoBrowser,                 # 不自动开浏览器
  [switch]$NoInstall,                 # 缺依赖也不自动 npm install
  [int]$ProbeStart = 3000             # 端口探测起点
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new() } catch {}
try { $ErrorView = 'NormalView' } catch {}

$root = $PSScriptRoot
if (-not $root) { $root = Split-Path -Parent $MyInvocation.MyCommand.Path }

function W-Info($m) { Write-Host $m -ForegroundColor Cyan }
function W-Ok($m)   { Write-Host $m -ForegroundColor Green }
function W-Warn($m) { Write-Host $m -ForegroundColor Yellow }
function W-Err($m)  { Write-Host $m -ForegroundColor Red }
# 统一的致命错误出口:打印原因 -> 等待(让 .cmd 的 pause 接住窗口) -> 退出码 1
function W-Die($m)  { W-Err $m; Start-Sleep -Seconds 3; exit 1 }
# Claude Code 风格步骤指示:✻ 步骤名 ...(耗时)
$script:stepSw = [Diagnostics.Stopwatch]::StartNew()
function W-Step([int]$n, [string]$total, [string]$name) {
  Write-Host ''
  Write-Host ('✻ ' + $n + '/' + $total + '  ' + $name + ' ...') -ForegroundColor Magenta
}

# ---------- Claude Code 风格标题横幅 ----------
function Get-DisplayWidth([string]$s) {
  # 控制台显示宽度:CJK/全角字符占 2 列,其余占 1 列。仅用于横幅对齐。
  $w = 0
  foreach ($ch in $s.ToCharArray()) {
    $c = [int]$ch
    if (($c -ge 0x2E80 -and $c -le 0x9FFF) -or ($c -ge 0xF900 -and $c -le 0xFAFF) -or ($c -ge 0xFF01 -and $c -le 0xFF60)) { $w += 2 } else { $w += 1 }
  }
  return $w
}
function W-BannerLine([string]$text, [string]$fg = 'Gray') {
  # 内容宽固定 52,按显示宽度右补空格,保证右边框对齐
  $pad = [Math]::Max(52 - (Get-DisplayWidth $text), 0)
  Write-Host '│ '  -ForegroundColor DarkCyan -NoNewline
  Write-Host $text   -ForegroundColor $fg     -NoNewline
  Write-Host (' ' * $pad) -NoNewline
  Write-Host ' │'    -ForegroundColor DarkCyan
}
function Show-Banner {
  $edge = '╭' + ('─' * 54) + '╮'
  $bottom = '╰' + ('─' * 54) + '╯'
  Write-Host ''
  Write-Host $edge   -ForegroundColor DarkCyan
  W-BannerLine ''
  # 标题行:✻ 星标(洋红) + 中文标题(白) + 英文副题(灰),手工分色但宽度统一核算
  Write-Host '│ '  -ForegroundColor DarkCyan -NoNewline
  Write-Host '✻ '  -ForegroundColor Magenta   -NoNewline
  Write-Host '溪溪成长影集' -ForegroundColor White -NoNewline
  $rest = ' · Photo Album Launcher'
  $used = 1 + 1 + 12 + (Get-DisplayWidth $rest)   # ✻(1)+空格(1)+中文(12)
  $pad = [Math]::Max(52 - $used, 0)
  Write-Host $rest  -ForegroundColor Gray -NoNewline
  Write-Host (' ' * $pad) -NoNewline
  Write-Host ' │' -ForegroundColor DarkCyan
  W-BannerLine ''
  W-BannerLine '一键启动 · 自动选模式 · 自动避让端口 · 手机可访问' 'DarkGray'
  W-BannerLine ''
  Write-Host $bottom -ForegroundColor DarkCyan
  Write-Host ''
}

function Get-LanIp {
  # 用 ipconfig 解析更稳健:Get-NetIPConfiguration 在无 console / pipe 上下文会抛 Win32 0xE9
  # (被顶层 catch 抓到会让脚本提前退出)。退化到 Get-NetIPConfiguration 兜底,全失败回空串。
  try {
    $raw = & cmd /c 'ipconfig' 2>$null
    $m = $raw | Select-String -Pattern 'IPv4 Address.*:\s*([0-9.]+)' -AllMatches
    $ips = foreach ($x in $m) { if ($x.Matches.Groups.Count -gt 1) { $x.Matches.Groups[1].Value } }
    if ($ips -and $ips.Count -gt 0) { return ($ips | Select-Object -First 1) }
  } catch {}
  try { (Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultIPGateway -ne $null } | Select-Object -First 1).IPv4Address.IPAddress } catch { '' }
}

function Test-PortFree([int]$p) {
  # 把 IPv6 监听(next dev 默认绑 [::] 端口)也判为占用:仅 IPv4 bind 会因地址族不同而漏判。
  # 故先 connect 探测 IPv4+IPv6 loopback,连得上 = 有人监听 = 不空闲。
  foreach ($ip in @('127.0.0.1','::1')) {
    try {
      $c = New-Object System.Net.Sockets.TcpClient
      $iar = $c.BeginConnect($ip, $p, $null, $null)
      $done = $iar.AsyncWaitHandle.WaitOne(180, $false)
      if ($done -and $c.Connected) { $c.Close(); return $false }
      $c.Close()
    } catch {}
  }
  # 无人监听 -> 再试 IPv4 bind 确认可声明
  try {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $p)
    $l.Start(); $l.Stop(); return $true
  } catch { return $false }
}
function Find-FreePort([int]$from, [int]$count) {
  for ($i = 0; $i -lt $count; $i++) {
    $p = $from + $i
    if (Test-PortFree $p) { return $p }
  }
  throw ('在 ' + $from + '..' + ($from + $count - 1) + ' 范围内找不到可用端口,请释放占用或用 -Port 指定')
}

function Find-RunningInstance {
  # 本应用已在跑就直接复用,避免与 Next 项目级 dev 锁冲突。
  # 用进程命令行验身:监听端口对应进程的命令行含本项目 
  #  "<root>\node_modules\next\" 即视为本项目的 Next(dev 或 start),不依赖 HTTP(免疫僵死/冷路由)。
  $rootMarker = Join-Path $root 'node_modules\next'
  $conns = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -ge 3000 -and $_.LocalPort -le 3020 }
  foreach ($c in $conns) {
    $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess) -ErrorAction SilentlyContinue
    if (-not $proc) { continue }
    if ($proc.CommandLine -and ($proc.CommandLine -like ('*' + $rootMarker + '*'))) { return $c.LocalPort }
  }
  return 0
}

# 写 4MB 临时文件测吞吐,据此判本地 SSD 还是慢盘(网络盘/USB 等)
# 持久化写吞吐基准(fsync 测真实落盘速度,仅用 Last-Resort 兜底)
function Test-PersistThroughput {
  param([Parameter(Mandatory=$true)][string]$Path, [int]$MB = 16, [int]$Rounds = 3)
  $file = Join-Path $Path ('_fsbench_' + [Guid]::NewGuid().ToString('N') + '.bin')
  try {
    $buf = New-Object byte[] ($MB * 1MB)
    $rates = @()
    $fs = [IO.File]::Open($file, 'Create','Write','None')
    foreach ($r in 1..$Rounds) {
      $fs.Position = 0
      $fs.Write($buf, 0, $buf.Length)
      $sw = [Diagnostics.Stopwatch]::StartNew()
      $fs.Flush($true)
      $sw.Stop()
      $sec = $sw.Elapsed.TotalSeconds
      if ($sec -le 0) { $sec = 0.001 }
      $rates += ($MB / $sec)
    }
    $fs.Dispose()
    $rates = $rates | Sort-Object
    return @{ MBps = $rates[[int]($rates.Count/2)]; Ms = $rates }
  } catch {
    return @{ MBps = -1; Ms = @() }
  } finally {
    Remove-Item $file -Force -ErrorAction SilentlyContinue
  }
}

# 慢盘判定:总线优先(USB/外接物理盘最可靠),WMI 兜底,吞吐兜底。理由:USB 机械盘 UASP 下连续写可达 58MB/s,
# 仅凭吞吐会误判 SSD;原 4MB 不 fsync 落 OS 缓存时也不稳。
function Test-IsSlowPath {
  param([Parameter(Mandatory=$true)][string]$Path)
  $letter = ($Path -replace '^([A-Za-z]):.*','$1').ToUpper()
  # ---- A) 总线属性(物理信号最可靠) ----
  try {
    $partInfo = Get-Partition -DriveLetter $letter -ErrorAction Stop
    $dn = $partInfo.DiskNumber
    $pd = Get-PhysicalDisk -ErrorAction SilentlyContinue | Where-Object { "$($_.DeviceId)" -eq "$dn" } | Select-Object -First 1
    if ($pd) {
      $bt = [string]$pd.BusType
      $mt = [string]$pd.MediaType
      if ($bt -in @('USB','1394','IEEE1394','1394B','SD','MMC','Serial')) {
        return @{ IsSlow = $true; Reason = ('BusType=' + $bt + '(USB/外接)'); Source = 'BusType'; MBps = $null }
      }
      if ($mt -in @('Unspecified','Removable') -and $bt -notin @('SATA','NVMe','SCSI','RAID')) {
        return @{ IsSlow = $true; Reason = ('MediaType=' + $mt + ' + BusType=' + $bt); Source = 'MediaType'; MBps = $null }
      }
    }
  } catch {}
  # ---- B) WMI 兜底(USB-SCSI 桥接盘 PNP 可能是 SCSI\ 而非 USBSTOR\) ----
  try {
    $filter = "DeviceID='" + $letter + ":'"
    $ld = Get-CimInstance Win32_LogicalDisk -Filter $filter -ErrorAction Stop
    $partInst = $ld | Get-CimAssociatedInstance -ResultClassName Win32_DiskPartition -ErrorAction SilentlyContinue
    $disk = $partInst | Get-CimAssociatedInstance -ResultClassName Win32_DiskDrive -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($disk) {
      $pnp = [string]$disk.PNPDeviceID
      $it = [string]$disk.InterfaceType
      $med = [string]$disk.MediaType
      $pnpRoot = $pnp -replace '\\.*',''
      if ($pnp -like 'USBSTOR*' -or $pnp -like 'USB*' -or $it -eq 'USB' -or $med -like 'External*' -or $med -like 'Removable*') {
        return @{ IsSlow = $true; Reason = ('外接盘(PNP根=' + $pnpRoot + ',IF=' + $it + ',Med=' + $med + ')'); Source = 'WMI'; MBps = $null }
      }
    }
  } catch {}
  # ---- C) 吞吐兜底(总线拿不到,如网络盘/NAS) ----
  $bench = Test-PersistThroughput -Path $Path
  $mbps = [Math]::Round($bench.MBps, 1)
  if ($mbps -lt 15) {
    return @{ IsSlow = $true; Reason = ('持久吞吐=' + $mbps + ' MB/s < 15(总线未知)'); Source = 'Throughput'; MBps = $mbps }
  }
  return @{ IsSlow = $false; Reason = ('本地盘 + 持久吞吐=' + $mbps + ' MB/s'); Source = 'Throughput'; MBps = $mbps }
}
function Stop-ProcessTree($proc) {
  if (-not $proc) { return }
  try { & taskkill /T /F /PID $proc.Id 2>$null | Out-Null } catch {}
  try { if (-not $proc.HasExited) { $proc.Kill() } } catch {}
}

try {
# ---------------- 0. 前置 ----------------
try { $Host.UI.RawUI.WindowTitle = '溪溪成长影集 · 启动中' } catch { <# headless 计划任务下 RawUI 可能为空,忽略 #> }
Show-Banner
W-BannerLine ('项目目录: ' + $root) 'Cyan'

if (-not (Test-Path (Join-Path $root 'package.json'))) {
  W-Die '未找到 package.json,请把 start-site.cmd/.ps1 放在项目根目录(photo-album-next)。'
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  W-Die '未检测到 Node.js,请先安装 Node 18+ : https://nodejs.org'
}
W-Ok ('Node.js ' + (node -v 2>$null) + ' OK')
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { W-Die '未检测到 npm' }

# 磁盘空间预检:构建产物(.next 可达 500MB+)与依赖安装都需要可写空间,
# 磁盘满会让构建以难以理解的 EACCES/ENOSPC 失败,这里提前给出明确指引。
$MIN_FREE_GB = 2
try {
  $drive = (Get-Item $root).PSDrive
  $freeGB = [math]::Round($drive.Free / 1GB, 1)
  if ($freeGB -lt $MIN_FREE_GB) {
    W-Die ("磁盘剩余空间仅 {0} GB(低于 {1} GB 预检线),构建/安装可能失败。`n请清理 {2}: 盘空间后重试(清理 .next\cache 与 npm cache 见效最快)。" -f $freeGB, $MIN_FREE_GB, $drive.Name)
  }
  W-Ok ('磁盘剩余 ' + $freeGB + ' GB OK')
} catch {
  # 取不到盘符信息(罕见环境)不阻塞启动
}

# ---------------- 1. 依赖 ----------------
W-Step 1 6 '依赖检查'
if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  if ($NoInstall) { W-Die '缺少 node_modules 且 -NoInstall 已指定,无法启动' }
  W-Info '缺少 node_modules,执行 npm install (首次较慢)...'
  & cmd /c 'npm install'
  if ($LASTEXITCODE -ne 0) { W-Die 'npm install 失败' }
  W-Ok '依赖安装完成'
} else {
  W-Ok '依赖已就绪(node_modules)'
}
$prismaGen = Join-Path $root 'node_modules/.prisma/client'
if (-not (Test-Path $prismaGen)) {
  W-Info '生成 Prisma Client (首次需要)...'
  & cmd /c 'npx prisma generate'
  if ($LASTEXITCODE -ne 0) { W-Warn 'prisma generate 异常,继续尝试启动(若报错请手动运行 npm run db:generate)' }
  else { W-Ok 'Prisma Client 就绪' }
}
$envFile = Join-Path $root '.env'
if (-not (Test-Path $envFile) -and (Test-Path (Join-Path $root '.env.example'))) {
  Copy-Item (Join-Path $root '.env.example') $envFile -Force
  W-Warn '已从 .env.example 创建 .env。AI 功能需填入 AGNES_API_KEY,否则生成描述/标签会失败。'
}

# ---------------- 1.5 复用检测 ----------------
$existing = Find-RunningInstance
if ($existing -gt 0) {
  Write-Host ''
  W-Ok ('✻ 本应用已在运行(端口 ' + $existing + '),直接打开浏览器,不再重复启动。')
  if (-not $NoBrowser) { try { Start-Process ('http://localhost:' + $existing + '/home') } catch {} }
  Start-Sleep -Seconds 1
  exit 0
}

# ---------------- 2. 磁盘类型判定（总线优先,吞吐兜底） ----------------
W-Step 2 6 '磁盘类型判定'
$diskProbe = Test-IsSlowPath -Path $root
$isSlow = $diskProbe.IsSlow
$mbps = if ($null -ne $diskProbe.MBps) { [Math]::Round($diskProbe.MBps, 1) } else { 0 }
if ($isSlow) { W-Warn ('慢盘(移动/网络盘) | 判据=' + $diskProbe.Source + ' | ' + $diskProbe.Reason + ' → 生产模式') }
else         { W-Ok   ('本地快速盘(SSD/NVMe) | 判据=' + $diskProbe.Source + ' | ' + $diskProbe.Reason + ' → 开发模式') }

# ---------------- 3. 模式 ----------------
$resolvedMode = $Mode
$autoNote = ''
if ($Mode -eq 'auto') {
  $autoNote = '(自动选择)'
  if ($isSlow) { $resolvedMode = 'prod' } else { $resolvedMode = 'dev' }
}
W-Info ('运行模式: ' + $resolvedMode + ' ' + $autoNote)

# ---------------- 4. 端口 ----------------
W-Step 3 6 '端口探测'
if ($Port -gt 0) {
  $port = $Port
  if (-not (Test-PortFree $port)) {
    W-Warn ('端口 ' + $port + ' 被占用,自动从该端口起向上寻找')
    $port = Find-FreePort $Port 21
  }
} else {
  $port = Find-FreePort $ProbeStart 21
}
W-Info ('监听端口: ' + $port)
$env:NEXT_PUBLIC_APP_URL = ('http://localhost:' + $port)

# ---------------- 5. 生产构建 ----------------
W-Step 4 6 '构建检查'
$buildId = Join-Path $root '.next/BUILD_ID'
$needBuild = $false
if ($resolvedMode -eq 'prod') {
  if (-not (Test-Path $buildId)) { $needBuild = $true } elseif ($Rebuild) { $needBuild = $true }
  if ($needBuild) {
    $memGB = [Math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
    W-Info ('生产构建开始(物理内存 ' + $memGB + ' GB),编译期间请耐心等待...')
    if ($memGB -lt 4) {
      W-Warn '内存 <4GB,使用低内存构建(较慢但不易 OOM)'
      & cmd /c 'npm run build:low-memory'
    } else {
      & cmd /c 'npm run build'
    }
    if ($LASTEXITCODE -ne 0) { W-Die '生产构建失败。可先加 -Mode dev 跑开发模式排查' }
    W-Ok '生产构建完成'
  } else {
    W-Ok '复用已有生产构建(.next/BUILD_ID)。改了代码请加 -Rebuild 重新构建。'
  }
} else {
  W-Ok '开发模式无需构建'
}

# ---------------- 5.5 数据库 WAL 合并 ----------------
# SQLite WAL 模式下写入先进 dev.db-wal,主 db mtime 不更新,新进程可能读不到 WAL 里的编辑。
# 启动新服务器前先把 WAL 合并回主 dev.db 并 truncate WAL,保证任何打开方式起步时看到完整最新数据。
$ckptScript = Join-Path $root 'scripts\db-checkpoint.cjs'
if (Test-Path $ckptScript) {
  try {
    $out = & cmd /c ('node "' + $ckptScript + '" 2>&1')
    W-Info ('  ' + ($out -join ' '))
  } catch { W-Warn ('  checkpoint 跳过: ' + $_.Exception.Message) }
} else { W-Warn '  scripts\db-checkpoint.cjs 不存在,跳过 WAL 合并' }

# ---------------- 6. 启动服务器 ----------------
W-Step 5 6 '启动服务器'
$logDir = Join-Path $root '.dev-logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$stamp = (Get-Date -Format 'yyyyMMdd-HHmmss')
$logOut = Join-Path $logDir ('server-' + $stamp + '.log')
$logErr = Join-Path $logDir ('server-' + $stamp + '.err')

if ($resolvedMode -eq 'dev') {
  $argList = @('/c','npm','run','dev','--','-p',"$port",'-H',$HostName)
} else {
  $argList = @('/c','npm','run','start','--','-p',"$port",'-H',$HostName)
}
$showCmd = ($argList -join ' ')
W-Info ('启动: ' + $showCmd)
$server = Start-Process -FilePath 'cmd.exe' -ArgumentList $argList -WorkingDirectory $root -NoNewWindow -PassThru -RedirectStandardOutput $logOut -RedirectStandardError $logErr
W-Ok ('服务器进程 PID=' + $server.Id + '  日志: ' + $logOut)

# ---------------- 7. 等待就绪 ----------------
W-Step 6 6 '等待服务就绪'
# 慢盘(USB/网络盘)下 Next.js 虽 ~16s 报 Ready,但首次 GET /home 要从磁盘加载 chunk、
# 初始化 SQLite、跑 middleware,实际响应可能远超 60s。故:窗口拉长 + 单次探测超时拉长 +
# 日志旁证(Next.js 自报 Ready 即不误杀,再延长确认探测一次)。
$readyTimeout = if ($resolvedMode -eq 'prod' -and -not $needBuild) { 120 } else { 180 }
$deadline = (Get-Date).AddSeconds($readyTimeout)
W-Info '等待服务就绪...'
$ready = $false
$probe = [Diagnostics.Stopwatch]::StartNew()
while ((Get-Date) -lt $deadline) {
  if ($server.HasExited) { W-Err '服务器进程意外退出'; break }
  try {
    $r = Invoke-WebRequest ('http://127.0.0.1:' + $port + '/home') -UseBasicParsing -TimeoutSec 10
    if ($r) { $ready = $true; break }
  } catch { Start-Sleep -Milliseconds 700 }
  # 进度提示：每 15s 告知用户仍在等待(dev/prod 首次均可能较慢,网络盘更慢),避免被误以为卡死。
  if (($probe.Elapsed.TotalSeconds -ge 15) -and (([int]$probe.Elapsed.TotalSeconds) % 15 -eq 0)) {
    W-Info ('  仍在等待 ' + $resolvedMode + ' server 就绪... 已用 ' + [int]$probe.Elapsed.TotalSeconds + 's(慢盘较慢属正常)')
    Start-Sleep -Milliseconds 1500
  }
}
if (-not $ready -and -not $server.HasExited) {
  # 日志旁证:Next.js 已在日志打印 "Ready in" / "Local:" 说明监听已起,只是 HTTP 探测
  # 因慢盘首次请求超时未拿到响应。此时不杀进程,做一次最长确认探测(30s 单次)。
  $logTail = Get-Content $logOut -Tail 50 -ErrorAction SilentlyContinue
  $nextReady = $false
  if ($logTail) {
    foreach ($l in $logTail) {
      if ($l -match 'Ready in|Local:\s+http://localhost') { $nextReady = $true; break }
    }
  }
  if ($nextReady) {
    W-Warn ('HTTP 探测超时但日志显示 Next.js 已 Ready,延长确认探测(30s)...')
    try {
      $r = Invoke-WebRequest ('http://127.0.0.1:' + $port + '/home') -UseBasicParsing -TimeoutSec 30
      if ($r) { $ready = $true; W-Ok '确认探测成功,服务可用' }
    } catch { W-Err ('确认探测仍失败: ' + ($_.Exception.Message -replace "`n",' ')) }
  }
}
if (-not $ready) {
  W-Err ('服务未在 ' + $readyTimeout + 's 内就绪,最近日志:')
  Get-Content $logErr -Tail 30 -ErrorAction SilentlyContinue
  Get-Content $logOut -Tail 30 -ErrorAction SilentlyContinue
  Stop-ProcessTree $server
  Start-Sleep -Seconds 3; exit 1
}
$elapsed = [int]$script:stepSw.Elapsed.TotalSeconds
$lan = Get-LanIp
# 就绪汇总:Claude Code 风格圆角面板
$edge = '╭' + ('─' * 54) + '╮'
Write-Host ''
Write-Host $edge -ForegroundColor DarkGreen
Write-Host '│ ' -ForegroundColor DarkGreen -NoNewline
Write-Host '✻' -ForegroundColor Magenta -NoNewline
Write-Host ' 服务已就绪 · Album is ready!' -ForegroundColor Green -NoNewline
$pad = [Math]::Max(52 - (Get-DisplayWidth ' 服务已就绪 · Album is ready!') - 1, 0)
Write-Host (' ' * $pad) -NoNewline
Write-Host ' │' -ForegroundColor DarkGreen
Write-Host '╰' + ('─' * 54) + '╯' -ForegroundColor DarkGreen
W-Ok   ('本机访问:   http://localhost:' + $port + '/home')
if ($HostName -eq '0.0.0.0' -and $lan) {
  W-Ok ('手机/局域网: http://' + $lan + ':' + $port + '/home')
}
W-Info ($resolvedMode + ' 模式  |  端口 ' + $port + '  |  磁盘 ' + $mbps + ' MB/s  |  启动用时 ' + $elapsed + 's')
if ($isSlow) { W-Info '提示: 当前为慢盘,首次生产构建可能花费数分钟,之后启动会很快' }
W-Info '按 Ctrl+C 停止服务器并退出'
if (-not $NoBrowser) { try { Start-Process ('http://localhost:' + $port + '/home') } catch {} }

# ---------------- 8. 实时转发日志且监控进程 ----------------
$reader = $null; $stream = $null
try {
  $stream = [System.IO.File]::Open($logOut, 'Open','Read','ReadWrite')
  $reader = New-Object System.IO.StreamReader($stream)
  $stream.Position = 0
  while (-not $server.HasExited) {
    $line = $reader.ReadLine()
    if ($null -ne $line) { Write-Host $line }
    else { Start-Sleep -Milliseconds 250 }
  }
  while (($line = $reader.ReadLine()) -ne $null) { Write-Host $line }
  W-Warn '服务器进程已退出'
} catch {
  W-Err ('监控异常: ' + $_.Exception.Message)
} finally {
  if ($null -ne $reader) { $reader.Dispose() }
  if ($null -ne $stream) { $stream.Dispose() }
  Stop-ProcessTree $server
  W-Info '已清理服务器进程树,再见'
  Start-Sleep -Seconds 1
}
} catch {
  # 顶层兜底:任何未被各 step 显式处理的异常都打印清晰原因,避免用户只看到空白窗口。
  # 不 Read-Host 阻塞(.cmd 末尾的 pause 已保证窗口不闪退),自动化/headless 调用也不会卡。
  W-Err ('启动失败: ' + ($_.Exception.Message -replace "`n",' '))
  W-Warn ('发生在: ' + $_.InvocationInfo.PositionMessage)
  Write-Host ''
  Start-Sleep -Seconds 3
  exit 1
}
