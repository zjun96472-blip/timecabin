@echo off
setlocal
chcp 65001 >nul
set "NODE_OPTIONS="
set "NODE_PATH="
pushd "%~dp0" || exit /b 1
if exist "runtime\node.exe" (
  "runtime\node.exe" start.cjs --open
) else (
  where node.exe >nul 2>&1
  if errorlevel 1 (
    echo Download the Windows x64 package from Releases, or install Node.js 22 or 24.
    pause
    popd
    exit /b 1
  )
  node.exe start.cjs --open
)
if errorlevel 1 pause
popd
endlocal
