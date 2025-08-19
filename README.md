# 产品说明书智能问答系统

一个基于 AI 的智能客服问答系统，帮助用户快速获取产品相关信息。

## 🚀 快速启动

### 方式一：使用启动脚本（推荐）

**Windows 用户：**
```bash
# 双击运行 start.bat 文件
start.bat
```

**Linux/macOS 用户：**
```bash
# 给脚本执行权限
chmod +x start.sh
# 运行脚本
./start.sh
```

### 方式二：手动启动

**开发模式：**
```bash
# 启动开发环境（前端热重载 + 后端调试）
docker-compose -f docker-compose.dev.yml up --build
```

**生产模式：**
```bash
# 启动生产环境（完整容器化 + Nginx）
docker-compose up --build
```

## 🧹 项目清理

如果需要清理所有临时文件和依赖：

**Windows 用户：**
```bash
clean.bat
```

**Linux/macOS 用户：**
```bash
chmod +x clean.sh
./clean.sh
```

清理脚本会删除：
- `frontend/node_modules/` - npm 依赖包
- `frontend/package-lock.json` - npm 锁定文件  
- `frontend/dist/` - 前端构建输出
- `backend/__pycache__/` - Python 缓存文件
- Docker 镜像和容器
- 日志文件
- SSL 证书（可选删除）

清理后重新开发时，运行 `start.sh` 或 `start.bat` 脚本会自动重新安装依赖。

## 🌐 访问地址

- **生产模式：**
  - 系统入口: https://localhost (HTTPS)
  - HTTP 会自动重定向到 HTTPS
  - 数据库: localhost:5432

- **开发模式：**
  - 前端: http://localhost:5173
  - 后端 API: http://localhost:5000
  - 数据库: localhost:5432

- **开发模式 + HTTPS：**
  - 系统入口: https://localhost:8443 (HTTPS)
  - HTTP: http://localhost:8080 (重定向到 HTTPS)
  - 前端开发服务器: http://localhost:5173
  - 后端 API: http://localhost:5000

## 🔧 本地开发


### 使用 Docker Compose 本地调试

1. 复制或编辑 `.env.dev` 设置环境变量（已提供示例）。
2. 启动开发编排：
  ```bash
  docker compose -f docker-compose.dev.yml up --build
  ```
3. 访问前端：`http://localhost:5173`
4. 后端 API：`http://localhost:5000/api/...`
5. 可选启用带 Nginx HTTPS：
  ```bash
  docker compose -f docker-compose.dev.yml --profile https up --build
  ```
6. 停止并清理：
  ```bash
  docker compose -f docker-compose.dev.yml down
  ```

热更新：前端挂载代码目录，后端挂载 `./backend`，修改后自动生效（Flask development 模式）。
如果你想在本地开发环境中运行（不使用 Docker）：

**前端开发：**
```bash
cd frontend
npm install
npm run dev
```

**后端开发：**
```bash
cd backend
pip install -r requirements.txt
python app.py
```

## 功能特性

### 用户管理
- 用户注册和登录
- 管理员用户管理（创建、编辑、删除普通用户）
- 基于角色的权限控制

### 智能问答
- 基于 DeepSeek AI 的智能对话
- 多轮对话支持
- 聊天历史记录
- 会话管理

### 文档管理
- 支持上传 Word、PDF、Excel 等文档
- 支持添加 URL 链接
- 文档优先级设置
- 文档下载和管理

### AI Token 管理
- DeepSeek API Token 配置
- Token 状态管理
- 系统维护模式

## 技术栈

### 前端
- React 18
- TypeScript
- Vite
- Material-UI (MUI)
- React Router
- Axios

### 后端
- Python 3.11
- Flask
- Flask-SQLAlchemy
- Flask-JWT-Extended
- PostgreSQL

### 部署
- Docker
- Docker Compose
- Nginx (容器化)

## 🐳 容器化架构

### 生产模式容器组成
1. **nginx** - HTTPS 反向代理和静态文件服务器（端口 443/80）
2. **frontend** - React 应用构建容器（构建静态文件）
3. **backend** - Flask API 服务器（内部端口 5000）
4. **database** - PostgreSQL 数据库（端口 5432）

### 开发模式容器组成
1. **frontend** - React 开发服务器，支持热重载（端口 5173）
2. **backend** - Flask 开发服务器，支持实时调试（端口 5000）
3. **database** - PostgreSQL 数据库（端口 5432）
4. **nginx-dev** - 可选的 HTTPS 代理（端口 8443/8080）

### 🔒 HTTPS 配置

项目默认使用 HTTPS 来确保安全性：

1. **自动证书生成**：首次运行时会自动生成自签名 SSL 证书
2. **HTTP 重定向**：所有 HTTP 请求自动重定向到 HTTPS
3. **开发环境**：可选择启用 HTTPS 代理进行测试

**手动生成 SSL 证书：**
```bash
# Windows
generate-ssl.bat

# Linux/macOS
chmod +x generate-ssl.sh
./generate-ssl.sh
```

**注意：** 自签名证书会导致浏览器显示安全警告，这是正常的。生产环境请使用来自受信任 CA 的证书。

### 数据持久化
- PostgreSQL 数据存储在 Docker 卷 `postgres_data` 中
- 生产模式中前端构建文件通过卷 `frontend_build` 共享给 Nginx
- 后端上传文件存储在 `./backend/uploads` 目录

## 项目结构

```
src/
├── frontend/               # 前端代码
│   ├── src/               # React 源代码
│   │   ├── components/    # React 组件
│   │   │   ├── Auth/     # 认证相关组件
│   │   │   ├── Chat/     # 聊天界面组件
│   │   │   ├── Admin/    # 管理员功能组件
│   │   │   ├── Common/   # 通用组件
│   │   │   └── Dashboard/ # 仪表板组件
│   │   ├── contexts/     # React Context
│   │   ├── main.tsx      # 应用入口
│   │   ├── App.tsx       # 主应用组件
│   │   └── theme.ts      # 主题配置
│   ├── public/           # 静态资源
│   ├── package.json      # 前端依赖
│   ├── vite.config.ts    # Vite 配置
│   ├── tsconfig.json     # TypeScript 配置
│   ├── index.html        # HTML 模板
│   └── Dockerfile        # 前端 Docker 配置
├── backend/               # 后端代码
│   ├── app.py            # Flask 应用主文件
│   ├── requirements.txt  # Python 依赖
│   ├── Dockerfile       # 后端 Docker 配置
│   └── .env             # 环境变量配置
├── ssl/                  # SSL 证书目录（自动生成）
│   ├── nginx.crt        # SSL 证书文件
│   └── nginx.key        # SSL 私钥文件
├── nginx.conf            # Nginx 配置
├── docker-compose.yml    # 生产环境 Docker Compose 配置
├── docker-compose.dev.yml # 开发环境 Docker Compose 配置
├── generate-ssl.sh       # SSL 证书生成脚本 (Linux/macOS)
├── generate-ssl.bat      # SSL 证书生成脚本 (Windows)
├── generate-ssl-docker.bat # 使用 Docker 生成 SSL 证书
├── start.sh              # 启动脚本 (Linux/macOS)
├── start.bat             # 启动脚本 (Windows)
└── README.md             # 项目说明
```

## 快速开始

### 使用 Docker Compose 部署（推荐）

1. 克隆项目到本地
2. 配置环境变量（编辑 backend/.env 文件）
3. 启动服务：
```bash
# 生产模式（完整容器化 + Nginx + HTTPS）
docker-compose up -d

# 开发模式（前端热重载 + 后端调试）
docker-compose -f docker-compose.dev.yml up -d

# 开发模式 + HTTPS 代理测试
docker-compose -f docker-compose.dev.yml --profile https up -d
```

4. 访问应用：
   - 生产模式：https://localhost （HTTPS，自动重定向）
   - 开发模式前端：http://localhost:5173
   - 开发模式 HTTPS：https://localhost:8443
   - 后端API：http://localhost:5000

### 本地开发

#### 前端开发
```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

#### 后端开发
```bash
cd backend

# 创建虚拟环境
python -m venv venv
venv\Scripts\activate  # Windows
source venv/bin/activate  # Linux/macOS

# 安装依赖
pip install -r requirements.txt

# 启动开发服务器
python app.py
```

## 配置说明

### 数据库配置
在 `backend/.env` 文件中配置数据库连接

### AI Token 配置
1. 登录系统（默认管理员账号：admin/admin）
2. 进入配置模式
3. 在 "AI Token管理" 中添加 DeepSeek API Token
4. 激活 Token

## 使用说明

### 登录测试账户
- **管理员账号**：admin / admin123
- **普通用户账号**：user / user123

### 管理员功能

管理员可以：
- 管理用户（创建、编辑、删除）
- 上传和管理产品文档
- 配置 AI Token
- 查看系统状态

### 普通用户功能
- 注册新账号
- 智能问答对话
- 查看聊天历史
- 创建多个会话

## 许可证

Copyright © 2025, Yulong Yu. All rights reserved.
