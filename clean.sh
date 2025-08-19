#!/bin/bash

echo "🧹 清理项目临时文件和依赖..."

# 前端清理
echo "清理前端依赖和构建文件..."
if [ -d "frontend/node_modules" ]; then
    rm -rf frontend/node_modules
    echo "✅ 删除 frontend/node_modules"
fi

if [ -d "frontend/dist" ]; then
    rm -rf frontend/dist
    echo "✅ 删除 frontend/dist"
fi

if [ -f "frontend/package-lock.json" ]; then
    read -p "是否删除 package-lock.json (会在下次 npm install 时重新生成)？(y/n): " delete_lock
    if [ "$delete_lock" = "y" ] || [ "$delete_lock" = "Y" ]; then
        rm -f frontend/package-lock.json
        echo "✅ 删除 frontend/package-lock.json"
    fi
fi

# 后端清理
echo "清理后端缓存文件..."
find backend -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
find backend -name "*.pyc" -delete 2>/dev/null || true
echo "✅ 清理 Python 缓存文件"

# Docker 清理
echo "清理 Docker 镜像和容器..."
if command -v docker &> /dev/null; then
    # 停止并删除相关容器
    docker-compose down 2>/dev/null || true
    docker-compose -f docker-compose.dev.yml down 2>/dev/null || true
    
    # 删除项目相关的镜像
    docker images | grep "aicallcenter\|src" | awk '{print $3}' | xargs docker rmi -f 2>/dev/null || true
    
    # 清理未使用的镜像和容器
    docker system prune -f 2>/dev/null || true
    echo "✅ 清理 Docker 资源"
fi

# SSL 证书清理（可选）
if [ -d "ssl" ] && [ "$(ls -A ssl)" ]; then
    read -p "是否删除 SSL 证书？(y/n): " delete_ssl
    if [ "$delete_ssl" = "y" ] || [ "$delete_ssl" = "Y" ]; then
        rm -rf ssl/*
        echo "✅ 删除 SSL 证书"
    fi
fi

# 日志文件清理
find . -name "*.log" -delete 2>/dev/null || true
echo "✅ 清理日志文件"

echo ""
echo "🎉 清理完成！项目目录现在是干净的"
echo ""
echo "重新开始开发时，请运行："
echo "  1. cd frontend && npm install  # 安装前端依赖"
echo "  2. ./start.sh                  # 启动项目"
