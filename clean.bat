@echo off
chcp 65001 >nul
echo 🧹 清理项目临时文件和依赖...

REM 前端清理
echo 清理前端依赖和构建文件...
if exist "frontend\node_modules" (
    rmdir /s /q "frontend\node_modules"
    echo ✅ 删除 frontend\node_modules
)

if exist "frontend\dist" (
    rmdir /s /q "frontend\dist"
    echo ✅ 删除 frontend\dist
)

if exist "frontend\package-lock.json" (
    set /p delete_lock="是否删除 package-lock.json (会在下次 npm install 时重新生成)？(y/n): "
    if /i "%delete_lock%"=="y" (
        del /q "frontend\package-lock.json"
        echo ✅ 删除 frontend\package-lock.json
    )
)

REM 后端清理
echo 清理后端缓存文件...
for /r backend %%i in (__pycache__) do (
    if exist "%%i" rmdir /s /q "%%i"
)
for /r backend %%i in (*.pyc) do (
    if exist "%%i" del /q "%%i"
)
echo ✅ 清理 Python 缓存文件

REM Docker 清理
echo 清理 Docker 镜像和容器...
where docker >nul 2>nul
if %errorlevel% == 0 (
    docker-compose down >nul 2>nul
    docker-compose -f docker-compose.dev.yml down >nul 2>nul
    
    REM 清理未使用的资源
    docker system prune -f >nul 2>nul
    echo ✅ 清理 Docker 资源
)

REM SSL 证书清理（可选）
if exist "ssl\*" (
    set /p delete_ssl="是否删除 SSL 证书？(y/n): "
    if /i "%delete_ssl%"=="y" (
        del /q ssl\*
        echo ✅ 删除 SSL 证书
    )
)

REM 日志文件清理
for /r . %%i in (*.log) do (
    if exist "%%i" del /q "%%i"
)
echo ✅ 清理日志文件

echo.
echo 🎉 清理完成！项目目录现在是干净的
echo.
echo 重新开始开发时，请运行：
echo   1. cd frontend ^&^& npm install  # 安装前端依赖
echo   2. start.bat                     # 启动项目

pause
