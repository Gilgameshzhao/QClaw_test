/**
 * Express 服务器入口
 *
 * 本项目采用前后端分离架构：
 * - 前端: Vue 3 + Vite (端口 5173)
 * - 后端: Express + Vercel AI SDK (端口 3001)
 *
 * 开发时用 concurrently 并行启动两个服务
 */

import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { processUserInput } from './agents/orchestrator.js'
import { getAllSchedules, deleteSchedule } from './agents/scheduleAgent.js'

// 加载环境变量
dotenv.config()

const app = express()
const PORT = process.env.SERVER_PORT || 3001

// 中间件
app.use(cors())
app.use(express.json())

// ============================================================
// API 路由
// ============================================================

/**
 * POST /api/voice/process
 * 处理语音输入
 *
 * 请求体: { transcript: string }
 * 响应: { result: OrchestratorResult, agentStatuses: AgentStatus[] }
 *
 * 这是整个应用的核心 API，调用 Multi-Agent 系统处理用户输入
 */
app.post('/api/voice/process', async (req, res) => {
  try {
    const { transcript } = req.body

    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({
        error: '请提供 transcript 字段（语音识别后的文字）'
      })
    }

    console.log('\n========== 收到新请求 ==========')
    console.log('用户输入:', transcript)

    // 调用 Orchestrator 处理输入
    const { result, agentStatuses } = await processUserInput(transcript)

    res.json({ result, agentStatuses })
  } catch (error) {
    console.error('处理请求时出错:', error)
    res.status(500).json({
      error: error instanceof Error ? error.message : '服务器内部错误'
    })
  }
})

/**
 * GET /api/schedules
 * 获取所有日程
 */
app.get('/api/schedules', (_req, res) => {
  const schedules = getAllSchedules()
  res.json({ schedules })
})

/**
 * DELETE /api/schedules/:id
 * 删除指定日程
 */
app.delete('/api/schedules/:id', (req, res) => {
  const { id } = req.params
  const success = deleteSchedule(id)

  if (success) {
    res.json({ success: true, message: '日程已删除' })
  } else {
    res.status(404).json({ success: false, message: '日程不存在' })
  }
})

/**
 * GET /api/health
 * 健康检查
 */
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ============================================================
// 启动服务器
// ============================================================

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🎉 Schedule AI Server 运行中                            ║
║                                                           ║
║   📍 地址: http://localhost:${PORT}                        ║
║   📖 API 文档:                                            ║
║   - POST /api/voice/process  处理语音输入                  ║
║   - GET  /api/schedules       获取所有日程                  ║
║   - DELETE /api/schedules/:id 删除日程                     ║
║   - GET  /api/health          健康检查                     ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `)
})

export default app
