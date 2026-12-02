$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $project
try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Install Node.js 22.13 or newer, then reopen the VS Code terminal.'
    }

    if (-not (Test-Path -LiteralPath (Join-Path $project 'node_modules\vinext'))) {
        Write-Host 'Installing dependencies for the first run...'
        & npm.cmd ci --prefer-offline --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
    }

    $wranglerConfig = Join-Path $project 'dist\server\wrangler.json'
    if (-not (Test-Path -LiteralPath $wranglerConfig)) {
        Write-Host 'Preparing the local server...'
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Server build failed.' }
    }

    Write-Host 'Preparing the local task database...'
    & node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_magenta_ares.sql
    if ($LASTEXITCODE -ne 0) { throw 'Local database setup failed.' }

    Write-Host ''
    Write-Host 'Open http://localhost:5173/tracker.html in your browser.' -ForegroundColor Green
    Write-Host 'Keep this terminal open while using the tracker. Press Ctrl+C to stop.'
    & npm.cmd run dev
} finally {
    Pop-Location
}
