@echo off
echo 正在使用 Docker 生成 SSL 证书...

REM 创建 SSL 证书目录
if not exist "ssl" mkdir ssl

REM 检查是否安装了 Docker
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误: 未找到 Docker，请先安装 Docker Desktop
    pause
    exit /b 1
)

REM 使用 Docker 中的 OpenSSL 生成证书
echo 使用 Docker 生成自签名证书...
docker run --rm -v "%cd%/ssl:/ssl" alpine/openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /ssl/nginx.key -out /ssl/nginx.crt -subj "/C=CN/ST=Beijing/L=Beijing/O=AI Call Center/OU=IT Department/CN=localhost"

if %errorlevel% equ 0 (
    echo.
    echo SSL 证书已生成完成！
    echo 证书文件: ssl\nginx.crt
    echo 私钥文件: ssl\nginx.key
    echo.
    echo 注意: 这是自签名证书，浏览器会显示安全警告。
    echo 生产环境请使用来自受信任CA的证书。
) else (
    echo 证书生成失败，请检查 Docker 是否正常运行
)

echo.
pause
