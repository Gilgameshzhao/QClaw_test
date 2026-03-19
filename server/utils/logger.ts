/**
 * 日志工具模块
 * 将 Multi-Agent 执行过程记录到日志文件
 */

import * as fs from 'fs'
import * as path from 'path'

// 日志文件路径
const LOG_DIR = path.resolve(process.cwd(), 'logs')
const LOG_FILE = path.join(LOG_DIR, 'agent-execution.log')

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true })
}

/**
 * 格式化时间戳
 */
function timestamp(): string {
  return new Date().toISOString()
}

/**
 * 写入日志
 */
export function log(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', message: string, data?: unknown) {
  const logLine = `[${timestamp()}] [${level}] ${message}${data ? '\n' + JSON.stringify(data, null, 2) : ''}\n`
  
  // 写入文件
  fs.appendFileSync(LOG_FILE, logLine, 'utf-8')
  
  // 同时输出到控制台
  const consoleMsg = `[${level}] ${message}`
  switch (level) {
    case 'ERROR': console.error(consoleMsg, data || ''); break
    case 'WARN':  console.warn(consoleMsg, data || ''); break
    default:      console.log(consoleMsg, data || '')
  }
}

/**
 * 记录 Agent 执行开始
 */
export function logAgentStart(agentName: string, input: unknown) {
  log('INFO', `🚀 Agent 启动: ${agentName}`, { input })
}

/**
 * 记录 Agent 执行完成
 */
export function logAgentComplete(agentName: string, output: unknown, durationMs: number, tokens?: number) {
  log('INFO', `✅ Agent 完成: ${agentName}`, { 
    output, 
    durationMs: `${durationMs}ms`,
    tokensUsed: tokens 
  })
}

/**
 * 记录 Agent 执行失败
 */
export function logAgentError(agentName: string, error: unknown) {
  log('ERROR', `❌ Agent 失败: ${agentName}`, { error: String(error) })
}

/**
 * 记录日程创建成功
 */
export function logScheduleCreated(schedule: unknown) {
  log('INFO', '📅 日程已创建', schedule)
}

/**
 * 记录完整的 Multi-Agent 执行流程
 */
export function logExecutionFlow(data: {
  input: string
  result: unknown
  traces: unknown[]
  durationMs: number
}) {
  const logData = {
    input: data.input,
    result: data.result,
    agentTraces: data.traces,
    totalDurationMs: data.durationMs,
  }
  
  log('INFO', '═'.repeat(60), {})
  log('INFO', '📊 Multi-Agent 执行流程完成', logData)
  log('INFO', '═'.repeat(60), {})
}

/**
 * 清空日志文件（可选，用于测试）
 */
export function clearLog() {
  fs.writeFileSync(LOG_FILE, '', 'utf-8')
}

/**
 * 读取日志内容
 */
export function readLog(): string {
  if (fs.existsSync(LOG_FILE)) {
    return fs.readFileSync(LOG_FILE, 'utf-8')
  }
  return ''
}
