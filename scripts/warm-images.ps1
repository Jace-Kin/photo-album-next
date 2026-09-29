# 影集图片缓存预热(独立脚本,可被启动器后台调用)
#
# 作用:影集图片走 next/image 现场优化,慢盘上浏览器首次打开会同时触发几十张图的
#       读盘+sharp 编码,部分请求超时 -> 卡片加载失败。预热把这份工作提前做完,
#       之后浏览器直接命中缓存。
#
# 设计要点:
#  - 并发 4:慢盘瓶颈是读盘+编码,适度并发掩盖单请求延迟;过高会让请求互相
#    抢 I/O 反而更慢(实测 6 并发出现阻塞)。4 是实测稳健值。
#  - 单请求 25s 上限:个别超大图优化很慢,不能让它拖住整批。
#  - 失败不阻断:任何一张失败都只是退回让浏览器自己加载,应用层已有自动重试兜底。
#  - 幂等:重复执行只是命中缓存,不会重复优化。
#
# 用法: powershell -File scripts/warm-images.ps1 -Port 3000
param(
  [Parameter(Mandatory = $true)][int]$Port,
  [int]$Concurrency = 4,
  [switch]$Quiet
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch {}

function Say($m) { if (-not $Quiet) { Write-Host $m } }

$swAll = [Diagnostics.Stopwatch]::StartNew()
try {
  Say '[warm] 拉取影集首屏 /gallery ...'

  # 用 HttpClient 拉首屏,不用 Invoke-WebRequest:
  # PS 5.1 的 IWR 异常类型摇摆(3xx 判不出来)、-TimeoutSec 只管到响应头、
  # body 读取仍可能挂住,慢盘上首屏尤其明显。HttpClient 的 Timeout 覆盖整个请求。
  # 安全:只请求本启动器拉起的子进程的环回地址,协议固定 http,端口由调用方传入且已校验范围。
  Add-Type -AssemblyName System.Net.Http -ErrorAction SilentlyContinue
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.MaxConnectionsPerServer = $Concurrency
  $client = New-Object System.Net.Http.HttpClient($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(180)

  $galleryUrl = "http://127.0.0.1:$Port/gallery"
  $htmlText = $client.GetStringAsync($galleryUrl).GetAwaiter().GetResult()
  if (-not $htmlText) { Say '[warm] 首屏为空,跳过'; exit 0 }

  # srcSet 里多个 URL 用空格+逗号分隔,正则必须排除空白,否则会拼出畸形串
  $seen = @{}
  foreach ($m in [regex]::Matches($htmlText, '/_next/image\?[^"''\\\s]+')) {
    $seen[$m.Value -replace '&amp;', '&'] = $true
  }
  $list = @($seen.Keys)
  if ($list.Count -eq 0) { Say '[warm] 页面无优化图片,跳过'; exit 0 }

  Say ("[warm] 首屏就绪 " + [int]$swAll.Elapsed.TotalSeconds + 's,共 ' + $list.Count + ' 张,开始预取(并发 ' + $Concurrency + ')')

  $client.Timeout = [TimeSpan]::FromSeconds(25)
  $base = "http://127.0.0.1:$Port"

  $ok = 0; $fail = 0; $last = 0
  try {
    for ($i = 0; $i -lt $list.Count; $i += $Concurrency) {
      $batch = @()
      $end = [Math]::Min($i + $Concurrency - 1, $list.Count - 1)
      for ($j = $i; $j -le $end; $j++) {
        $batch += ,$client.GetAsync($base + $list[$j])
      }
      foreach ($t in $batch) {
        try {
          $resp = $t.GetAwaiter().GetResult()
          if ($resp.IsSuccessStatusCode) { $ok++ } else { $fail++ }
          $resp.Dispose()
        } catch { $fail++ }
      }
      $done = $end + 1
      if (($done - $last) -ge 60) {
        $last = $done
        Say ('[warm] 进度 ' + $done + '/' + $list.Count + '  用时 ' + [int]$swAll.Elapsed.TotalSeconds + 's')
      }
    }
  } finally {
    $client.Dispose()
    $handler.Dispose()
  }

  $swAll.Stop()
  if ($fail -eq 0) {
    Say ('[warm] 完成 ' + $ok + '/' + $list.Count + '  总用时 ' + [int]$swAll.Elapsed.TotalSeconds + 's')
  } else {
    Say ('[warm] 完成 ' + $ok + ' 成功 / ' + $fail + ' 失败  总用时 ' + [int]$swAll.Elapsed.TotalSeconds + 's,失败项浏览器端自动重试')
  }
  exit 0
} catch {
  Say ('[warm] 跳过: ' + $_.Exception.Message)
  exit 0   # 预热失败不影响启动,静默退出
}
