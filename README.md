# 晴空商店街 | Sunlit Street

![晴空商店街主视觉](docs/banner.png)

**《晴空商店街（Sunlit Street）》** 是一款 30° 等距微缩 3D 实景风格的商业街经营模拟游戏，纯玩法免费游玩、无任何充值付费入口。

在阳光明媚的海滨浮岛上，从 6×6 初始街区起步，铺设石板步行街连通巴士站与各家店铺，合理规划街区联动，招募店员防止排队拥挤，根据晴雨与节日灵活调整定价，一步步把街区扩建至 10×10 都会全岛，看着拎着购物袋的镇民沿街逛吃打卡。

![实机运行画面](docs/gameplay.png)

---

## 核心玩法与系统

- **可扩建 10×10 等距岛屿地图**：三阶段版图扩张——`初始街区 (6×6 / 36格)` → `扩建商圈 (8×8 / 64格)` → `都会全岛 (10×10 / 100格)`，支持鼠标拖拽平移、滚轮缩放与移动端单指触控。
- **BFS 步行街连通与实时行人系统**：所有店铺必须与连通「晴空巴士站」的石板步行街相邻才可迎来客流；镇民会沿真实路网寻路漫步、进店消费、拎起购物袋并弹出气泡反馈。
- **5 种街区联动加成**：
  - `文艺街区 (+25%)`：街角咖啡馆 ↔ 独立书店
  - `美食一条街 (+25%)`：和风拉面屋 ↔ 手作面包房 / 街角咖啡馆
  - `潮流商圈 (+25%)`：潮流百货 ↔ 复古电影院 / 街角咖啡馆
  - `花园旺铺 (+20%)`：樱花喷泉公园四周店铺
  - `钟楼地标 (+35%)`：晴空大钟楼四周店铺（并额外引流 +16 游客）
- **店员排班与三档定价**：每家营业店铺可扩编至 3 名店员提升接待上限；支持 `亲民平价`、`标准定价`、`精品高价` 三档策略。
- **动态天气、街区见闻与免费庆典阁**：内置 5 种天气（晴空微风、周末市集、午后小雨、樱花美食节、假日购物潮）、随机事件二选一；每日结算与街区目标自动获赠免费「庆典券」，可用于燃放晴空烟花祭（游客 ×1.85）、特许扩地、解锁晴空大钟楼与 3 款天色光影主题。

---

## 账号登录与严格存档隔离

- **TapTap 官方一键登录**：
  - 客户端通过 [src/lib/taptap-bridge.ts](src/lib/taptap-bridge.ts) 调用 TapTap 官方 `tap.checkSession()` / `tap.login()` 获取临时登录凭证 `code`（并在已授权时读取 TapTap 昵称与头像）。
  - 服务端 [src/app/api/auth/taptap/route.ts](src/app/api/auth/taptap/route.ts) 对接 TapTap 官方 `auth.code2Session` 接口换取持久化 `openid`，签发 HTTP-only 会话 Cookie（严格遵守安全规范，`session_key` 永不下发至客户端）。
- **严格按账号隔离数据**：
  - **H5 客户端侧**：每个账号使用独立命名空间 `sunlit_street_save_v2::<accountId>` 与 `sunlit_street_ach_v2::<accountId>`，切换账号或退出登录时同步重置云存档 UUID 与成就缓存，绝不串档。
  - **服务端 SQLite 侧**：每个 TapTap `openid`、注册账号或游客账号均独立绑定各自唯一的 `users` 与 `towns` 记录，街区布局、资金、庆典券、成就与账本完全隔离。
- **TapTap 平台能力集成**：同时接入 **TapTap 云存档**（60 秒节流 + 防空档覆盖）、**公开排行榜（名街总资产榜）** 与 **6 项官方成就**，在普通浏览器环境自动无感降级为本地多槽独立存档。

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

## 目录结构

```text
.
├── docs/                          # README 展示主视觉海报与实机截图
├── h5/                            # TapTap H5 纯静态发行版（零服务器可运行）
│   ├── index.html                 # 含安全区 viewport 配置的 H5 入口
│   ├── h5.css                     # 全屏 100dvh 与安全区样式
│   ├── main.tsx                   # H5 React 挂载入口
│   └── H5GameApp.tsx              # H5 主界面（TapTap 一键登录 / 账号隔离 / 云存档 / 榜单 / 成就）
├── public/town/                   # 9 座 512×512 透明底 3D 等距建筑模型 PNG
├── src/
│   ├── app/
│   │   ├── page.tsx               # Web 全栈版入口（免登录直入 + 账号隔离切换）
│   │   └── api/
│   │       ├── auth/              # taptap (code2Session) / guest / register / login / logout
│   │       └── game/              # state / action
│   ├── components/
│   │   ├── SunlitTownCanvas.tsx   # 核心 10×10 3D 岛屿与行人 Canvas 引擎
│   │   ├── TownThumbIcon.tsx      # 建筑栏 3D 缩略图组件
│   │   ├── GameWorkspace.tsx      # Web 版游戏主界面（无充值）
│   │   ├── TownStoreModal.tsx     # 免费庆典阁（烟花祭 / 钟楼 / 天色主题）
│   │   └── AccountModal.tsx       # TapTap 官方一键登录与独立账号切换
│   └── lib/
│       ├── game-config.ts         # 全量建筑、天气、扩地、联动与里程碑配置
│       ├── game-engine.ts         # 服务端 SQLite 经营模拟引擎
│       ├── local-game-engine.ts   # 纯前端 H5 经营模拟引擎
│       ├── town-renderer.ts       # 石板路、草地、环岛绿树与行人绘制
│       ├── taptap-bridge.ts       # TapTap 一键登录 / 账号隔离 / 云存档 / 榜单 / 成就桥接
│       ├── taptap-constants.js    # taptap-cli 导出的真实榜单与成就 ID
│       └── db.ts / auth.ts / sfx.ts
├── tests/
│   └── verify-e2e.mjs             # 7 项核心玩法与账号隔离端到端测试
├── vite.h5.config.ts              # TapTap H5 静态构建配置（输出至 h5-dist/）
└── next.config.ts                 # Next.js 16 配置
```

---

## 环境要求与快速开始

### 环境要求
- **Node.js 22.12+ 或 24+**（Web 服务端使用 Node 原生 `node:sqlite`）
- **npm 10+**

### 安装依赖与启动

```bash
npm install

# 启动 Web 开发服务
npm run dev

# 生产构建并启动 Web 服务
npm run build
npm run start

# 构建 TapTap H5 纯静态发行包（输出到 h5-dist/）
npm run build:h5
```

### 环境变量（对接 TapTap 服务端 `code2Session` 时配置）

| 变量名 | 说明 |
| --- | --- |
| `TAPTAP_MINIAPP_ID` | TapTap 小游戏 / H5 的 MiniApp ID（供 `/api/auth/taptap` 调用 `jscode2session`） |
| `TAPTAP_MINIAPP_SECRET` | TapTap 小游戏密钥（仅保存在服务端，切勿暴露至前端） |
| `VITE_TAPTAP_AUTH_ENDPOINT` | 可选，H5 构建时注入自定义 `code2Session` 后端地址（如 `https://your-domain/api/auth/taptap`） |
| `COOKIE_SECURE` | HTTPS 线上部署时设为 `true` 以启用 Secure Cookie |

---

## 代码检查、测试与 TapTap 发布

```bash
# ESLint 检查
npm run lint

# 启动生产服务后运行 7 项端到端测试（含多账号严格数据隔离校验）
TEST_BASE_URL=http://127.0.0.1:3000 node tests/verify-e2e.mjs

# 本地无头预览检查 H5 包体
taptap-cli development preview start h5-dist --mode web --headless --orientation landscape --json

# 上传 H5 横屏包体到 TapTap 开发者中心
taptap-cli upload-h5-package h5-dist --dev-id <developerId> --app-id <appId> --screen-orientation 0 --yes --json
```
