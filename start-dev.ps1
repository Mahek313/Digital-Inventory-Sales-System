param(
  [string]$DatabasePath = "",
  [ValidateRange(1024,65535)][int]$FrontendPort = 5173,
  [ValidateRange(5,180)][int]$TimeoutSeconds = 45,
  [switch]$InspectOnly,
  [string]$TestHarnessDirectory = ""
)
$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$backendPort = 3001
$envFile = Join-Path $projectRoot ".env"
if (Test-Path -LiteralPath $envFile) {
  $portLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^PORT\s*=' } | Select-Object -Last 1
  if ($portLine) { $backendPort = [int](($portLine -split '=', 2)[1].Trim()) }
}
if ($env:PORT) { $backendPort = [int]$env:PORT }
if ($backendPort -eq $FrontendPort) { throw "Frontend and backend ports must differ." }
$projectId = (& node (Join-Path $projectRoot "src/projectIdentity.js")).Trim()
if ($LASTEXITCODE -ne 0 -or !$projectId) { throw "Node.js is required to identify this project." }
if ($DatabasePath) { $DatabasePath = (Resolve-Path -LiteralPath $DatabasePath).Path }

function Get-StockWiseResponse([string]$Url) {
  try { return Invoke-RestMethod -Uri $Url -TimeoutSec 2 -ErrorAction Stop }
  catch { return $null }
}
function Get-StockWisePortOwner([int]$PortNumber) {
  try {
    $connections = Get-NetTCPConnection -State Listen -LocalPort $PortNumber -ErrorAction Stop
    foreach ($ownerId in ($connections.OwningProcess | Select-Object -Unique)) {
      $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $ownerId" -ErrorAction Stop
      "PID $ownerId $($processInfo.Name) $($processInfo.CommandLine)"
    }
  } catch { "Process details unavailable." }
}
function Test-StockWisePort([int]$PortNumber, [string]$Kind) {
  $url = if ($Kind -eq 'backend') { "http://127.0.0.1:$PortNumber/api/health" } else { "http://127.0.0.1:$PortNumber/__stockwise/status" }
  $response = Get-StockWiseResponse $url
  $matchesProject = if ($Kind -eq 'backend') {
    $response.success -eq $true -and $response.data.service -eq 'stockwise-api' -and $response.data.projectId -eq $projectId
  } else {
    $response.service -eq 'stockwise-vite' -and $response.projectId -eq $projectId
  }
  if ($matchesProject) {
    if ($Kind -eq 'frontend' -and $response.backendPort -ne $backendPort) {
      throw "StockWise frontend on $PortNumber targets API port $($response.backendPort), expected $backendPort. Restart that frontend manually."
    }
    return 'reused'
  }
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $PortNumber)
  try { $listener.Start(); return 'start' }
  catch {
    $owner = (Get-StockWisePortOwner $PortNumber) -join [Environment]::NewLine
    throw "Port $PortNumber is occupied by an unrecognized service. $owner`nChoose another frontend port or stop the identified service manually if appropriate."
  } finally { $listener.Stop() }
}
function Start-StockWiseWindow([string]$Kind) {
  $logRoot = Join-Path ([IO.Path]::GetTempPath()) ("stockwise-start-" + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $logRoot | Out-Null
  $logFile = Join-Path $logRoot "$Kind.log"
  $rootLiteral = "'" + $projectRoot.Replace("'", "''") + "'"
  $logLiteral = "'" + $logFile.Replace("'", "''") + "'"
  $command = "Set-Location -LiteralPath $rootLiteral; " + '$env:PORT = ' + "'$backendPort'; "
  if ($Kind -eq 'backend') {
    $command += '$devDatabase = & node scripts/prepare-dev-db.js'
    if ($DatabasePath) { $command += " '" + $DatabasePath.Replace("'", "''") + "'" }
    $command += '; if ($LASTEXITCODE -ne 0) { throw "Could not prepare development database." }; $env:DB_PATH = $devDatabase; '
  }
  if ($TestHarnessDirectory) {
    $testLiteral = "'" + (Resolve-Path -LiteralPath $TestHarnessDirectory).Path.Replace("'", "''") + "'"
    $command += '$env:STOCKWISE_TEST_STOP_DIR = ' + $testLiteral + "; "
    $command += '$env:TEST_WEB_PORT = ' + "'$FrontendPort'; node scripts/startup-fixture.js $Kind"
  } else {
    $command += if ($Kind -eq 'backend') { "npm start" } else { "npm run dev --prefix frontend -- --port $FrontendPort" }
  }
  $command = 'try { ' + $command + ' } catch { Write-Output $_.Exception.Message }'
  $command += " 2>&1 | Tee-Object -FilePath $logLiteral; " + 'Write-Host "Service exited. Review the output above."'
  $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
  $window = if ($TestHarnessDirectory) {
    Start-Process powershell -ArgumentList "-EncodedCommand", $encoded -WindowStyle Hidden -RedirectStandardOutput (Join-Path $TestHarnessDirectory "$Kind.stdout") -RedirectStandardError (Join-Path $TestHarnessDirectory "$Kind.stderr") -PassThru
  } else {
    Start-Process powershell -ArgumentList "-NoExit", "-EncodedCommand", $encoded -PassThru
  }
  return @{ Log = $logFile; Window = $window }
}
function Wait-StockWiseService([string]$Kind, [int]$PortNumber, $Launch) {
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  do {
    if ($Kind -eq 'backend') {
      $result = Get-StockWiseResponse "http://127.0.0.1:$PortNumber/api/health"
      if ($result.data.service -eq 'stockwise-api' -and $result.data.projectId -eq $projectId) { return }
    } else {
      $result = Get-StockWiseResponse "http://127.0.0.1:$PortNumber/__stockwise/status"
      $page = Get-StockWiseResponse "http://127.0.0.1:$PortNumber/"
      $health = Get-StockWiseResponse "http://127.0.0.1:$PortNumber/api/health"
      if ($result.projectId -eq $projectId -and $result.backendPort -eq $backendPort -and $page -and $health.data.projectId -eq $projectId) { return }
    }
    if ($Launch -and (Test-Path -LiteralPath $Launch.Log)) {
      $recent = Get-Content -LiteralPath $Launch.Log -Tail 20
      if ($recent -match 'EADDRINUSE|could not start|Error:|error when starting|Could not prepare|Development copy must differ') {
        throw "$Kind startup failed. Log $($Launch.Log)`n$($recent -join [Environment]::NewLine)"
      }
    }
    Start-Sleep -Milliseconds 500
  } while ((Get-Date) -lt $deadline)
  $details = if ($Launch -and (Test-Path -LiteralPath $Launch.Log)) { (Get-Content -LiteralPath $Launch.Log -Tail 30) -join [Environment]::NewLine } else { "No startup log available." }
  throw "$Kind did not become ready on port $PortNumber. Check its terminal and database path.`n$details"
}

try {
  # Inspect both ports before starting anything.
  $backendState = Test-StockWisePort $backendPort 'backend'
  $frontendState = Test-StockWisePort $FrontendPort 'frontend'
  if ($InspectOnly) {
    [pscustomobject]@{ Backend = $backendState; Frontend = $frontendState; BackendPort = $backendPort; FrontendPort = $FrontendPort }
    return
  }
  $backendLaunch = $null
  $frontendLaunch = $null
  if ($backendState -eq 'start') {
    $backendLaunch = Start-StockWiseWindow 'backend'
    $backendState = 'started'
  } elseif ($DatabasePath) {
    Write-Host "Reusing backend. The requested database path applies only when starting a backend."
  }
  Wait-StockWiseService 'backend' $backendPort $backendLaunch
  if ($frontendState -eq 'start') {
    $frontendLaunch = Start-StockWiseWindow 'frontend'
    $frontendState = 'started'
  }
  Wait-StockWiseService 'frontend' $FrontendPort $frontendLaunch
  Write-Host "StockWise ready"
  Write-Host "Frontend ($frontendState) http://127.0.0.1:$FrontendPort"
  Write-Host "Backend  ($backendState) http://127.0.0.1:$backendPort/api/health"
} catch {
  Write-Error "$($_.Exception.Message)`nCheck the service terminal output and README startup instructions."
  exit 1
}
