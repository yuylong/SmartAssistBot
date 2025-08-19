#!/bin/bash

# 创建 SSL 证书目录
mkdir -p ./ssl

# 生成私钥
openssl genrsa -out ./ssl/nginx.key 2048

# 生成证书签名请求
openssl req -new -key ./ssl/nginx.key -out ./ssl/nginx.csr -subj "/C=CN/ST=Beijing/L=Beijing/O=AI Call Center/OU=IT Department/CN=localhost"

# 生成自签名证书 (有效期365天)
openssl x509 -req -days 365 -in ./ssl/nginx.csr -signkey ./ssl/nginx.key -out ./ssl/nginx.crt

# 清理临时文件
rm ./ssl/nginx.csr

echo "SSL 证书已生成完成！"
echo "证书文件: ./ssl/nginx.crt"
echo "私钥文件: ./ssl/nginx.key"
echo ""
echo "注意: 这是自签名证书，浏览器会显示安全警告。"
echo "生产环境请使用来自受信任CA的证书。"
