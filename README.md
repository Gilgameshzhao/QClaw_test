# Schedule AI - AI 智能日程管理应用

基于 **Vercel AI SDK** 的 Multi-Agent 系统，实现语音输入自动添加日程。

## 🎯 项目特点

- **Multi-Agent 编排**: Intent → Validator → Schedule 三阶段顺序执行
- **语音输入**: 使用 Web Speech API 实现中文语音识别
- **类型安全**: 全程 TypeScript + Zod Schema 验证
- **详细注释**: 每个关键部分都有学习指南

## 📚 学习 Vercel AI SDK Multi-Agent

本项目是学习 Multi-Agent 编程的完整示例。代码中包含大量注释，重点文件：

### 1. 核心 Agent 文件

| 文件 | 学习重点 |
|------|----------|
| `server/agents/intentAgent.ts` | `generateObject()` + Zod Schema 结构化输出 |
| `server/agents/validatorAgent.ts` | LLM 作为验证器，智能数据校验 |
| `server/agents/scheduleAgent.ts` | `generateText()` 自由文本输出，执行层 Agent |
| `server/agents/orchestrator.ts` | **核心编排器**，Sequential 模式的完整实现 |

### 2. Multi-Agent 编排模式

本项目采用 **Sequential（顺序）** 编排模式：

```
用户语音输入
     ↓
[Intent Agent]      → 分析意图，提取结构化数据
     ↓
[Validator Agent]   → 验证数据合法性，标准化格式
     ↓
[Schedule Agent]    → 写入数据库，返回确认消息
     ↓
用户看到结果
```

### 3. Vercel AI SDK 核心概念

```typescript
// generateObject - 结构化输出
import { generateObject } from 'ai'
import { z } from 'zod'

const { object } = await generateObject({
  model,
  schema: z.object({
    title: z.string(),
    time: z.string(),
  }),
  prompt: '明天三点开会',
})
// object 确定是 { title: string, time: string } 类型！

// generateText - 自由文本输出
import { generateText } from 'ai'

const { text } = await generateText({
  model,
  prompt: '你好',
})
// text 是 string 类型，内容自由
```

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填入你的阿里云百炼 API Key
```

### 3. 运行测试

```bash
npm test
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:5173

## 📁 项目结构

```
schedule-ai/
├── server/
│   ├── agents/
│   │   ├── orchestrator.ts      # 编排器
│   │   ├── intentAgent.ts       # 意图识别
│   │   ├── validatorAgent.ts    # 数据验证
│   │   └── scheduleAgent.ts     # 日程写入
│   ├── config/
│   │   └── model.ts             # 模型配置
│   └── index.ts                 # Express 服务入口
├── src/
│   ├── App.vue                  # Vue 主组件
│   ├── main.ts                  # Vue 入口
│   └── types/
│       └── index.ts             # TypeScript 类型定义
└── *.test.ts                    # 测试文件（50+ 用例）
```

## 🧪 测试用例

项目包含 **50+ 测试用例**，覆盖：

- Intent Agent: 意图识别、信息提取、边界情况
- Validator Agent: 数据验证、警告检测、标准化
- Schedule Agent: CRUD 操作、数据完整性
- Orchestrator: 完整流程、错误处理、Agent 状态追踪

```bash
npm test              # 运行所有测试
npm run test:watch    # 监听模式
npm run test:coverage # 覆盖率报告
```

## 📖 扩展阅读

### Vercel AI SDK 文档
- 官方文档: https://sdk.vercel.ai/docs
- generateObject: https://sdk.vercel.ai/docs/ai-sdk-core/generating-structured-data
- generateText: https://sdk.vercel.ai/docs/ai-sdk-core/generating-text

### Multi-Agent 编排模式
- **Sequential**: A → B → C（本项目使用）
- **Parallel**: 同时执行多个 Agent，汇总结果
- **Loop**: 重复执行直到满足条件
- **Router**: 根据输入路由到不同 Agent

### 更复杂的多 Agent 框架
- LangGraph: https://langchain-ai.github.io/langgraph/
- AutoGen (Microsoft): https://microsoft.github.io/autogen/
- CrewAI: https://www.crewai.com/

## 📱 打包 Android 应用

本项目使用 Capacitor 支持打包为 Android APK：

```bash
npm run build
npx cap add android
npx cap sync
npx cap open android
```

## 📄 License

MIT
