# AI Radar — AI 资讯聚合应用设计文档

**日期：** 2026-06-02
**状态：** 已批准，待实施
**定位：** 个人使用的 AI 最新资讯聚合 Web 应用

---

## 1. 概述

一个供个人使用的 AI 资讯聚合站，自动抓取多渠道 AI 资讯，用 LLM 生成中文摘要、自动打标分类，并每日生成一份汇总简报。最终部署到阿里云服务器。

**技术栈：** Next.js (App Router) + Tailwind CSS + TypeScript + PostgreSQL (Prisma) + node-cron + DeepSeek API + Vitest / Playwright。

**架构选型：** 方案 A — Next.js 全栈单体。单进程、单代码库，运维成本最低，契合「个人使用 + 阿里云单机部署」定位。

---

## 2. 整体架构与项目结构

Next.js 单体应用（pm2 常驻），包含四个协作部分：
- **前端页面**（App Router，RSC + Tailwind）
- **Route Handlers**（`/api/*`）
- **node-cron 定时调度器**（在 `instrumentation.ts` 注册）
- **Service 层**（抓取 / AI / 查询业务逻辑）→ Prisma ORM → PostgreSQL

外部依赖：PostgreSQL（数据存储）、DeepSeek API（AI 处理）。

### 目录结构

```
src/
├── app/
│   ├── page.tsx              # 信息流首页
│   ├── digest/page.tsx       # 每日简报页
│   ├── sources/page.tsx      # 订阅源管理页
│   └── api/
│       ├── items/route.ts    # 资讯列表查询（分页/筛选）
│       ├── digest/route.ts   # 简报查询
│       └── cron/route.ts     # 手动触发抓取（调试用）
├── lib/
│   ├── db.ts                 # Prisma 单例
│   ├── deepseek.ts           # DeepSeek API 封装（openai SDK 指向 DeepSeek endpoint）
│   └── env.ts                # 环境变量校验（zod）
├── features/
│   ├── fetchers/             # 各来源抓取器（统一 Fetcher 接口 + 实现）
│   │   ├── types.ts
│   │   ├── rss.ts
│   │   ├── github-trending.ts
│   │   ├── hackernews.ts
│   │   └── reddit.ts
│   ├── ai/                   # AI 处理（摘要/打标/简报）
│   │   ├── process.ts        # 摘要 + 打标（合并一次调用）
│   │   └── digest.ts         # 每日简报生成
│   └── pipeline/             # 抓取→去重→AI→入库 编排
│       └── run.ts
├── components/               # UI 组件
└── instrumentation.ts        # node-cron 注册入口
prisma/
└── schema.prisma
```

**核心约定：** 每个抓取来源实现统一的 `Fetcher` 接口，新增来源只需加一个文件 + 注册（开闭原则）。

---

## 3. 数据模型（Prisma Schema）

```prisma
model Source {
  id        String   @id @default(cuid())
  type      SourceType            // RSS | GITHUB_TRENDING | HACKERNEWS | REDDIT
  name      String                // 显示名，如 "OpenAI Blog"
  url       String?               // RSS feed 地址；聚合源可空
  config    Json?                 // 来源特定配置（GitHub 语言、Reddit subreddit 等）
  enabled   Boolean  @default(true)
  lastFetchedAt DateTime?
  lastError     String?
  items     Item[]
  createdAt DateTime @default(now())
}

model Item {
  id          String   @id @default(cuid())
  sourceId    String
  source      Source   @relation(fields: [sourceId], references: [id], onDelete: Cascade)

  title       String
  url         String
  author      String?
  rawContent  String?  @db.Text
  publishedAt DateTime?
  dedupeKey   String   @unique      // URL 归一化后的 hash

  summary     String?  @db.Text     // 中文摘要
  tags        Tag[]
  aiStatus    AIStatus @default(PENDING)
  aiError     String?

  isRead      Boolean  @default(false)
  isStarred   Boolean  @default(false)

  score       Int?                  // 热度分（HN points / GitHub stars 等）
  fetchedAt   DateTime @default(now())

  @@index([publishedAt])
  @@index([sourceId, aiStatus])
}

model Tag {
  id    String @id @default(cuid())
  name  String @unique
  items Item[]
}

model Digest {
  id        String   @id @default(cuid())
  date      DateTime @unique @db.Date
  content   String   @db.Text          // Markdown 正文
  itemCount Int
  createdAt DateTime @default(now())
}

enum SourceType { RSS GITHUB_TRENDING HACKERNEWS REDDIT }
enum AIStatus   { PENDING DONE FAILED }
```

**关键设计点：**
- **`dedupeKey` 唯一约束：** 抓取时 URL 归一化（去 utm/fragment）算 hash，靠数据库唯一约束 + `skipDuplicates` 防重复。
- **`aiStatus` 状态机：** 抓取与 AI 处理解耦——先快速入库（PENDING），AI 异步补 summary/tags（DONE/FAILED）。AI 故障不影响资讯展示。
- **`lastError` / `aiError`：** 来源和条目各记录最近错误，不静默吞错。
- **用户状态内嵌 Item：** 单用户场景，`isRead`/`isStarred` 直接放 Item，未来扩多用户再抽关联表（YAGNI）。

---

## 4. 抓取 + AI 流水线

node-cron 定时触发，分两个解耦阶段。

### 阶段 1：抓取入库（每 30 分钟）
1. 读取所有 `enabled` 的 Source
2. 并发调用各 Fetcher（带超时 + 错误隔离）
3. 归一化 URL → 算 dedupeKey
4. `createMany({ skipDuplicates: true })` 入库，新条目 `aiStatus=PENDING`
5. 更新 `Source.lastFetchedAt` / `lastError`

### 阶段 2：AI 处理
1. 取出 `aiStatus=PENDING` 的条目（限批量，如 20 条）
2. 逐条调用 DeepSeek：**摘要 + 打标合并为一次调用**（结构化输出）
3. 写回 summary / tags，`aiStatus=DONE`
4. 失败标 FAILED + aiError，下轮自动重试（有上限）

### Fetcher 统一接口

```typescript
export interface RawItem {
  title: string
  url: string
  author?: string
  rawContent?: string
  publishedAt?: Date
  score?: number
}

export interface Fetcher {
  type: SourceType
  fetch(source: Source): Promise<RawItem[]>
}
```

- **rss.ts：** `rss-parser` 解析 feed
- **github-trending.ts：** 抓 `github.com/trending` 页面（按 `config.language` 过滤），stars → score
- **hackernews.ts：** 官方 Firebase API（topstories + item），免 key，过滤 AI 关键词
- **reddit.ts：** 公开 JSON 端点 `reddit.com/r/{sub}/hot.json`（subreddit 由 config 指定）

每个 Fetcher 独立 try/catch，单源失败不影响其他源。

### AI 处理（统一使用 DeepSeek）

- **模型：** 统一使用 DeepSeek（`deepseek-chat`），通过 OpenAI 兼容接口调用（openai SDK 指向 DeepSeek endpoint）。摘要打标与每日简报均用同一模型。
- **上下文缓存：** DeepSeek 自带自动硬盘上下文缓存，固定的系统提示词（标签体系 + 输出格式）命中重复前缀自动降费，无需手动配置。
- **摘要 + 打标合并调用：** 一次调用返回 `{ summary: string, tags: string[] }`。summary 为 2-3 句中文摘要。
- **受控标签集：** tags 从预定义清单中选（LLM / 多模态 / Agent / 推理 / 开源 / 芯片 / 产品 / 安全 等），避免同义标签泛滥，保证筛选可用。
- **批量限流：** 每轮最多处理 N 条，并发度受控（如 3），避免 rate limit。
- **幂等重试：** FAILED 条目下一轮自动重新进入 PENDING 队列。
- **输出校验：** DeepSeek 返回用 zod 校验，结构不符走 FAILED。

### 每日简报（独立 cron，每天 08:00）

1. 取过去 24h 内 `aiStatus=DONE` 的条目（按 score/标签排序取 Top N）
2. 一次性喂给 DeepSeek → 生成 Markdown 简报
3. 存入 Digest 表（date 唯一，重跑覆盖）

简报按主题分组（🔥 重点 / 📦 开源 / 📄 研究），每条带原文链接。

---

## 5. 前端页面设计

### 设计基调（无 AI 味）

走 **editorial（编辑/杂志）风格**，核心是克制：
- **排版驱动：** 强字号对比、克制配色、留白呼吸感，内容是主角
- **配色：** 暖中性底色（近白非纯白）+ 一个克制强调色，**不用渐变**；明亮清爽为主 + 支持深色模式切换
- **网格：** 信息流用非对称/bento 式布局，避免等宽卡片墙
- **微交互：** hover、已读态、收藏的细腻过渡，不花哨
- **实现时由 `frontend-design` + `design-taste-frontend` skill 的 anti-slop 标准把关**

### 三个核心页面

**① 信息流首页 `/`**
- 顶部极简栏：应用名（暂用 "AI Radar"）+ 分段（全部 / 未读 / 收藏）+ 搜索
- 横向标签筛选条
- 列表流卡片：标题 / AI 中文摘要 / 标签 / 来源 / 热度 / 时间
- 已读自动淡化；点击外链新标签打开并标记已读

**② 每日简报 `/digest`**
- Markdown 渲染的文章页，按「🔥重点 / 📦开源 / 📄研究」分组
- 顶部日期切换，可翻历史简报
- newsletter / 杂志式阅读体验，宽松行距舒适字号

**③ 订阅源管理 `/sources`**
- 列出所有 Source：名称 / 类型 / 开关 / 最近抓取时间 / 最近错误
- 增删源、启用禁用、手动「立即抓取」按钮（调 `/api/cron`）
- 错误态明显标红

**响应式：** 桌面优先，单列流式天然适配手机。

**范围说明：** 收藏功能靠首页「收藏」分段满足，不单开收藏页（YAGNI）。

---

## 6. 错误处理与可靠性

- **抓取层错误隔离：** 每个 Fetcher 独立 try/catch + 超时（10s），单源失败不拖垮整轮；失败写 `Source.lastError`；网络抖动有限次指数退避重试（最多 2 次）。
- **AI 层状态机兜底：** DeepSeek 失败 → 条目 `aiStatus=FAILED` + aiError，资讯本身照常展示；FAILED 下轮重试（有上限）；返回结构用 zod 校验。
- **数据层去重一致性：** `dedupeKey` 唯一约束 + `skipDuplicates`；URL 归一化保证同文不同链也能去重。
- **边界校验：** 所有外部数据入库前用 zod 校验，脏数据 fail fast；环境变量启动时 zod 校验，缺失直接退出。
- **API 统一响应信封：** `{ success, data, error, meta? }`；前端失败友好提示，不暴露内部细节。
- **Cron 健壮性：** 单例锁防重叠；每轮记录开始/结束日志。

---

## 7. 测试策略

遵循 TDD + 80% 覆盖目标，对个人项目务实分配。

- **单元测试（Vitest）：** URL 归一化/dedupeKey 生成（纯函数重点）；各 Fetcher 解析逻辑（本地 fixture，不联网）；DeepSeek 响应 zod 校验与解析；API 响应信封封装。
- **集成测试（Vitest）：** Pipeline 编排（mock fetcher + DeepSeek，验证状态流转与去重）；API Route Handlers（独立测试数据库，测前 migrate 测后清理）。
- **E2E（Playwright，仅关键路径）：** 首页加载 → 标签筛选 → 标记已读/收藏；简报页渲染。
- **不测：** 真实外部 API 联网测试（用 fixture+mock 替代）；UI 样式快照。
- **工具链：** Vitest、Playwright、@faker-js/faker、fixture 存真实抓取样本。

---

## 附：待实施确认项

- 应用名 "AI Radar" 为占位，可后续调整
- 抓取频率默认：资讯每 30 分钟、简报每天 08:00
- 摘要语言：中文
- AI 模型：统一 DeepSeek（deepseek-chat）
- 部署目标：阿里云服务器（pm2 常驻）
