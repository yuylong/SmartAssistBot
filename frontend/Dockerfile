# 开发阶段
FROM node:20-alpine as development

WORKDIR /app

# 复制 package.json
COPY package.json ./

# 安装所有依赖（包括开发依赖）
RUN npm install

# 复制源代码
COPY . .

# 暴露开发服务器端口
EXPOSE 5173

# 默认命令
CMD ["npm", "run", "dev"]

# 生产构建阶段
FROM node:20-alpine as build

WORKDIR /app

# 复制 package.json
COPY package.json ./

# 安装所有依赖（需要 devDependencies 来构建）
RUN npm install

# 复制源代码
COPY . .

# 构建应用到 /app/dist 目录
RUN npm run build

# 生产阶段（默认）
FROM nginx:alpine as production

# 复制 nginx 配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 从构建阶段复制构建结果到 nginx 静态文件目录
COPY --from=build /app/dist /usr/share/nginx/html

# 暴露端口
EXPOSE 80

# 启动 nginx
CMD ["nginx", "-g", "daemon off;"]
