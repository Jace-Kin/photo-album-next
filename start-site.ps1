# start-site.ps1 — 溪溪成长影集一键启动器
# 双击 start-site.cmd 调用。跨磁盘/跨设备可移植:自动判磁盘速度选 dev/prod,
# 自动避让占用端口,自动装依赖/生成 Prisma Client/补 .env,启动后自动开浏览器。
param(
  [ValidateSet('auto','dev','prod')] [string]$Mode = 'auto',
  [int]$Port = 0,
  [string]$HostName = '0.0.0.0',     # 默认监听全部网卡,便于手机同局域网直接访问
  [switch]$Rebuild,                   # 生产模式强制重新构建
  [switch]$Restart,                   # 应用已在运行时:先停止旧实例再全新启动
  [switch]$NoBrowser,                 # 不自动开浏览器
  [switch]$NoWarmup,                  # 完全跳过图片缓存预热
  [switch]$WarmupSync,                # 同步等待预热完成(默认后台异步,不阻塞启动)
  [switch]$NoInstall,                 # 缺依赖也不自动 npm install
  [switch]$SlowProbe,                 # 强制重判磁盘类型(忽略 7 天缓存,换盘/改接线后用)
  [int]$ProbeStart = 3000             # 端口探测起点
)

$ErrorActionPreference = 'Stop'
# ---- 编码(中文乱码的根因防线)----
# 三处都要设,缺一即乱码:
#   1) [Console]::OutputEncoding —— Write-Host 写控制台时的编码
#   2) $OutputEncoding            —— 管道给外部命令(npm/node)时的编码
#   3) .cmd 里的 chcp 65001       —— 控制台代码页
# 显式传 $false 禁 BOM:Encoding.UTF8 默认带 BOM,写出去会在行首显示 ï»¿ 之类的鬼字符。
try {
  $script:Utf8 = [System.Text.UTF8Encoding]::new($false)
  [Console]::OutputEncoding = $script:Utf8
  [Console]::InputEncoding  = $script:Utf8
  $OutputEncoding           = $script:Utf8
} catch {}
try { $ErrorView = 'NormalView' } catch {}
# 静默 PowerShell 内置进度记录:Invoke-WebRequest 默认为每个请求渲染进度条,
# 308 次预热请求 = 308 次缓冲区重绘,既是老 conhost 滚动重影的主要来源,也拖慢请求速度。
$ProgressPreference = 'SilentlyContinue'

$root = $PSScriptRoot
if (-not $root) { $root = Split-Path -Parent $MyInvocation.MyCommand.Path }

function W-Info($m) { Write-Host $m -ForegroundColor Cyan }
function W-Ok($m)   { Write-Host $m -ForegroundColor Green }
function W-Warn($m) { Write-Host $m -ForegroundColor Yellow }
function W-Err($m)  { Write-Host $m -ForegroundColor Red }
# 统一的致命错误出口:打印原因 -> 等待(让 .cmd 的 pause 接住窗口) -> 退出码 1
function W-Die($m)  { W-Err $m; Start-Sleep -Seconds 3; exit 1 }

$script:stepSw = [Diagnostics.Stopwatch]::StartNew()

# ---------- 标题横幅(仿 Claude Code 圆角欢迎框) ----------
# 设计约束(均为实测踩坑结论):
#  1. 每行必须是【一次】Write-Host 输出完整字符串 —— 分段 -NoNewline 写中文会因
#     conhost 光标宽度误算导致上下行叠加;
#  2. 只用 GBK/Unicode 常见字形:* ╭ ╮ ╰ ╯ ─ │,不用 ✻ 等冷僻符号(字体缺字形会显示空心方块);
#  3. 行内不做多色拼接 —— 单行单色,层次靠行间配色区分。
function Get-DisplayWidth([string]$s) {
  # 控制台显示宽度:CJK/全角占 2 列,其余占 1 列。仅用于盒内对齐补空格。
  # 先剥离 ANSI 转义序列(ESC[...m):它们不占显示宽度,但字符串长度算进去会撑歪右边框。
  $plain = [regex]::Replace($s, "\x1b\[[0-9;]*[A-Za-z]", '')
  $w = 0
  foreach ($ch in $plain.ToCharArray()) {
    $c = [int]$ch
    if (($c -ge 0x2E80 -and $c -le 0x9FFF) -or ($c -ge 0xF900 -and $c -le 0xFAFF) -or ($c -ge 0xFF01 -and $c -le 0xFF60)) { $w += 2 } else { $w += 1 }
  }
  return $w
}
# 盒体绘制 —— 对齐 Claude Code 的欢迎框排版:
#   · 整体左缩进 1 空格(终端里"浮"着,不是顶格贴边)
#   · 盒内左内边距 3 空格,内容起点比边框内缩进 3 列
#   · 内容宽 60 列固定(不随 cwd 长度伸缩 —— cwd 可能很长,一伸缩框就撑爆终端)
#   · 上下各留 1 空行,标题/副标/提示/路径之间各留空行,靠留白分层而非线条
$script:BoxPadL   = 3    # 盒内左内边距
$script:BoxMin    = 44   # 盒内容区最小宽(内容都很短时也别太窄)
$script:BoxInner  = 84   # 盒内容区默认宽;Show-Banner 会按点阵标题实际所需重算
$script:BoxIndent = ' '  # 整个盒子的左缩进

# ---------- ANSI(VT) 支持 ----------
# 实测结论:双击 start-site.cmd 打开的真实 conhost 里,ENABLE_VIRTUAL_TERMINAL_PROCESSING
# 默认就是开的(mode=0x7),所以可以用 24 位真彩色 + 加粗 —— 这正是 Claude Code 能做出
# "品牌橙加粗大标题"的前提。PowerShell 的 -ForegroundColor 只有 16 色,做不到真彩色/加粗。
# 注意:【输出被重定向时 stdout 不是控制台,VT 不可用】(如自动化测试),此时优雅回退到
# -ForegroundColor 方案,保证任何环境下都不出乱码方块。
$script:ESC    = [char]27
$script:VT     = $false
$script:RESET  = $script:ESC + '[0m'
function Initialize-VT {
  try {
    if (-not ('Win32.ConsoleNative' -as [type])) {
      Add-Type -Namespace Win32 -Name ConsoleNative -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)]
public static extern IntPtr GetStdHandle(int nStdHandle);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool GetConsoleMode(IntPtr h, out uint mode);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool SetConsoleMode(IntPtr h, uint mode);
'@
    }
    $h = [Win32.ConsoleNative]::GetStdHandle(-11)   # STD_OUTPUT_HANDLE
    $mode = [uint32]0
    if (-not [Win32.ConsoleNative]::GetConsoleMode($h, [ref]$mode)) { return $false }
    $ENABLE_VT = 0x0004
    if (($mode -band $ENABLE_VT) -eq 0) {
      [void][Win32.ConsoleNative]::SetConsoleMode($h, ($mode -bor $ENABLE_VT))
      $m2 = [uint32]0
      [void][Win32.ConsoleNative]::GetConsoleMode($h, [ref]$m2)
      return (($m2 -band $ENABLE_VT) -ne 0)
    }
    return $true
  } catch { return $false }
}
# 调色板(Claude Code 观感):边框极暗几乎融进背景,标题品牌橙加粗,正文中性灰。
# title3d/shade1/shade2 是立体标题的三层:最上层最亮最粗,往下两层逐级变暗,
# 三层错位叠画产生"厚一圈"的视觉体积感。
$script:Palette = @{
  border = @(74,  74,  74)    # #4A4A4A  极暗,只作框的暗示
  title  = @(226, 138, 100)   # #E28A64  品牌橙(比 Claude 的 #D97757 再亮一档,作最上层)
  shade1 = @(168,  90,  66)   # #A85A42  中间层暗橙
  shade2 = @(110,  60,  44)   # #6E3C2C  最底层深橙棕
  body   = @(168, 168, 168)   # #A8A8A8  正文中性灰
  muted  = @(118, 118, 118)   # #767676  次要信息
  ok     = @(126, 186, 126)   # #7EBA7E  就绪绿
}
# 上色:加粗可选(bold=1)。返回整串的转义前缀,配 $script:RESET 使用。
function C([string]$key, [bool]$bold = $false) {
  if (-not $script:VT) { return '' }
  $c = $script:Palette[$key]
  return $script:ESC + '[' + $(if ($bold) { '1;' } else { '' }) + '38;2;' + $c[0] + ';' + $c[1] + ';' + $c[2] + 'm'
}
# 回退配色(无 VT 时用控制台属性)
$script:Fallback = @{
  border = 'DarkGray'; title = 'White'; shade1 = 'DarkYellow'; shade2 = 'DarkYellow'
  body = 'Gray'; muted = 'DarkGray'; ok = 'Green'
}

function W-BoxEdge([string]$l, [string]$r) {
  $bar = '─' * $script:BoxInner
  if ($script:VT) {
    $cb = C 'border'
    Write-Host ($cb + $script:BoxIndent + $l + $bar + $r + $script:RESET)
  } else {
    Write-Host ($script:BoxIndent + $l + $bar + $r) -ForegroundColor $script:Fallback.border
  }
}
# 盒内一行:左边框(暗) + 内边距 + 内容(按语义着色) + 右补白 + 右边框(暗)。
# 边框与内容分开着色,才能做出 Claude Code 那种"暗框亮字"的层次。
# 关键:整行【一次】Write-Host 输出(分段 -NoNewline 写中文会因 conhost 光标宽度误算叠字)。
function W-BoxLine([string]$text, [string]$key = 'body', [bool]$bold = $false) {
  $pad = [Math]::Max($script:BoxInner - $script:BoxPadL - (Get-DisplayWidth $text), 0)
  $lead = ' ' * $script:BoxPadL
  $tail = ' ' * $pad
  if ($script:VT) {
    $cb = C 'border'; $cf = C $key $bold
    Write-Host ($cb + $script:BoxIndent + '│' + $script:RESET + $lead + $cf + $text + $script:RESET + $tail + $cb + '│' + $script:RESET)
  } else {
    Write-Host ($script:BoxIndent + '│' + $lead + $text + $tail + '│') -ForegroundColor $script:Fallback[$key]
  }
}
# 空行(带边框,保持盒型完整)
function W-BoxBlank { W-BoxLine '' 'border' }

# 点阵大标题:汉字用 █(U+2588 全块)+ 空格拼成点阵,一行一个像素行。
# 字形来自真实字体(simhei.ttf)轮廓采样,存在 scripts/dotfont.ps1 的三档分辨率里,
# 启动时按终端实际宽度自动选档:宽窗口用高清档,窄窗口降到紧凑档,保证不折行。
# 为什么只用全块不用 ▀/▄ 半块:半块(U+2580/U+2584)在部分控制台缺字形会显示成 ?,
# 全块 U+2588 是最通用的块字符,任何等宽字体都有。
function Get-DotTier {
  # 终端宽度探测:优先用窗口缓冲宽度,拿不到就按 100 列保守估计
  $termW = 100
  try {
    $bw = $Host.UI.RawUI.BufferSize.Width
    if ($bw -gt 20) { $termW = $bw }
  } catch {}
  # 档位所需宽度 = 字数 * Cols + 字间隔 + 左右内边距
  if ($termW -ge 108) { return 'lg' }
  if ($termW -ge 90)  { return 'md' }
  return 'sm'
}

# 点阵标题所需的盒内容宽度(在【画框之前】算好,让整框一次成型)。
# 之前是在 W-BoxDotTitle 内部才调整 BoxInner,可上边框已经画完了 —— 导致边框与
# 点阵内容宽度不一致,表现为"标题框不完整/右边框错位"。
function Get-DotTitleWidth([string]$text) {
  if ($null -eq $script:DotFontTiers) { return 0 }
  $tier = $script:DotFontTiers[(Get-DotTier)]
  if ($null -eq $tier) { return 0 }
  $chars = @($text.ToCharArray())
  $gap = 1
  return ($chars.Count * [int]$tier.Cols) + (($chars.Count - 1) * $gap) + ($script:BoxPadL * 2)
}

function W-BoxDotTitle([string]$text) {
  if ($null -eq $script:DotFontTiers) {
    W-BoxLine $text 'title' $true
    return
  }
  $tier = $script:DotFontTiers[(Get-DotTier)]
  if ($null -eq $tier) { W-BoxLine $text 'title' $true; return }

  $cols = [int]$tier.Cols
  $rows = [int]$tier.Rows
  $gap  = 1
  $chars = @($text.ToCharArray())
  $width = ($chars.Count * $cols) + (($chars.Count - 1) * $gap)

  # 兜底:若绘制期间仍发现宽度不足(理论上不会,Get-DotTitleWidth 已提前处理),
  # 立即同步调整 BoxInner,避免右边框与内容错位。
  $needInner = $width + ($script:BoxPadL * 2)
  if ($needInner -ne $script:BoxInner) { $script:BoxInner = $needInner }

  for ($y = 0; $y -lt $rows; $y++) {
    $sb = New-Object System.Text.StringBuilder
    for ($i = 0; $i -lt $chars.Count; $i++) {
      if ($i -gt 0) { [void]$sb.Append((' ' * $gap)) }
      # 关键:Hashtable 键是 string,ToCharArray() 给 char —— Char/String 的 GetHashCode
      # 不同,不强制转换会 6/6 全部失配(之前点阵标题一直回退就是这个原因)。
      $g = $tier[[string]$chars[$i]]
      if ($null -eq $g) { $g = $tier[[string]'成'] }              # 缺字兜底
      $row = [string]$g[$y]
      if ($null -eq $row) { $row = '' }
      if ($row.Length -gt $cols) { $row = $row.Substring(0, $cols) }
      [void]$sb.Append($row.PadRight($cols, ' '))
    }
    $body = $sb.ToString()
    $inner = $script:BoxInner - $script:BoxPadL
    $pad = [Math]::Max($inner - $width, 0)
    $line = (' ' * $script:BoxPadL) + $body + (' ' * $pad)
    if ($script:VT) {
      $cb = C 'border'; $cf = C 'title'
      Write-Host ($cb + $script:BoxIndent + '│' + $script:RESET + $cf + $line + $script:RESET + $cb + '│' + $script:RESET)
    } else {
      Write-Host ($script:BoxIndent + '│' + $line + '│') -ForegroundColor $script:Fallback.title
    }
  }
}

function Show-Banner {
  # 排版:点阵大标题(真实大字号)占主视觉,副标/功能/快捷键/路径在其下分层。
  $title = '溪溪成长影集'
  $tag   = '＊ Photo Album Launcher'
  $feat  = '一键启动 · 自动选模式 · 自动避让端口 · 局域网可访问'
  $hint  = 'R 重启    S 停止退出    Q 仅关窗(服务器续跑)'
  $cwd   = 'cwd: ' + $root

  # 关键:先按点阵标题所需宽度定死盒宽,再画框 —— 否则边框先按默认值画完,
  # 之后内容把框撑宽,右边框对不上,表现为"标题框不完整"。
  $dotNeed = Get-DotTitleWidth $title
  $otherNeed = 0
  foreach ($l in @($tag, $feat, $hint, $cwd)) {
    $w = (Get-DisplayWidth $l) + ($script:BoxPadL * 2)
    if ($w -gt $otherNeed) { $otherNeed = $w }
  }
  $finalInner = [Math]::Max($dotNeed, $otherNeed)
  if ($finalInner -lt $script:BoxMin) { $finalInner = $script:BoxMin }
  $script:BoxInner = $finalInner

  Write-Host ''
  W-BoxEdge '╭' '╮'
  W-BoxBlank
  W-BoxDotTitle $title
  W-BoxLine $tag   'muted'
  W-BoxBlank
  W-BoxLine $feat  'body'
  W-BoxLine $hint  'body'
  W-BoxBlank
  W-BoxLine $cwd   'muted'
  W-BoxBlank
  W-BoxEdge '╰' '╯'
  Write-Host ''
}

# 步骤行:标题带 * 标记,右侧挂灰色序号。整行一次输出(不用 -NoNewline,见上方规则 1)。
function W-Step([int]$n, [int]$total, [string]$name) {
  Write-Host ''
  Write-Host ('* ' + $name + '  (' + $n + '/' + $total + ')') -ForegroundColor Magenta
}
# 步骤下的结果行:统一 2 空格缩进 + 结果色,视觉上从属于上面的步骤
function W-Sub($m, $fg) { Write-Host ('  ' + $m) -ForegroundColor $fg }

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
  # 用进程命令行验身。注意:npm 的 .bin shim 会把入口写成
  #   "...\node_modules\.bin\..\next\dist\bin\next"
  # 中间夹着 ".bin\..",所以不能匹配 "<root>\node_modules\next" 字面量;
  # 改为:命令行含项目根路径 且 含 next 服务入口(next/dist/bin/next 或 next-server)。
  $conns = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -ge 3000 -and $_.LocalPort -le 3020 }
  foreach ($c in $conns) {
    $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess) -ErrorAction SilentlyContinue
    if (-not $proc) { continue }
    $cl = [string]$proc.CommandLine
    if (-not $cl) { continue }
    # 用 .Contains 而非 -like:项目路径若含 [ ] 等字符,会被 -like 当成通配符而误匹配
    if ($cl.Contains($root) -and ($cl -match '[\\/]next[\\/]dist[\\/]bin[\\/]next|next-server')) {
      return $c.LocalPort
    }
  }
  return 0
}

# 写临时文件测吞吐,据此判本地 SSD 还是慢盘(网络盘/USB 等)
# 持久化写吞吐基准(fsync 测真实落盘速度,仅用 Last-Resort 兜底)
# 体积 4MB×2 轮:足以区分 15MB/s 判定线(4MB@5MB/s=0.8s,@50MB/s=0.08s 差异明显),
# 且 IO 量只有原 16MB×3 的 1/6 —— 慢盘上这一步原本可能白等几十秒。
function Test-PersistThroughput {
  param([Parameter(Mandatory=$true)][string]$Path, [int]$MB = 4, [int]$Rounds = 2)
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

# 慢盘判定:【7 天结果缓存 → 盘符快筛 → 总线属性 → WMI 兜底 → 吞吐兜底】。
#
# 为什么加缓存:一块物理盘的"是不是慢盘"在几天内不会变,而判定链上最慢的是
# Get-Partition / Get-PhysicalDisk 这类 WMI 查询(实测 Get-Partition 单次 1.6s,
# 整条判定链 2~3s)。缓存命中后这一步接近 0ms。
# 缓存键 = 盘符;缓存文件放 .dev-logs(已被 gitignore)。
# 用 -SlowProbe 强制跳过缓存重判(换盘/改接线后可用)。
function Test-IsSlowPath {
  param([Parameter(Mandatory=$true)][string]$Path, [switch]$SlowProbe)
  $letter = ($Path -replace '^([A-Za-z]):.*','$1').ToUpper()

  # ---- 缓存:7 天有效 ----
  if (-not $SlowProbe) {
    try {
      $cacheFile = Join-Path $root ('.dev-logs\disk-' + $letter + '.json')
      if (Test-Path $cacheFile) {
        $c = Get-Content $cacheFile -Raw -Encoding UTF8 -ErrorAction SilentlyContinue | ConvertFrom-Json
        if (((Get-Date) - [datetime]$c.at).TotalDays -lt 7) {
          return @{ IsSlow = [bool]$c.IsSlow; Reason = ([string]$c.Reason + ' (缓存)'); Source = [string]$c.Source; MBps = $c.MBps }
        }
      }
    } catch {}
  }

  $r = Invoke-SlowPathProbe -Letter $letter -ProbePath $Path
  # 回写缓存(仅在总线/WMI 判定时缓存;纯吞吐兜底不缓存,避免把临时抖动固化)
  if ($null -ne $r -and $r.Source -ne 'Throughput') {
    try {
      $cacheFile = Join-Path $root ('.dev-logs\disk-' + $letter + '.json')
      New-Item -ItemType Directory -Path (Split-Path $cacheFile) -Force | Out-Null
      @{ at = (Get-Date).ToString('o'); IsSlow = $r.IsSlow; Reason = $r.Reason; Source = $r.Source; MBps = $r.MBps } |
        ConvertTo-Json -Compress | Set-Content $cacheFile -Encoding UTF8
    } catch {}
  }
  return $r
}

# 实际的慢盘探测(原 Test-IsSlowPath 主体)
function Invoke-SlowPathProbe {
  param([Parameter(Mandatory=$true)][string]$letter, [Parameter(Mandatory=$true)][string]$ProbePath)

  # ---- A0) 盘符属性快筛(毫秒级,命中即返回) ----
  try {
    $drv = Get-PSDrive -Name $letter -ErrorAction Stop
    if ($drv.DisplayRoot -like '\\*' -or $drv.DisplayRoot -like '*网络*') {
      return @{ IsSlow = $true; Reason = '网络驱动器'; Source = 'DriveType'; MBps = $null }
    }
  } catch {}
  try {
    $di = New-Object System.IO.DriveInfo($letter + ':\')
    if ($di.DriveType -eq [System.IO.DriveType]::Network) {
      return @{ IsSlow = $true; Reason = '网络驱动器'; Source = 'DriveType'; MBps = $null }
    }
    if ($di.DriveType -eq [System.IO.DriveType]::Removable) {
      return @{ IsSlow = $true; Reason = '可移动驱动器'; Source = 'DriveType'; MBps = $null }
    }
  } catch {}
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
  $bench = Test-PersistThroughput -Path $ProbePath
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

# 停止监听指定端口的进程树并等待端口释放(-Restart 用)
function Stop-InstanceByPort([int]$p) {
  $conns = Get-NetTCPConnection -State Listen -LocalPort $p -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    try { & taskkill /T /F /PID $c.OwningProcess 2>$null | Out-Null } catch {}
  }
  for ($i = 0; $i -lt 30; $i++) { if (Test-PortFree $p) { return $true }; Start-Sleep -Milliseconds 500 }
  return $false
}

# 启动 Next 服务器进程,返回 @{Proc;LogOut;LogErr}。
# 独立成函数:首次启动、-Restart、热键 R 重启共用同一路径,行为一致。
# 关键 1:服务器用【独立隐藏控制台】启动,不共享启动器控制台。这样启动器窗口关闭(退出)
#         后服务器仍可在后台继续服务;停止/重启由启动器通过 PID 显式 taskkill,行为可控。
# 关键 2:【绕过 npm 直接调 node】。实测慢盘上 `npm run start` 要 25s 才监听端口,
#         而 `node node_modules/next/dist/bin/next start` 只要 1s —— 差的 24s 全是
#         npm 包装层(读 package.json、解析 scripts、找 .bin shim)的开销,不是 Next 本身。
#         npm 只在"需要构建"时用(见上方构建步骤),启动一律走 node 直调。
function Start-ServerProcess {
  $logDir = Join-Path $root '.dev-logs'
  New-Item -ItemType Directory -Path $logDir -Force | Out-Null
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $logOut = Join-Path $logDir ('server-' + $stamp + '.log')
  $logErr = Join-Path $logDir ('server-' + $stamp + '.err')

  $nextBin = Join-Path $root 'node_modules\next\dist\bin\next'
  $subCmd = if ($resolvedMode -eq 'dev') { 'dev' } else { 'start' }
  $nodeArgs = @($subCmd, '-p', "$port", '-H', $HostName)
  # dev 模式额外带 --turbopack,与 package.json 的 "dev": "next dev --turbopack" 保持一致
  if ($resolvedMode -eq 'dev') { $nodeArgs += '--turbopack' }

  W-Sub ('next ' + $subCmd + ' -p ' + $port) 'DarkGray'
  # 用 node 直调,不过 npm。node.exe 路径取自 Get-Command,避免依赖 PATH 顺序。
  $nodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $nodeExe) { $nodeExe = 'node' }
  # 脚本路径必须【显式加引号】:Start-Process 的 ArgumentList 数组只做空格拼接,
  # 项目路径含空格("08_AI Agent")时会被截断成 "H:\08_AI",node 报 MODULE_NOT_FOUND。
  $quotedNext = '"' + $nextBin + '"'
  $allArgs = @($quotedNext) + $nodeArgs
  $proc = Start-Process -FilePath $nodeExe -ArgumentList $allArgs `
    -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $logOut -RedirectStandardError $logErr
  W-Sub ('PID ' + $proc.Id + ' · 日志 ' + (Split-Path $logOut -Leaf)) 'DarkGray'
  return @{ Proc = $proc; LogOut = $logOut; LogErr = $logErr }
}

# 就绪探测:以【TCP 端口可连】为主信号,HTTP 轻量请求为确认。
#
# 为什么不用"页面渲染成功"当健康检查:慢盘上 Next.js 打印 Ready 后,真正的耗时在
# 首次页面渲染(加载 chunk、跑 middleware、初始化 SQLite、现场优化大图),单次可达
# 30~100s。拿页面响应当健康检查,等于把渲染耗时算进"启动等待",用户看到的就是"卡住"。
#
# 为什么不用日志当主信号:服务器 stdout 被重定向到文件时存在缓冲,Next.js 的
# "✓ Ready in" 未必在监听生效的同一时刻落盘,读日志会滞后或漏读。
#
# 现在的信号链(TcpClient 连端口 → 毫秒级,无 HTTP 开销):
#   1) 轮询 TCP 端口,连上即说明 Next 已 listen → 进入 HTTP 确认;
#   2) 发一次 GET /(仅重定向,不渲染页面)确认 HTTP 栈通畅 → 判定就绪;
#   3) 端口一直不通 → 看日志确认进程是否已死,并给出最后 30 行日志。
# 页面渲染耗时交给随后的图片预热承担,不阻塞"就绪"。
# HTTP 就绪探测:裸 socket 发最小 GET,只读状态行,超时完全可控。
#
# 不用 Invoke-WebRequest 的原因(实测踩坑):
#   1. PS 5.1 抛的异常类型在 System.Net.WebException / HttpRequestException 之间摇摆,
#      靠 catch [WebException] 提取 3xx 状态码会漏判 -> 明明已经通了却一直重试到超时;
#   2. -TimeoutSec 只覆盖到"收到响应头",后续 body 读取仍可能长时间挂住(慢盘首屏尤其明显);
#   3. 它隐式走重定向/代理栈,慢盘上首字节可能等几十秒。
#
# 安全边界:本函数【只】用于确认"本启动器刚拉起的那个子进程"是否就绪。
# 主机是硬编码的环回地址白名单(不接受任何外部输入、不做 DNS 解析、不发外部请求),
# 协议固定 http,端口限制在 1..65535,避免把任意主机/协议拼进请求。
function Test-HttpAlive([int]$Port, [int]$TimeoutMs = 3000) {
  if ($Port -lt 1 -or $Port -gt 65535) { return $false }
  $loopbackHost = '127.0.0.1'   # 硬编码环回,不走 DNS、不接受外部输入

  $sock = $null
  try {
    $sock = New-Object System.Net.Sockets.TcpClient
    $iar = $sock.BeginConnect($loopbackHost, $Port, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne($TimeoutMs, $false)) { return $false }
    $sock.EndConnect($iar)

    $stream = $sock.GetStream()
    $stream.ReadTimeout = $TimeoutMs
    $stream.WriteTimeout = $TimeoutMs

    # Connection: close —— 服务端读完即断,我们的目的只是拿到状态行
    $req = "GET / HTTP/1.1`r`nHost: ${loopbackHost}:$Port`r`nConnection: close`r`n`r`n"
    $bytes = [System.Text.Encoding]::ASCII.GetBytes($req)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Flush()

    $buf = New-Object byte[] 64
    $sb = New-Object System.Text.StringBuilder
    while ($sb.Length -lt 24) {
      $n = $stream.Read($buf, 0, $buf.Length)
      if ($n -le 0) { break }
      [void]$sb.Append([System.Text.Encoding]::ASCII.GetString($buf, 0, $n))
      if ($sb.ToString() -match "`r`n") { break }
    }
    $head = $sb.ToString()
    if ($head -match 'HTTP/1\.[01]\s+(\d{3})') {
      $code = [int]$Matches[1]
      return ($code -ge 200 -and $code -lt 400)   # 2xx/3xx 都算通(3xx 就是 / -> /home 重定向)
    }
    return $false
  } catch {
    return $false
  } finally {
    if ($sock) { try { $sock.Close() } catch {} }
  }
}

function Test-ServerReady {
  param([object]$Proc, [int]$Port, [int]$TimeoutSec, [string]$LogOut)
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  $portOpen = $false

  while ((Get-Date) -lt $deadline) {
    if ($Proc.HasExited) { W-Err '服务器进程意外退出'; return $false }

    # 信号 1:TCP 端口可连(Next listen 后立即可连,毫秒级)
    if (-not $portOpen) {
      try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect('127.0.0.1', $Port, $null, $null)
        if ($iar.AsyncWaitHandle.WaitOne(400, $false) -and $tcp.Connected) { $portOpen = $true }
        $tcp.Close()
      } catch {}
    }

    # 信号 2:HTTP 确认(根路径重定向,不触发页面渲染)
    if ($portOpen) {
      if (Test-HttpAlive -Port $Port -TimeoutMs 3000) { return $true }
      Start-Sleep -Milliseconds 300
    } else {
      if (([int]$sw.Elapsed.TotalSeconds % 5 -eq 0) -and $sw.Elapsed.TotalSeconds -ge 5) {
        W-Sub ('等待 Next.js 监听端口 ' + [int]$sw.Elapsed.TotalSeconds + 's') 'DarkGray'
      }
      Start-Sleep -Milliseconds 400
    }
  }

  # ---- 超时兜底:日志旁证 + 最后一次完整页面确认 ----
  $nextReady = $false
  $logTail = Get-Content $LogOut -Tail 50 -Encoding UTF8 -ErrorAction SilentlyContinue
  if ($logTail) {
    foreach ($l in $logTail) { if ($l -match 'Ready in|Local:\s+http://localhost') { $nextReady = $true; break } }
  }
  if ($nextReady) {
    W-Warn 'HTTP 探测超时但日志显示 Next.js 已 Ready,延长确认探测(30s)...'
    try {
      $r = Invoke-WebRequest ('http://127.0.0.1:' + $Port + '/home') -UseBasicParsing -TimeoutSec 30
      if ($r) { W-Ok '确认探测成功,服务可用'; return $true }
    } catch { W-Err ('确认探测仍失败: ' + ($_.Exception.Message -replace "`n",' ')) }
  }
  return $false
}

try {
# ---------------- 0. 前置 ----------------
try { $Host.UI.RawUI.WindowTitle = '溪溪成长影集 · 启动中' } catch { <# headless 计划任务下 RawUI 可能为空,忽略 #> }
# 开启 ANSI 真彩色(品牌橙/加粗标题需要);输出被重定向时自动跳过并回退 16 色方案
$script:VT = Initialize-VT
# 点阵字库(三档分辨率,渲染真正的大字号标题);缺文件时回退普通标题行
$dotFontFile = Join-Path $root 'scripts\dotfont.ps1'
$script:DotFontTiers = $null
if (Test-Path $dotFontFile) { try { . $dotFontFile } catch { $script:DotFontTiers = $null } }
Show-Banner

if (-not (Test-Path (Join-Path $root 'package.json'))) {
  W-Die '未找到 package.json,请把 start-site.cmd/.ps1 放在项目根目录(photo-album-next)。'
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  W-Die '未检测到 Node.js,请先安装 Node 18+ : https://nodejs.org'
}
W-Sub ('Node.js ' + (node -v 2>$null)) 'DarkGray'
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
} catch {
  # 取不到盘符信息(罕见环境)不阻塞启动
}

# ---------------- 1. 依赖 ----------------
W-Step 1 7 '依赖检查'
if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  if ($NoInstall) { W-Die '缺少 node_modules 且 -NoInstall 已指定,无法启动' }
  W-Sub '缺少 node_modules,执行 npm install (首次较慢)...' 'DarkGray'
  & cmd /c 'npm install'
  if ($LASTEXITCODE -ne 0) { W-Die '依赖安装失败' }
  W-Sub '依赖安装完成' 'Green'
}
# 依赖完整性自检:慢盘上安装若被中断,会出现 package.json 零填充损坏,
# 运行时表现为各种莫名其妙的 500/SyntaxError。
#
# 性能设计(慢盘实测:全量扫 1398 个包需 290~564s):
#  - 脚本内置 24h 指纹缓存(装依赖会改指纹自动失效)→ 日常启动 0 秒过;
#  - 缓存冷时【后台 detached 跑完整扫描】,本步骤只等 20 秒:
#      · 20 秒内跑完(缓存命中/磁盘快)→ 照常判定并修复;
#      · 没跑完 → 不再等待,让它在后台跑完并写缓存,启动立即继续。
#    早期版本用"等 90s 再杀掉",结果慢盘上永远跑不完 → 缓存永远写不出来,
#    每次启动都白等 90 秒,已废弃该做法。
$integrityScript = Join-Path $root 'scripts\check-node-modules.js'
if ((Test-Path $integrityScript) -and (Test-Path (Join-Path $root 'node_modules'))) {
  $tmpOut = Join-Path $env:TEMP ('integrity-' + [Guid]::NewGuid().ToString('N') + '.txt')
  try {
    # 路径必须显式加引号:Start-Process 的 ArgumentList 数组只做空格拼接、不自动加引号,
    # 项目路径含空格("08_AI Agent")时会被截断,node 报 MODULE_NOT_FOUND —— 自检形同虚设。
    $iproc = Start-Process -FilePath 'node' -ArgumentList @(('"' + $integrityScript + '"')) -WorkingDirectory $root `
      -NoNewWindow -PassThru -RedirectStandardOutput $tmpOut -RedirectStandardError "$tmpOut.err"
    if ($iproc.WaitForExit(20000)) {
      $iproc.WaitForExit()   # 无参调用:确保重定向流刷完,否则 ExitCode 可能不可靠
      # 判定依据用脚本输出文本而非 ExitCode —— Start-Process -PassThru 在重定向场景下
      # ExitCode 偶发为 $null,曾导致"误判损坏 → 触发 1.5 小时重装"。
      # 必须显式 -Encoding UTF8:node 写 stdout 用 UTF-8 无 BOM,而 PowerShell 5.1 的
      # Get-Content 默认按系统 ANSI(GBK)解码,会把中文读成"渚濊禫瀹屾暣..."这类乱码。
      $report = (Get-Content $tmpOut -Raw -Encoding UTF8 -ErrorAction SilentlyContinue)
      $firstLine = ($report -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 1)
      if ($firstLine) { W-Sub $firstLine.Trim() 'DarkGray' }
      if ($report -match 'FOUND\s+\d+\s+corrupted') {
        W-Warn '检测到 node_modules 存在损坏的包,自动修复中(删除损坏包 + 重新安装)...'
        $null = & cmd /c ('node "' + $integrityScript + '" --fix 2>&1')
        # 必须用 npm:package.json 的 preinstall 钩子(npx only-allow npm)会拦截 pnpm/yarn
        & cmd /c 'npm install'
        $null = & cmd /c ('node "' + $integrityScript + '" --force 2>&1')
        W-Ok '依赖完整性修复完成'
      }
    } else {
      # 不杀它:让它在后台跑完并写缓存(下次启动即命中),启动流程立即继续
      W-Sub '首次体检较慢(慢盘需数分钟),后台进行中,完成后下次启动秒过' 'DarkGray'
    }
  } finally {
    # 只在进程已结束时清理;若体检被放到后台继续跑,保留输出文件给它写完
    if ($null -ne $iproc -and $iproc.HasExited) {
      Remove-Item $tmpOut, "$tmpOut.err" -Force -ErrorAction SilentlyContinue
    }
  }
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
  if ($Restart) {
    W-Sub ('检测到本应用已在运行(端口 ' + $existing + '),-Restart:先停止旧实例...') 'Yellow'
    if (Stop-InstanceByPort $existing) { W-Sub '旧实例已停止,开始全新启动' 'Green' }
    else { W-Die ('未能停止端口 ' + $existing + ' 上的旧实例,请手动关闭后重试') }
  } else {
    Write-Host ''
    W-Sub ('本应用已在运行(端口 ' + $existing + ')') 'Green'
    W-Sub '直接打开浏览器,如需强制重启: start-site.cmd -Restart' 'DarkGray'
    if (-not $NoBrowser) { try { Start-Process ('http://localhost:' + $existing + '/home') } catch {} }
    Start-Sleep -Seconds 1
    exit 0
  }
}

# ---------------- 2. 磁盘类型判定（总线优先,吞吐兜底） ----------------
W-Step 2 7 '磁盘类型判定'
$diskProbe = Test-IsSlowPath -Path $root -SlowProbe:$SlowProbe
$isSlow = $diskProbe.IsSlow
$mbps = if ($null -ne $diskProbe.MBps) { [Math]::Round($diskProbe.MBps, 1) } else { 0 }
$diskLabel = if ($isSlow) { '慢盘(USB/网络盘) → 生产模式' } else { '本地快速盘(SSD/NVMe) → 开发模式' }
W-Sub ($diskLabel + '  ' + $diskProbe.Source + ': ' + $diskProbe.Reason) ($(if ($isSlow) { 'Yellow' } else { 'Green' }))

# ---------------- 3. 模式 ----------------
$resolvedMode = $Mode
$autoNote = ''
if ($Mode -eq 'auto') {
  $autoNote = '自动'
  if ($isSlow) { $resolvedMode = 'prod' } else { $resolvedMode = 'dev' }
}
W-Sub ('模式 ' + $resolvedMode + ' (' + $autoNote + ')') 'DarkGray'

# ---------------- 4. 端口 ----------------
W-Step 3 7 '端口探测'
if ($Port -gt 0) {
  $port = $Port
  if (-not (Test-PortFree $port)) {
    W-Sub ('端口 ' + $port + ' 被占用,自动向上寻找') 'Yellow'
    $port = Find-FreePort $Port 21
  }
} else {
  $port = Find-FreePort $ProbeStart 21
}
W-Sub ('端口 ' + $port) 'DarkGray'
$env:NEXT_PUBLIC_APP_URL = ('http://localhost:' + $port)

# ---------------- 5. 生产构建 ----------------
W-Step 4 7 '构建检查'
$buildId = Join-Path $root '.next/BUILD_ID'
$needBuild = $false
if ($resolvedMode -eq 'prod') {
  if (-not (Test-Path $buildId)) { $needBuild = $true } elseif ($Rebuild) { $needBuild = $true }
  if ($needBuild) {
    $memGB = [Math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
    W-Sub ('生产构建中(内存 ' + $memGB + ' GB,慢盘需数分钟)...') 'DarkGray'
    if ($memGB -lt 4) {
      W-Sub '内存 <4GB,使用低内存构建' 'Yellow'
      & cmd /c 'npm run build:low-memory'
    } else {
      & cmd /c 'npm run build'
    }
    if ($LASTEXITCODE -ne 0) { W-Die '生产构建失败。可先加 -Mode dev 跑开发模式排查' }
    W-Sub '生产构建完成' 'Green'
  } else {
    W-Sub '复用已有构建(改代码后加 -Rebuild 重建)' 'DarkGray'
  }
} else {
  W-Sub '开发模式,免构建' 'DarkGray'
}

# ---------------- 5.5 数据库 WAL 合并 ----------------
# SQLite WAL 模式下写入先进 dev.db-wal,主 db mtime 不更新。启动新服务器前先把 WAL
# 合并回主 db 并 truncate,保证任何打开方式起步都看到完整最新数据。
# 时序不变(仍在启动服务器之前完成),但把 node 进程提前发起,让 7 秒的 checkpoint
# 与前面的预检(完整性自检/磁盘判定/端口探测)并行,不额外占用启动时间。
$ckptProc = $null
$ckptScript = Join-Path $root 'scripts\db-checkpoint.cjs'
if (Test-Path $ckptScript) {
  $ckptOut = Join-Path $env:TEMP ('ckpt-' + [Guid]::NewGuid().ToString('N') + '.txt')
  $ckptProc = Start-Process -FilePath 'node' -ArgumentList @(('"' + $ckptScript + '"')) `
    -WorkingDirectory $root -NoNewWindow -PassThru `
    -RedirectStandardOutput $ckptOut -RedirectStandardError "$ckptOut.err"
}

# 等待 checkpoint 完成(必须在服务器启动前,保证读到合并后的最新数据)。
# 因为它与前面的预检并行,到这里通常已经跑完,等待时间接近 0。
if ($null -ne $ckptProc) {
  try {
    $null = $ckptProc.WaitForExit(30000)
    if ($ckptProc.HasExited) {
      $ckOut = Get-Content $ckptOut -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
      $msg = (($ckOut -split "`r?`n" | Where-Object { $_.Trim() }) -join ' ')
      if ($msg) { W-Sub ('数据库 ' + $msg.Trim()) 'DarkGray' }
    } else {
      try { $ckptProc.Kill() } catch {}
      W-Sub '数据库 checkpoint 超时已跳过' 'Yellow'
    }
  } catch {
    W-Sub ('checkpoint 跳过: ' + $_.Exception.Message) 'Yellow'
  }
  Remove-Item $ckptOut, "$ckptOut.err" -Force -ErrorAction SilentlyContinue
}

# ---------------- 6. 启动服务器 ----------------
W-Step 5 7 '启动服务器'
$svc = Start-ServerProcess
$server = $svc.Proc; $logOut = $svc.LogOut; $logErr = $svc.LogErr

# ---------------- 7. 等待就绪 ----------------
W-Step 6 7 '等待服务就绪'
$readyTimeout = if ($resolvedMode -eq 'prod' -and -not $needBuild) { 120 } else { 180 }
if (-not (Test-ServerReady -Proc $server -Port $port -TimeoutSec $readyTimeout -LogOut $logOut)) {
  W-Err ('服务未在 ' + $readyTimeout + 's 内就绪,最近日志:')
  Get-Content $logErr -Tail 30 -Encoding UTF8 -ErrorAction SilentlyContinue
  Get-Content $logOut -Tail 30 -Encoding UTF8 -ErrorAction SilentlyContinue
  Stop-ProcessTree $server
  Start-Sleep -Seconds 3; exit 1
}
$elapsed = [int]$script:stepSw.Elapsed.TotalSeconds
$lan = Get-LanIp
# 就绪汇总:与启动框同一套配色(边框 DarkGray),仅标题用绿区分"完成"语义
$localUrl = 'http://localhost:' + $port + '/home'
$lanUrl = if ($HostName -eq '0.0.0.0' -and $lan) { 'http://' + $lan + ':' + $port + '/home' } else { '' }
$modeLine = $resolvedMode + ' 模式 · 端口 ' + $port + ' · 启动 ' + $elapsed + 's'
# 就绪面板是普通文字(非点阵),但 BoxInner 可能还留着启动框的点阵宽度,
# 这里按自己的内容重算,否则右边框会与内容错位。
{
  $need = 0
  foreach ($l in @('＊ Album is ready', ('本机  ' + $localUrl), ('局域网 ' + $lanUrl), $modeLine)) {
    if (-not $l) { continue }
    $w = (Get-DisplayWidth $l) + ($script:BoxPadL * 2)
    if ($w -gt $need) { $need = $w }
  }
  if ($need -lt $script:BoxMin) { $need = $script:BoxMin }
  $script:BoxInner = $need
}
Write-Host ''
W-BoxEdge '╭' '╮'
W-BoxBlank
W-BoxLine '＊ Album is ready' 'ok' $true
W-BoxBlank
W-BoxLine ('本机  ' + $localUrl) 'body'
if ($lanUrl) { W-BoxLine ('局域网 ' + $lanUrl) 'body' }
W-BoxBlank
W-BoxLine $modeLine 'body'
W-BoxEdge '╰' '╯'
Write-Host ''
if ($isSlow) { W-Sub '慢盘提示: 首次生产构建需数分钟,之后启动很快' 'DarkGray' }
W-Sub 'R 重启 · S 停止并退出 · Q 仅关窗(服务器续跑) · Ctrl+C 停止并退出' 'Gray'
# 预热策略(不影响影集功能,只是加速首屏):
#   默认【后台异步】—— 服务就绪即开浏览器,预热在独立进程里跑,不占启动时间。
#     影集本身有 PhotoTileGrid 的自动重试兜底,预热失败或没跑完都不影响浏览。
#   -WarmupSync —— 同步等待(想要"打开就全图"时用,慢盘上会多等十几秒)。
#   -NoWarmup   —— 完全不预热。
# 预热逻辑独立在 scripts/warm-images.ps1,可单独手动执行。
$warmScript = Join-Path $root 'scripts\warm-images.ps1'
if ($NoWarmup) {
  W-Sub '已按 -NoWarmup 跳过图片预热' 'DarkGray'
} elseif (Test-Path $warmScript) {
  W-Step 7 7 '图片缓存预热'
  if ($WarmupSync) {
    & cmd /c ('powershell -NoProfile -ExecutionPolicy Bypass -File "' + $warmScript + '" -Port ' + $port + ' 2>&1')
  } else {
    $null = Start-Process -FilePath 'powershell' -WindowStyle Hidden `
      -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $warmScript + '"'), '-Port', $port, '-Quiet')
    W-Sub '后台预热中,不影响浏览(影集图片照常加载)' 'DarkGray'
  }
} else {
  W-Sub '未找到预热脚本,跳过' 'DarkGray'
}
if (-not $NoBrowser) { try { Start-Process ('http://localhost:' + $port + '/home') } catch {} }

# ---------------- 8. 监控日志 + 热键(R / S / Q) ----------------
# 服务器已用【独立隐藏控制台】运行,与启动器窗口完全解耦。
# - R: 重启服务器(杀旧 → 等端口释放 → 新进程 → 就绪探测)
# - S: 停止服务器并退出(杀进程 + 退出码 0)
# - Q: 仅关闭启动器窗口(服务器在后台继续跑,不依赖此窗口)
# - Ctrl+C: 同 S,停止并退出
# 输入被重定向时自动禁用热键(管道/自动化/headless),只保留 Ctrl+C。
$current = @{ Proc = $server; LogOut = $logOut; LogErr = $logErr }
$exitCode = 0
$script:autoRestarts = 0   # 服务器意外退出后的自动重启计数(上限 5 次)
$script:serverStopped = $false  # 服务器是否已被本启动器主动停止(Q 路径必须为 false,否则退出清理会补刀)
$keepRunning = $true   # Ctrl-C 被系统触发时抛异常,由 finally 接管
$canHotkey = $true
try { [void][Console]::KeyAvailable } catch { $canHotkey = $false }

trap {
  # Ctrl+C 被按下的路径:终止信号 → 走到这里(非致命,正常退出)
  W-Info '收到中断信号,停止服务器并退出'
  Stop-ProcessTree $current.Proc
  $script:serverStopped = $true
  $keepRunning = $false
  break   # 跳出 trap,不重新抛出(否则外层 catch 会打印错误信息)
}

while ($keepRunning) {
  $stream = [System.IO.File]::Open($current.LogOut, 'Open','Read','ReadWrite')
  $reader = New-Object System.IO.StreamReader($stream)
  $stream.Position = 0
  try {
    while ($keepRunning) {
      if ($current.Proc.HasExited) {
        # 意外退出:自动重启(最多 5 次),避免刷屏死循环;每次都附上服务端日志便于定位死因
        if ($script:autoRestarts -lt 5) {
          $script:autoRestarts++
          # 退出码指认凶手: 1=被 taskkill 强杀, -1073741510(0xC000013A)=Ctrl+C, -1073741810(0x40010004)=控制台被关闭
          $code = try { $current.Proc.ExitCode } catch { 'N/A' }
          W-Warn ('[' + (Get-Date -Format 'HH:mm:ss') + '] 服务器进程退出(第 ' + $script:autoRestarts + '/5 次, 退出码=' + $code + '),5 秒后自动重启...')
          Start-Sleep -Seconds 5
          $new = Start-ServerProcess
          if (Test-ServerReady -Proc $new.Proc -Port $port -TimeoutSec 150 -LogOut $new.LogOut) {
            W-Ok '自动重启成功,继续监控新进程日志'
            $current = $new
            break   # 跳出内层,外层用新日志文件重开监控
          }
          W-Err '自动重启后服务未就绪,最近日志:'
          Get-Content $new.LogErr -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
          Get-Content $new.LogOut -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
          Stop-ProcessTree $new.Proc
          $exitCode = 1; $keepRunning = $false; break
        }
        W-Err ('服务器已连续退出 ' + $script:autoRestarts + ' 次,停止自动重启。最近日志:')
        Get-Content $current.LogErr -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
        Get-Content $current.LogOut -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
        $exitCode = 1; $keepRunning = $false; break
      }
      $action = $null   # null = 无操作,继续监控
      if ($canHotkey) {
        try {
          while ([Console]::KeyAvailable) {
            try {
              $ki = [Console]::ReadKey($true)
              switch ($ki.Key) {
                'R' { $action = 'restart' }
                'S' { $action = 'stop' }
                'Q' { $action = 'quit' }
              }
            } catch { break }
          }
        } catch { $canHotkey = $false }
      }
      switch ($action) {
        'restart' {
          W-Warn ('[' + (Get-Date -Format 'HH:mm:ss') + '] 收到 R,正在重启服务器...')
          Stop-ProcessTree $current.Proc
          $freed = $false
          for ($i = 0; $i -lt 40; $i++) { if (Test-PortFree $port) { $freed = $true; break }; Start-Sleep -Milliseconds 500 }
          if (-not $freed) {
            W-Err ('端口 ' + $port + ' 未释放,重启失败'); $exitCode = 1; $keepRunning = $false; break
          }
          $new = Start-ServerProcess
          if (Test-ServerReady -Proc $new.Proc -Port $port -TimeoutSec 150 -LogOut $new.LogOut) {
            W-Ok ('重启完成 · 端口 ' + $port + ' 服务已就绪,继续监控新进程日志')
            $current = $new
          } else {
            W-Err '重启后服务未就绪,最近日志:'
            Get-Content $new.LogErr -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
            Get-Content $new.LogOut -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
            Stop-ProcessTree $new.Proc
            $exitCode = 1; $keepRunning = $false
          }
          break   # 当前 reader/stream 已关闭,外层 while 会重开
        }
        'stop' {
          W-Info '收到 S,停止服务器...'
          Stop-ProcessTree $current.Proc
          $script:serverStopped = $true
          $exitCode = 0; $keepRunning = $false
          break
        }
        'quit' {
          W-Warn '收到 Q,仅关闭启动器窗口,服务器已在后台继续运行。'
          W-Info ('  访问: http://localhost:' + $port + '/home   停止: start-site.cmd -Restart 或结束 node 进程')
          $script:serverStopped = $false
          $exitCode = 0; $keepRunning = $false
          break
        }
      }
      if (-not $keepRunning) { break }
      $line = $reader.ReadLine()
      if ($null -ne $line) { Write-Host $line }
      else { Start-Sleep -Milliseconds 250 }
    }
  } catch {
    # 真正异常才打印(非 Ctrl+C,trap 已处理 Ctrl+C)
    if ($keepRunning) { W-Err ('监控异常: ' + $_.Exception.Message) }
    $exitCode = 1; $keepRunning = $false
  } finally {
    if ($null -ne $reader) { $reader.Dispose() }
    if ($null -ne $stream) { $stream.Dispose() }
  }
}
# 退出清理:Q 路径是"仅关窗、服务器留后台",绝不能在这里补刀;
# 只有 S / Ctrl+C / 自动重启失败 / 意外退出耗尽重试 才需要确保服务器已停。
# 意外退出已耗尽重试时服务器本就死了,此处 Stop-ProcessTree 只是幂等兜底。
if ($exitCode -ne 0 -or $script:serverStopped) {
  if ($null -ne $current.Proc -and -not $current.Proc.HasExited) { Stop-ProcessTree $current.Proc }
}
W-Info '已清理服务器进程树,再见'
Start-Sleep -Seconds 1
exit $exitCode
} catch {
  # 顶层兜底:任何未被各 step 显式处理的异常都打印清晰原因,避免用户只看到空白窗口。
  # 不 Read-Host 阻塞(.cmd 末尾的 pause 已保证窗口不闪退),自动化/headless 调用也不会卡。
  W-Err ('启动失败: ' + ($_.Exception.Message -replace "`n",' '))
  W-Warn ('发生在: ' + $_.InvocationInfo.PositionMessage)
  Write-Host ''
  Start-Sleep -Seconds 3
  exit 1
}
