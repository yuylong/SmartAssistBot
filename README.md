# 产品说明书智能问答系统

一个基于 Flask + React + DeepSeek API 的产品文档智能问答 / 客服辅助系统。

> 本 README 已根据当前 `docker-compose.yml` 与 `docker-compose.dev.yml`、`nginx.conf`、`nginx.dev.conf` 及源代码重新整理，修正了端口、HTTPS、默认账户与原说明不一致的问题。

## 🚀 启动方式总览

| 模式 | 命令 | 主要容器 | 对外端口 | 特点 |
|------|------|----------|----------|------|
| 开发模式 | `docker-compose -f docker-compose.dev.yml up --build` | database / backend / frontend / nginx-dev | 5173(前端) 5000(API) 80/443(可选代理) 5432(DB) | 代码挂载，前端热更新，后端实时调试 |
| 生产模式 | `docker-compose up --build` | database / backend / frontend / nginx | 80→443(站点) 443(HTTPS) 5432(DB) | 后端与前端仅内部通信，经 Nginx 统一出口 |

说明：
1. 当前开发编排文件中未定义 `--profile https`；`nginx-dev` 始终启动（监听 80 与 443），因此旧 README 中的 `--profile https` 与端口 8080/8443 描述已移除。 
2. 生产模式中 backend 未映射主机端口（仅在容器网络 5000 暴露），需通过 Nginx 访问 API。

## � 快速体验

### 方法一：启动脚本（交互式）

Windows：双击 `start.bat`

Linux / macOS：
```bash
chmod +x start.sh
./start.sh
```
脚本提供 3 个选项：
1. 开发模式 (HTTP)  
2. 开发模式 + HTTPS（脚本尝试使用 `--profile https`，当前未实现，可考虑后续为 dev compose 添加 profiles 或直接忽略此选项）  
3. 生产模式 (HTTPS)

> 如需让选项 2 生效，可后续在 `docker-compose.dev.yml` 中添加 `profiles:` 定义；目前执行与选项 1 等价。

### 方法二：手动命令
```bash
# 开发
docker-compose -f docker-compose.dev.yml up --build

# 生产
docker-compose up --build
```

停用并清理容器：
```bash
docker-compose -f docker-compose.dev.yml down
docker-compose down
```

## 🌐 访问端点

| 场景 | 地址 |
|------|------|
| 开发前端 (Vite) | http://localhost:5173 |
| 开发后端直连 (Flask) | http://localhost:5000 |
| 开发统一入口 (nginx-dev HTTP) | http://localhost |
| 开发统一入口 (nginx-dev HTTPS，自签名) | https://localhost |
| 生产统一入口 (HTTPS) | https://localhost |
| 生产 HTTP (自动 301) | http://localhost → https |
| 数据库 | localhost:5432 |

API 统一前缀：`/api/`（生产与 dev 通过 Nginx 访问时：`https://localhost/api/...` 或 `http://localhost/api/...`）。

## 🔐 HTTPS & 证书

证书目录：`./ssl`（挂载至 Nginx `/etc/nginx/ssl`）

首次启动如无证书，`start.sh` 会调用 `generate-ssl.sh` 生成自签名证书：
```bash
./generate-ssl.sh
```
生产环境请替换为受信任 CA 证书（`nginx.crt` 与 `nginx.key`）。

## 🧱 架构概览

生产模式容器：
1. database(PostgreSQL 15-alpine) — 持久化卷 `postgres_data`
2. backend(Flask) — 以环境变量方式配置数据库与密钥
3. frontend(React 构建阶段) — 多阶段构建产出静态资源
4. nginx — 统一反向代理 + HTTPS + 压缩

开发模式容器：
1. database — 同生产
2. backend — 挂载源码：`./backend:/app`，端口映射 `5000:5000`
3. frontend — 挂载源码并使用 Vite dev server：`5173:5173`
4. nginx-dev — 代理前端与后端，监听 `80` & `443`

后端未在生产模式直接暴露主机端口；调试需要使用开发编排。

## 📂 数据与文件

| 类型 | 位置 | 说明 |
|------|------|------|
| 数据库数据 | Docker 卷 `postgres_data` | 在两个 compose 文件中同名，可复用（注意环境差异） |
| 上传文件 | `./backend/uploads` (绑定卷) | 两种模式均挂载/绑定（生产只挂载子目录） |
| SSL 证书 | `./ssl` | 自签名或替换为正式证书 |

## 🔧 环境变量

生产 (`docker-compose.yml` backend)：
```
FLASK_ENV=production
DATABASE_URL=postgresql://aiuser:aipassword@database:5432/aicallcenter
SECRET_KEY=your-production-secret-key-change-this
JWT_SECRET_KEY=your-production-jwt-secret-change-this
```
开发 (`docker-compose.dev.yml` backend 使用 `env_file: .env.dev`)，请自行创建 `.env.dev`，示例：
```
FLASK_ENV=development
DATABASE_URL=postgresql://aiuser:aipassword@database:5432/aicallcenter
SECRET_KEY=dev-secret
JWT_SECRET_KEY=dev-jwt-secret
```

> 切勿在生产中使用示例密钥；不要将真实 Token 提交到版本库。

## 💻 本地（不使用 Docker）调试（可选）

前端：
```bash
cd frontend
npm install
npm run dev
```
后端：
```bash
cd backend
pip install -r requirements.txt
python app.py  # 默认监听 0.0.0.0:5000
```

## ✨ 功能概述

1. 用户 / 角色：注册、登录、JWT 授权，区分 admin / user。
2. 文档管理：文件上传 (防重名追加时间戳)、URL 录入、优先级 (1-10)，大小限制 16MB。
3. 聊天会话：多会话、标题自动生成、消息持久化。
4. AI 接入：DeepSeek Chat，通过管理员激活的唯一 Token；无激活 Token 时系统状态为维护。
5. 流式响应：`/api/chat/sessions/<id>/messages/stream` SSE 输出增量。
6. 仪表盘统计：基础 + 管理员增强指标（用户数、Token、消息/会话统计、最近文档）。

## 🔌 API 约定（节选）

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /api/auth/register | 注册 | 否 |
| POST | /api/auth/login | 登录 | 否 |
| GET | /api/auth/me | 当前用户 | 是 |
| GET | /api/dashboard/summary | 仪表盘 | 是 |
| CRUD | /api/admin/users | 用户管理 | Admin |
| CRUD | /api/admin/documents | 文档管理 | Admin |
| CRUD | /api/admin/tokens | Token 管理 | Admin |
| POST | /api/chat/sessions | 新建会话 | 用户 |
| POST | /api/chat/sessions/<id>/messages | 发送消息 | 用户 |
| POST (SSE) | /api/chat/sessions/<id>/messages/stream | 流式消息 | 用户 |

## 👤 默认账户与登录

后端启动时若无管理员会自动创建：
```
用户名: admin
密码: admin
```
普通用户需自行注册或由管理员创建（当前代码不内置 `user/user123`，已移除原 README 错误示例）。

## 🛠 管理操作流程示例

1. 以 admin 登录，进入后台。
2. 添加 DeepSeek Token（仅一个可激活）。
3. 上传或登记文档（文件 + URL 可混合；优先级越高越靠前参与上下文拼接）。
4. 普通用户注册并开始对话。
5. 可切换到流式接口以获得渐进式输出体验。

## 🔄 清理脚本

Windows: `clean.bat`  
Linux/macOS:
```bash
chmod +x clean.sh
./clean.sh
```
会移除 node_modules / dist / __pycache__ / Docker 容器与镜像（按脚本逻辑）及可选证书，使环境回到初始状态。

## 🧪 可能的改进（待办建议）

| 分类 | 建议 |
|------|------|
| 安全 | 使用 `.env` + Docker Secrets；限制上传 MIME 类型；清洗 URL 输入 |
| 性能 | 文档内容向量化 / 向量数据库检索；缓存 AI 回复上下文 |
| 可维护性 | 拆分 `app.py` 为蓝图（auth/chat/admin 等）；增加单元测试 |
| 前端 | 增加错误边界、Skeleton、消息撤回/重试功能 |
| 部署 | CI/CD（GitHub Actions），生成镜像标签，支持多环境配置 |

## 📄 许可证

Copyright © 2025, Yulong Yu. All rights reserved.

---
如需让开发模式下的 HTTPS 选项与脚本保持一致，可：
1. 在 `docker-compose.dev.yml` 中为 `nginx-dev` 添加 `profiles: [https]`；
2. 或修改 `start.sh` 移除无效的 `--profile https`；
本 README 目前假设始终启动 `nginx-dev`。
