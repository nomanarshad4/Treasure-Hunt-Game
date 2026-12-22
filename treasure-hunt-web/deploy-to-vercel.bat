@echo off
echo ====================================================
echo   Treasure Hunt 8086 - One-Click Vercel Deployment
echo ====================================================
cd /d "%~dp0"
echo.
echo Step 1: Checking Vercel CLI login...
call npx --yes vercel whoami >nul 2>&1
if errorlevel 1 (
    echo Please sign in to Vercel in the browser window that opens...
    call npx --yes vercel login
)
echo.
echo Step 2: Deploying production build to Vercel...
call npx --yes vercel --prod --yes
echo.
pause
