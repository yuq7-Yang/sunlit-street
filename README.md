# 晴空商店街 | Sunlit Street

一款 30° 等距微缩 3D 实景风格的商业街经营模拟游戏。在阳光明媚的海滨小岛上铺设石板步行街，开设街角咖啡馆、手作面包房、和风拉面屋、独立书店、樱花喷泉公园、潮流百货、复古电影院与晴空大钟楼，招募店员、灵活调价、扩建 10×10 商业版图，看着熙攘行人逛街打卡、日进斗金。

## 双形态架构

- **TapTap H5 静态发行版（`h5/` + `vite.h5.config.ts`）**：纯前端零服务器静态构建（`npm run build:h5` 输出至 `h5-dist/`），已接入 TapTap 云存档、排行榜（`名街总资产榜`）与 6 项官方成就，适配移动端安全区与触控操作，零内购，支持 Android / iOS / PC 三端即点即玩。
- **Web 全栈版（`src/app/` + `node:sqlite`）**：Next.js 16 + React 19 + Tailwind CSS 4 + SQLite 完整全栈版，支持游客免登录开街、账号切换、点券订单与 HMAC-SHA256 Webhook 幂等入账、创始人实时营收大盘。

## 快速开始

```bash
npm install

# 启动 Web 全栈开发服务
npm run dev

# 构建并启动 Web 生产服务
npm run build
npm run start

# 构建 TapTap H5 静态发行包（输出到 h5-dist/）
npm run build:h5

# 运行端到端测试
node tests/verify-e2e.mjs
```
