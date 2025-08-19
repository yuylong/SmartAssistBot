@echo off
echo 正在生成 SSL 证书...

REM 创建 SSL 证书目录
if not exist "ssl" mkdir ssl

REM 检查是否安装了 OpenSSL
openssl version >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误: 未找到 OpenSSL，请先安装 OpenSSL
    echo 可以从以下地址下载: https://slproweb.com/products/Win32OpenSSL.html
    echo 或者使用 Git Bash 运行 generate-ssl.sh 脚本
    pause
    exit /b 1
)

REM 生成私钥
openssl genrsa -out ssl\nginx.key 2048

REM 生成证书签名请求
openssl req -new -key ssl\nginx.key -out ssl\nginx.csr -subj "/C=CN/ST=Beijing/L=Beijing/O=AI Call Center/OU=IT Department/CN=localhost"

REM 生成自签名证书 (有效期365天)
openssl x509 -req -days 365 -in ssl\nginx.csr -signkey ssl\nginx.key -out ssl\nginx.crt

REM 清理临时文件
del ssl\nginx.csr

echo.
echo SSL 证书已生成完成！
echo 证书文件: ssl\nginx.crt
echo 私钥文件: ssl\nginx.key
echo.
echo 注意: 这是自签名证书，浏览器会显示安全警告。
echo 生产环境请使用来自受信任CA的证书。
echo.
pause
