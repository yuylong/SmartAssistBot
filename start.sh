#!/bin/bash

echo "🚀 启动 AI Call Center 系统..."

# 检查是否安装了 Docker 和 Docker Compose
if ! command -v docker &> /dev/null; then
    echo "❌ Docker 未安装，请先安装 Docker"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装，请先安装 Docker Compose"
    exit 1
fi

# 检查 SSL 证书是否存在
if [ ! -f "./ssl/nginx.crt" ] || [ ! -f "./ssl/nginx.key" ]; then
    echo "🔒 SSL 证书不存在，正在生成自签名证书..."
    chmod +x generate-ssl.sh
    ./generate-ssl.sh
    echo ""
fi

# 选择运行模式
echo "请选择运行模式："
echo "1. 开发模式 (前端热重载，后端实时调试) - HTTP only"
echo "2. 开发模式 + HTTPS 代理"
echo "3. 生产模式 (完整容器化，包含 Nginx + HTTPS)"

read -p "请输入选项 (1, 2 或 3): " choice

case $choice in
    1)
        echo "🔧 启动开发模式..."
        docker-compose -f docker-compose.dev.yml up --build
        ;;
    2)
        echo "🔧 启动开发模式 + HTTPS..."
        docker-compose -f docker-compose.dev.yml --profile https up --build
        ;;
    3)
        echo "🏭 启动生产模式 (HTTPS)..."
        docker-compose up --build
        ;;
    *)
        echo "❌ 无效选项，请重新运行脚本"
        exit 1
        ;;
esac
