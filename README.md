# 晴空商店街 | Sunlit Street

![晴空商店街主视觉](docs/banner.png)

**《晴空商店街（Sunlit Street）》** 是一款 30° 等距微缩 3D 实景风格的商业街经营模拟游戏。

在阳光明媚的海滨浮岛上，你需要从 6×6 的初始街区起步，铺设石板步行街连通巴士站与各家店铺，合理规划街区联动，招募店员防止排队拥挤，根据晴雨与节日灵活调整定价，一步步把街区扩建至 10×10 都会全岛，看着拎着购物袋的镇民沿街逛吃打卡。

![实机运行画面](docs/gameplay.png)

---

## 核心玩法与系统

- **可扩建 10×10 等距岛屿地图**：支持三阶段版图扩张——`初始街区 (6×6 / 36格)` → `扩建商圈 (8×8 / 64格)` → `都会全岛 (10×10 / 100格)`，支持鼠标拖拽平移、滚轮缩放与移动端单指触控。
- **BFS 步行街连通与实时行人系统**：所有店铺必须与连通「晴空巴士站」的石板步行街相邻才可迎来客流；镇民会沿真实路网寻路漫步、进店消费、拎起牛皮纸购物袋并弹出气泡反馈。
- **5 种街区联动加成**：
  - `文艺街区 (+25%)`：街角咖啡馆 ↔ 独立书店
  - `美食一条街 (+25%)`：和风拉面屋 ↔ 手作面包房 / 街角咖啡馆
  - `潮流商圈 (+25%)`：潮流百货 ↔ 复古电影院 / 街角咖啡馆
  - `花园旺铺 (+20%)`：樱花喷泉公园四周店铺
  - `钟楼地标 (+35%)`：晴空大钟楼四周店铺（并额外引流 +16 游客）
- **店员排班与三档定价**：每家营业店铺可扩编至 3 名店员以提升日接待上限，避免热门天气或烟花祭期间排队流失；支持 `亲民平价 (-15% 单价 / +25% 客流 / 涨口碑)`、`标准定价`、`精品高价 (+32% 单价)` 三档策略。
- **动态天气、日常事件与街区庆典**：内置 5 种天气（晴空微风、周末市集、午后小雨、樱花美食节、假日购物潮）、随机街区见闻二选一、晴空烟花祭（当日游客 ×1.85）以及 3 款天色光影主题（晴空初夏、橘子海黄昏、春日樱花季）。

---

## 建筑一览

| 建筑 | 分类 | 建造成本 | 日租 | 基础客单 | 说明与联动 |
| --- | --- | ---: | ---: | ---: | --- |
| 石板步行街 (`road`) | 道路 | ¥60 | ¥0 | — | 连通巴士站与店铺，支持连续铺路 |
| 晴空巴士站 (`station`) | 道路 | 初始自带 | ¥0 | — | 客流入口（基础引流 18 人，不可拆除） |
| 街角咖啡馆 (`cafe`) | 餐饮 | ¥650 | ¥55 | ¥38 | 邻书店触发文艺街区 +25%，邻公园 +20% |
| 手作面包房 (`bakery`) | 餐饮 | ¥750 | ¥65 | ¥46 | 邻拉面屋触发美食一条街 +25% |
| 和风拉面屋 (`ramen`) | 餐饮 | ¥980 | ¥85 | ¥60 | 邻面包房/咖啡馆 +25%，美食节 +40% |
| 独立书店 (`bookstore`) | 零售 | ¥1,200 | ¥95 | ¥76 | 邻咖啡馆 +25%，午后小雨 +35% |
| 樱花喷泉公园 (`park`) | 景观 | ¥600 | ¥35 | — | 四周店铺 +20% 营收，持续提升口碑 |
| 潮流百货 (`boutique`) | 零售 | ¥2,200 | ¥175 | ¥132 | 邻影院/咖啡馆 +25%，购物潮 +40% |
| 复古电影院 (`cinema`) | 休闲 | ¥3,200 | ¥235 | ¥188 | 邻百货/公园 +25%，雨天/购物潮爆发 |
| 晴空钟楼地标 (`monument`) | 景观 | 庆典解锁 | ¥0 | — | 免租金，四周店铺 +35%，额外引流 16 人 |

---

## 双形态发行架构

本仓库同时维护一套共享核心玩法与 3D 美术资源的两种发行形态：

### 1. TapTap H5 纯静态发行版（`h5/` → `h5-dist/`）
- 使用 Vite 8 打包为纯静态目录（根下含 `index.html` 与相对路径 `./town/*.png` 资源），**无需自建服务器**，适配 TapTap Android / iOS / PC 三端即点即玩。
- 严格遵循无版号合规规范：**去除真实付费内购**，点券改为「庆典券」，通过每日营业结算、街区目标与事件免费获得。
- 通过 [src/lib/taptap-bridge.ts](src/lib/taptap-bridge.ts) 接入 TapTap 平台三大原生能力，并在普通浏览器中自动无感降级：
  - **云存档**：`tap.getCloudSaveManager()` + `tap.getFileSystemManager()`（60 秒上传节流、单飞锁防并发、防空云档覆盖本地进度）
  - **排行榜**：`tap.getLeaderboardManager()` 接入公开榜「名街总资产榜」
  - **成就系统**：`tap.createAchievementManager()` 接入 6 项官方成就（初露锋芒、招募帮手、首日开业、商圈扩建、都会全岛、日进斗金）
- 移动端支持 `100dvh` 全屏画布、CSS `env(safe-area-inset-*)` 安全区避让及单指拖拽/点选。

### 2. Web 全栈商业化版（`src/app/` + `node:sqlite`）
- 基于 **Next.js 16 (App Router / Turbopack) + React 19 + Tailwind CSS 4 + Node 内置 `node:sqlite`**。
- **游客免登录直入**：首次访问自动创建带自然中文街名的游客存档，支持随时注册/登录永久存档或一键切换「创始人演示账号」。
- **完整按量付费闭环**：内置 `credit_packages`、`orders`、`credit_ledger` SQLite 事务表，支持下单、HMAC-SHA256 签名 Webhook 校验与幂等入账（重放不重复发券）。
- **创始人实时营收大盘**：管理员账号可直接打开营收统计面板，实时聚合展示 GMV、付费用户数与转化率、ARPU、各 SKU 营收分布、点券消耗热点与订单流水。

---

## 技术栈

- **前端渲染**：React 19、TypeScript 5、HTML5 Canvas 2D（30° 等距深度排序渲染、微烟/樱花粒子、Web Audio 合成音效）、Tailwind CSS 4、Lucide Icons
- **Web 全栈**：Next.js 16.5、Node.js 原生 `node:sqlite`（WAL 模式 + 事务封装）、`node:crypto`（`scrypt` 密码哈希 + HMAC-SHA256 签名校验）
- **H5 静态构建**：Vite 8、`@vitejs/plugin-react`、`@tailwindcss/vite`

---

## 目录结构

```text
.
├── docs/                          # README 展示用宣传图与实机截图
├── h5/                            # TapTap H5 纯静态版入口与界面
│   ├── index.html                 # 含安全区 viewport 配置的 H5 入口页
│   ├── h5.css                     # 全屏 100dvh 与安全区样式
│   ├── main.tsx                   # H5 React 挂载入口
│   └── H5GameApp.tsx              # 无内购合规版主界面（接入 TapTap 云存档/榜单/成就）
├── public/town/                   # 9 座 512×512 透明底 3D 等距建筑模型 PNG
├── src/
│   ├── app/
│   │   ├── page.tsx               # Web 全栈版入口（免登录自动开街）
│   │   └── api/
│   │       ├── auth/              # guest / register / login / logout
│   │       ├── game/              # state / action
│   │       ├── billing/           # checkout / webhook（HMAC 签名幂等入账）
│   │       └── admin/metrics/     # 创始人营收大盘聚合接口
│   ├── components/
│   │   ├── SunlitTownCanvas.tsx   # 核心 10×10 3D 岛屿与行人 Canvas 引擎
│   │   ├── TownThumbIcon.tsx      # 建筑栏 3D 缩略图组件
│   │   ├── GameWorkspace.tsx      # Web 全栈版游戏主 HUD 与交互面板
│   │   ├── TownStoreModal.tsx     # 庆典商城与点券充值面板
│   │   ├── AccountModal.tsx       # 存档切换、注册登录与创始人入口
│   │   └── RevenueDashboardModal.tsx # 创始人实时商业营收大盘
│   └── lib/
│       ├── game-config.ts         # 全量建筑、天气、扩地、联动与里程碑配置
│       ├── game-engine.ts         # 服务端 SQLite 经营模拟引擎
│       ├── local-game-engine.ts   # 纯前端 H5 经营模拟引擎
│       ├── town-renderer.ts       # 石板路、草地、环岛绿树与行人绘制
│       ├── taptap-bridge.ts       # TapTap 云存档 / 排行榜 / 成就薄桥接层
│       ├── taptap-constants.js    # taptap-cli 导出的真实榜单与成就 ID
│       ├── db.ts / auth.ts / payment.ts / sfx.ts
├── tests/
│   └── verify-e2e.mjs             # 7 项核心业务与支付闭环端到端测试
├── vite.h5.config.ts              # TapTap H5 静态构建配置（输出至 h5-dist/）
└── next.config.ts                 # Next.js 16 配置
```

---

## 环境要求与快速开始

### 环境要求
- **Node.js 22.12+ 或 24+**（Web 全栈版使用 Node 内置 `node:sqlite` 模块）
- **npm 10+**

### 安装依赖

```bash
npm install
```

### 运行 Web 全栈版

```bash
# 开发模式
npm run dev

# 生产构建并启动（默认 3000 端口，可用 -p 指定端口）
npm run build
npm run start
```

访问 `http://localhost:3000` 即可免登录直接开始经营。

> **内置创始人演示账号**（可在右上角账号弹窗一键切换，用于查看「营收大盘」）：
> - 邮箱：`founder@aetherport.io`
> - 密码：`admin123`

### 环境变量（Web 全栈版生产部署可选）

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `PAYMENT_WEBHOOK_SECRET` | `aetherport_dev_webhook_secret_replace_in_prod` | `/api/billing/webhook` 的 HMAC-SHA256 签名密钥，线上务必替换 |
| `COOKIE_SECURE` | `false` | 使用 HTTPS 线上部署时设为 `true` 以启用 Secure Cookie |

---

## 构建 TapTap H5 静态发行包

```bash
npm run build:h5
```

构建产物输出至 `h5-dist/`（总包体约 3 MB），包含 `index.html`、`assets/` 与 `town/` 下全部 9 张 3D 建筑图。可直接用任意静态服务器预览，或使用 `taptap-cli` 上传发布：

```bash
# 本地无头预览检查与截图
taptap-cli development preview start h5-dist --mode web --headless --orientation landscape --json

# 上传 H5 横屏包体到 TapTap 开发者中心
taptap-cli upload-h5-package h5-dist --dev-id <developerId> --app-id <appId> --screen-orientation 0 --yes --json
```

---

## 代码检查与端到端测试

```bash
# ESLint 检查
npm run lint

# 启动生产服务后运行 7 项全链路 E2E 测试
# 覆盖：游客免登录开街、BFS 道路连通与街区联动、招店员与调价、点券服务、
#      日结与事件、下单 + HMAC Webhook 验签与重放幂等、创始人营收大盘
TEST_BASE_URL=http://127.0.0.1:3000 node tests/verify-e2e.mjs
```

---

## Web 全栈版 API 一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/game/state` | 获取当前玩家街区快照、名街榜、账本与点券套餐 |
| `POST` | `/api/game/action` | 执行建造、升级、拆除、招店员、调价、扩地、烟花祭、日结、事件决策等 |
| `POST` | `/api/auth/guest` | 零门槛创建/复用游客街区并签发会话 Cookie |
| `POST` | `/api/auth/register` | 注册正式账号并开街 |
| `POST` | `/api/auth/login` | 登录已有账号或创始人演示账号 |
| `POST` | `/api/auth/logout` | 退出当前登录会话 |
| `POST` | `/api/billing/checkout` | 创建点券充值订单并返回沙盒确认凭证 |
| `POST` | `/api/billing/webhook` | 校验 `x-aether-signature`（HMAC-SHA256）并幂等入账 |
| `GET` | `/api/admin/metrics` | 管理员实时商业营收大盘聚合数据 |
