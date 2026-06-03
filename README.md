# WordFlow

> 一个轻量级单词学习助手，支持 Leitner 分级复习系统。

WordFlow 是一个面向个人自学者和备考学生的单词学习 SPA。前端基于 Vue 3 + Dexie.js (IndexedDB) 构建，纯前端运行，无需后端服务。通过卡片浏览、选择题、拼写三种学习模式，结合 Leitner 间隔重复算法，帮助用户高效记忆单词。

> **架构说明**：MVP 阶段为纯前端应用（IndexedDB 本地存储），`server/` 目录下的 Express.js 后端为未来云同步预留。当前部署只需上传 `index.html` 到 Nginx。

---

## 功能概览

- **词库管理**：创建多个词库，每个词库包含独立的单词集合；支持编辑、删除词库
- **单词条目**：每个单词包含单词原文、释义、词性、音标、例句和笔记字段
- **三种学习模式**：
  - **卡片模式**：正面显示单词/反面显示释义，手动翻转自测，支持"不认识/模糊/认识"三级反馈
  - **选择题模式**：根据释义从 4 个选项中选出正确单词
  - **拼写模式**：看到释义后手动输入单词拼写，训练拼写能力
- **Leitner 分级复习**：单词分为 New/Learning/Reviewing/Known 四个等级，答对升级、答错降级；每日待复习单词按优先级排序展示
- **统计面板**：总学习天数、今日学习量、累计掌握单词数、正确率概览
- **学习日历**：以热力图形式展示每日学习记录
- **全局搜索**：支持按词库、词性、等级筛选的模糊搜索
- **导入/导出**：支持 CSV/JSON 格式导入导出，方便批量管理词库
- **每日复习提醒**：首页顶部显示今日待复习单词数，一键开始复习

---

## 技术栈

| 层级   | 技术                                                                 |
|--------|----------------------------------------------------------------------|
| 前端   | Vue 3 (Composition API + `<script setup>`)                           |
| 路由   | Vue Router 4（动态 import 按需加载）                                 |
| 状态   | Pinia（官方推荐，无 mutation 样板代码）                              |
| 数据层 | Dexie.js（IndexedDB 封装）+ 后端 API 双通道                         |
| 样式   | Tailwind CSS v3（原子化 CSS，响应式设计）                            |
| 图表   | Chart.js + vue-chartjs（日历热力图、统计图表）                       |
| 构建   | Vite 5（极速 HMR、Tree-shaking、按需编译）                           |
| 类型   | TypeScript（数据模型强类型约束）                                     |
| 后端   | Express.js（轻量、与前端同语言）                                     |
| 运行时 | PM2 进程管理，宝塔面板托管                                           |
| 数据库 | MVP: IndexedDB（Dexie.js 封装） → 未来: MySQL                        |

### 架构说明

**MVP 阶段**：纯前端 SPA，所有数据通过 IndexedDB+Dexie.js 存储在浏览器本地。Dexie 提供链式查询、反应式观察和版本迁移，比直接操作 IndexedDB 开发效率高 3-5 倍。

**未来扩展**：如需云同步，追加 Express.js 后端，通过 PM2 托管在宝塔面板。IndexedDB 层可平移到 SQLite/MySQL，数据导出为 CSV/JSON 做备份。

---

## 快速启动

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与运行

```bash
# 克隆项目
git clone <repo-url>
cd wordflow

# 安装前端依赖
npm ci

# 启动开发服务器
npm run dev

# 浏览器访问
# http://localhost:5173/vocab/
```

### 构建生产版本

```bash
npm run build
# 输出目录: dist/
```

构建产物为纯静态文件，可直接部署到 Nginx 或任意静态托管服务。`dist/index.html` 中所有资源引用路径以 `/vocab/` 开头。

---

## 部署指南

### 部署到 Nginx（宝塔面板）

1. **构建项目**：`npm run build`，输出到 `dist/` 目录
2. **上传文件**：将 `dist/` 下所有内容上传到 `/www/wwwroot/shaneyang.top/vocab/`
3. **配置 Nginx**：

```nginx
location /vocab/ {
    alias /www/wwwroot/shaneyang.top/vocab/;
    index index.html;
    try_files $uri $uri/ /vocab/index.html;

    # 静态资源缓存策略
    location ~ /vocab/assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

4. **重载 Nginx**：`nginx -t && systemctl reload nginx`
5. **验证**：访问 `https://shaneyang.top/vocab/`

> 详细部署步骤请参见 `docs/deployment-guide.md`。

### 部署架构

```
用户请求 → HTTPS (Cloudflare / Let's Encrypt SSL)
          → Nginx (端口 443)
            ├── /vocab/           → 静态文件, SPA fallback 到 index.html
            │   └── /vocab/assets/* → 长期缓存 (1年, immutable)
            └── /vocab/api/*      → reverse proxy → 127.0.0.1:3001 (PM2/Express)
                                                      └── MySQL
```

---

## 项目结构

```
wordflow/
├── index.html                 # SPA 入口（MVP 阶段单文件）
├── vite.config.ts             # Vite 构建配置
├── tsconfig.json              # TypeScript 配置
├── package.json               # 依赖管理
├── src/
│   ├── main.ts                # 应用入口
│   ├── App.vue                # 根组件
│   ├── router/
│   │   └── index.ts           # 路由配置
│   ├── stores/
│   │   ├── wordbook.ts        # 词库状态
│   │   ├── study.ts           # 学习状态
│   │   └── stats.ts           # 统计状态
│   ├── composables/
│   │   ├── useLeitner.ts      # Leitner 算法
│   │   ├── useToast.ts        # Toast 通知
│   │   └── useSearch.ts       # 搜索逻辑
│   ├── services/
│   │   └── api.ts             # API 请求封装
│   ├── types/
│   │   └── index.ts           # TypeScript 类型定义
│   ├── components/
│   │   ├── Layout.vue         # 布局组件
│   │   ├── Sidebar.vue        # 侧边栏
│   │   ├── BottomTabs.vue     # 移动端底部导航
│   │   ├── TodayCard.vue      # 今日复习卡片
│   │   ├── StatsGrid.vue      # 统计数据网格
│   │   ├── Calendar.vue       # 学习日历
│   │   ├── FlashCard.vue      # 卡片模式
│   │   ├── QuizMode.vue       # 选择题模式
│   │   └── SpellingMode.vue   # 拼写模式
│   └── views/
│       ├── HomeView.vue       # 首页
│       ├── WordbooksView.vue  # 词库列表
│       ├── StudyView.vue      # 学习页
│       ├── ReviewView.vue     # 复习页
│       ├── StatsView.vue      # 统计页
│       ├── SearchView.vue     # 搜索页
│       └── SettingsView.vue   # 设置页
├── server/                    # 后端（未来阶段）
│   ├── index.js
│   ├── routes/
│   └── models/
└── dist/                      # 构建输出
```

---

## 核心概念

### Leitner 分级系统

| 等级        | 标签        | 说明                         | 答对后    | 答错后    |
|-------------|-------------|------------------------------|-----------|-----------|
| Level 0     | New         | 新单词，首次学习             | → Learning | 保持 New  |
| Level 1     | Learning    | 学习中，1 天后复习           | → Reviewing | → New    |
| Level 2     | Reviewing   | 复习中，3 天后复习           | → Known   | → Learning |
| Level 3     | Known       | 已掌握，7 天后确认           | 保持 Known | → Reviewing |

> 各等级复习间隔可在设置页自定义调整。

### 学习模式对比

| 模式   | 适用场景         | 训练重点         | 交互方式                     |
|--------|------------------|------------------|------------------------------|
| 卡片   | 快速过词初学     | 单词识别         | 点击翻转，三级反馈           |
| 选择题 | 巩固阶段         | 释义→单词关联    | 四选一，即时反馈             |
| 拼写   | 深度记忆         | 拼写能力         | 键盘输入，自动校验           |

---

## API 文档

完整的 API 文档请参见 `docs/api.md`。

核心端点：

| 方法     | 路径                              | 说明           |
|----------|-----------------------------------|----------------|
| `GET`    | `/api/wordbooks`                  | 词库列表       |
| `POST`   | `/api/wordbooks`                  | 创建词库       |
| `PUT`    | `/api/wordbooks/:id`              | 更新词库       |
| `DELETE` | `/api/wordbooks/:id`              | 删除词库       |
| `GET`    | `/api/wordbooks/:id/words`        | 单词列表       |
| `GET`    | `/api/review/today/count`         | 今日复习数     |
| `GET`    | `/api/review/today`               | 复习队列       |
| `POST`   | `/api/review/answer/:wordId`      | 提交答案       |
| `GET`    | `/api/study/session/:wordbookId`  | 学习词列表     |
| `POST`   | `/api/study/session/complete`     | 完成学习会话   |
| `GET`    | `/api/stats/overview`             | 统计数据       |
| `GET`    | `/api/stats/calendar`             | 日历数据       |
| `GET`    | `/api/search`                     | 搜索单词       |

---

## 配置项

设置页可配置以下项目：

| 设置项             | 默认值  | 说明                         |
|--------------------|---------|------------------------------|
| 每日新词上限       | 10      | 每天最多学习的新单词数       |
| 每日学习目标       | 20      | 每日目标复习+新词总数        |
| 默认学习模式       | card    | card / quiz / spelling       |
| Learning 间隔      | 1 天    | Learning 等级复习间隔        |
| Reviewing 间隔     | 3 天    | Reviewing 等级复习间隔       |
| Known 间隔         | 7 天    | Known 等级复习间隔           |

---

## 路线图

- [x] 词库 CRUD
- [x] 三种学习模式
- [x] Leitner 分级复习
- [x] 统计与日历
- [x] 搜索功能
- [ ] 数据导入/导出（CSV/JSON）
- [ ] 云同步功能（Express + MySQL）
- [ ] 用户认证系统
- [ ] 移动端 App（PWA）
- [ ] 间隔提醒（Push Notification）

---

## 许可证

MIT
