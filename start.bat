@echo off
echo 🚀 启动 AI Call Center 系统...

:: 检查是否安装了 Docker
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker 未安装，请先安装 Docker Desktop
    pause
    exit /b 1
)

:: 检查是否安装了 Docker Compose
docker-compose --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker Compose 未安装，请先安装 Docker Compose
    pause
    exit /b 1
)

:: 检查 SSL 证书是否存在
if not exist "ssl\nginx.crt" (
    echo 🔒 SSL 证书不存在，正在生成自签名证书...
    if exist "generate-ssl.bat" (
        call generate-ssl.bat
    ) else (
        call generate-ssl-docker.bat
    )
    echo.
)

:: 选择运行模式
echo 请选择运行模式：
echo 1. 开发模式 (前端热重载，后端实时调试) - HTTP only
echo 2. 开发模式 + HTTPS 代理
echo 3. 生产模式 (完整容器化，包含 Nginx + HTTPS)

set /p choice=请输入选项 (1, 2 或 3): 

if "%choice%"=="1" (
    echo 🔧 启动开发模式...
    docker-compose -f docker-compose.dev.yml up --build
) else if "%choice%"=="2" (
    echo 🔧 启动开发模式 + HTTPS...
    docker-compose -f docker-compose.dev.yml --profile https up --build
) else if "%choice%"=="3" (
    echo 🏭 启动生产模式 (HTTPS)...
    docker-compose up --build
) else (
    echo ❌ 无效选项，请重新运行脚本
    pause
    exit /b 1
)

pause
