# Toolbox 工具箱

基于 **Electron + Vite + React + TypeScript** 构建的桌面 / Web 一体化工具箱，整合 Markdown 编辑、JSON 处理、Mermaid 图表编辑和 IP 纯净度检测等常用功能。

项目支持 Electron 桌面端与 Web 端双模式运行：

- **Electron 桌面模式**：开发环境加载 Vite 热更新服务与本地 Fastify API；生产及打包模式通过自定义 `toolbox://app` 协议托管 `dist/` 静态资源，并在主进程内通过 Fastify 内存注入处理 `/api/*` 与 `/healthz`，无需开放本地 TCP 端口。
- **Web 模式**：开发环境由 Vite 提供前端服务并代理 API；生产环境由 Fastify 同时托管前端页面和后端接口。

## 功能一览

| 工具 | 访问路径 | 主要功能 |
| --- | --- | --- |
| Markdown 编辑器 | `/editor` | 实时双栏预览、代码高亮、数学公式、Mermaid 图表，支持导入及导出 Markdown / HTML |
| JSON 编辑器 | `/json` | 树视图、代码视图、文本编辑，支持格式化、压缩、校验、示例加载和复制 |
| Mermaid 图表工作室 | `/mermaid` | 流程图编辑、画布缩放与节点选择、样式调整、历史记录，支持导出 `.mmd`、SVG、PNG |
| IP 纯净度检测 | `/ip` | 检测公网 IPv4 / IPv6，展示风险评分、代理/VPN 等风险标识、ASN、网络归属地和数据源状态 |

其他特性：

- 工具通过注册表统一配置，导航、首页和路由自动读取。
- 页面和工具按需懒加载，并提供加载状态与错误边界。
- Mermaid 历史图表保存在浏览器 IndexedDB 中。
- IP 查询服务内置频率限制、结果缓存和并发请求合并。
- 支持明暗主题。

> IP 纯净度评分参考 `proxycheck.io` 的风险值计算，仅表示数据源对该 IP 的风险判断，不代表网站一定无法访问，也不是通用信誉认证。

## 技术栈

**前端**

- React 18、React Router 6、TypeScript 5
- Vite 6、Tailwind CSS 3
- Zustand、CodeMirror 6
- Mermaid 12、Marked、DOMPurify、highlight.js、KaTeX
- Lucide React、idb

**后端与测试**

- Node.js
- Fastify 5、`@fastify/static`
- ipaddr.js
- Node 内置测试运行器

## 目录结构

```text
.
├── electron/                   # Electron 桌面端入口与协议桥接
│   ├── main.cjs                # 主进程窗口、单实例锁与外部链接处理
│   ├── preload.cjs             # contextIsolation 预加载脚本
│   ├── protocol-handler.cjs    # toolbox:// 静态资源与 Fastify 内存代理
│   └── dev.cjs                 # 开发模式等待 Vite/API 就绪并启动 Electron
├── public/                     # 公共静态资源
├── server/                     # Fastify 服务
│   ├── routes/                 # 健康检查与 IP 检测路由
│   ├── lib/                    # IP 校验及第三方数据源处理
│   ├── app.cjs                 # 应用创建、静态托管与 SPA 回退
│   └── index.cjs               # 服务启动入口
├── src/
│   ├── components/Layout/      # 应用外壳、导航和工具栏
│   ├── pages/                  # 首页与 404 页面
│   ├── registry/tools.ts       # 工具统一注册表
│   ├── shared/                 # 公共组件、服务、状态和工具函数
│   ├── tools/                  # 各业务工具模块
│   ├── styles/                 # 全局及工具样式
│   ├── App.tsx                 # 路由配置
│   └── main.tsx                # React 入口
├── test/                       # Node 测试
├── index.html
├── vite.config.ts              # Vite 构建、开发代理和分包配置
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

## 环境要求

- **Node.js >= 20**，推荐使用 Node.js 20 LTS 或 22 LTS。
- npm（随 Node.js 安装）。
- IP 检测功能需要服务器能够访问 `proxycheck.io` 和 `ipwho.is`；未配置 API Key 时受第三方免费额度限制。

检查本机版本：

```bash
node -v
npm -v
```

## 安装依赖

在项目根目录执行：

```bash
npm ci
```

`npm ci` 会按照 `package-lock.json` 安装确定版本的依赖。更新依赖或修改 `package.json` 后，可使用 `npm install` 同步锁文件。

## Electron 桌面端

### 桌面端开发运行

同时启动后端 Fastify API、前端 Vite 热更新服务，待就绪后自动拉起 Electron 桌面窗口：

```bash
npm run electron:dev
```

> 若首次安装 `electron` 二进制下载较慢，可配置镜像后重新下载：
> ```powershell
> $env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
> node node_modules/electron/install.js
> ```

### 桌面端生产预览

构建前端静态资源后，以内置 Fastify 内存代理模式直接启动 Electron 窗口：

```bash
npm run electron:start
```

### 打包桌面安装包

```bash
# 仅生成免安装解压目录（输出到 release/）
npm run electron:pack

# 构建完整安装包 / 便携版（输出到 release/）
npm run electron:build
```

## 开发运行（Web 模式）

同时启动前端 Vite 开发服务器和后端 Fastify API：

```bash
npm run dev
```

启动后访问：

- 前端页面：<http://127.0.0.1:5173>
- 后端 API：<http://127.0.0.1:3000>

开发环境中，Vite 会将 `/api` 和 `/healthz` 请求代理到 `http://127.0.0.1:3000`。

如需分别在两个终端启动：

```bash
# 终端 1：仅启动 API 服务
npm run dev:api

# 终端 2：仅启动 Vite 前端
npm run dev:web
```

> 开发代理中的 API 地址固定为 `127.0.0.1:3000`。如果修改了后端 `PORT`，还需同步修改 `vite.config.ts` 中的代理目标。

## 编译构建

执行类型检查并生成生产环境前端产物：

```bash
npm run build
```

该命令依次执行：

1. `tsc`：检查 TypeScript 类型，不生成额外的 JS 文件。
2. `vite build`：压缩、打包并进行依赖分包。

构建产物输出到项目根目录的 `dist/`：

```text
dist/
├── index.html
├── assets/
└── favicon.svg
```

`dist/` 是纯前端静态资源，不包含 Node.js 服务。当前项目未提供 Docker 镜像或 Windows EXE 安装包配置。

### 本地预览构建产物

```bash
npm run preview
```

Vite Preview 默认运行在 <http://127.0.0.1:4173>。该命令仅用于预览前端静态产物，不提供开发环境的 `/api` 代理；需要完整体验 IP 检测等功能时，请使用下面的生产启动方式。

## 生产运行

先完成构建，再启动 Fastify：

```bash
npm run build
npm start
```

生产服务默认地址为 <http://127.0.0.1:3000>。Fastify 会：

- 托管 `dist/` 中的前端静态文件；
- 提供 `/api/*` 和 `/healthz` 接口；
- 对非 API 的前端路由返回 `index.html`，支持 `/editor`、`/json` 等地址直接访问和刷新。

如果尚未生成 `dist/`，服务仍可启动，但访问页面时会提示先执行构建。

### 部署时只安装生产依赖

如需减小服务器上的依赖体积，可在完成构建后执行：

```bash
npm ci --omit=dev
npm start
```

部署运行时至少需要保留：

```text
dist/
server/
package.json
package-lock.json
node_modules/
```

### 使用进程守护

生产环境建议使用 PM2、systemd、Windows 服务或容器编排工具守护 Node.js 进程。例如使用 PM2 时：

```bash
npm install -g pm2
pm2 start server/index.cjs --name toolbox
pm2 save
```

若通过 Nginx、Caddy 等反向代理对外提供访问，应将站点请求转发到 Fastify 的监听地址，并根据代理层级正确设置 `HOST`、`PORT` 和 `TRUST_PROXY`。

## 环境变量

配置通过进程环境变量传入，项目**不会自动读取 `.env` 文件**。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Fastify 监听地址。仅本机访问使用默认值；需要直接对外监听时可设为 `0.0.0.0` |
| `PORT` | `3000` | Fastify 监听端口 |
| `PROXYCHECK_API_KEY` | 无 | proxycheck.io API Key，用于提高查询额度；不要将真实 Key 提交到仓库 |
| `TRUST_PROXY` | `false` | 设为 `true` 时启用 Fastify 的代理信任配置，适用于反向代理部署 |
| `TRUST_CLOUDFLARE_TUNNEL` | `false` | 设为 `true` 时使用 `CF-Connecting-IP` 辅助识别客户端地址，需确保请求来自受信任的 Cloudflare 隧道或代理 |

PowerShell 示例：

```powershell
$env:HOST = "0.0.0.0"
$env:PORT = "3000"
$env:PROXYCHECK_API_KEY = "你的_API_Key"
npm start
```

Linux / macOS 示例：

```bash
HOST=0.0.0.0 PORT=3000 PROXYCHECK_API_KEY=你的_API_Key npm start
```

## 后端接口

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/healthz` | `GET` | 健康检查，返回 `{ "status": "ok", "service": "toolbox" }` |
| `/api/check?ip=<公网IP>` | `GET` | 查询公网 IPv4 或 IPv6；不接受内网、保留或无效地址 |

示例：

```bash
curl "http://127.0.0.1:3000/api/check?ip=8.8.8.8"
```

## 测试

运行 `test/` 下的全部 Node 测试：

```bash
npm test
```

## 常见问题

### 启动后提示“前端尚未构建”

先执行 `npm run build`，再运行 `npm start`。

### 端口被占用

修改 `PORT` 后重新启动。开发模式下如果修改了 API 端口，还需同步调整 `vite.config.ts` 的代理目标。

### IP 检测失败或提示额度已用完

检查服务器外网连接以及 `proxycheck.io`、`ipwho.is` 的可访问性。免费数据源存在频率和额度限制，可配置 `PROXYCHECK_API_KEY` 提升 proxycheck.io 的查询额度。

### 静态托管后刷新子页面返回 404

这是 SPA 路由回退未配置导致的。请将非 `/api` 请求统一回退到 `index.html`；直接使用本项目的 Fastify 生产服务时已内置该处理。
