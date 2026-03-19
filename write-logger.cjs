const fs = require('fs');

const content = `/**
 * 日志工具模块
 */
import * as fs from 'fs'
import * as path from 'path'

const LOG_DIR = path.resolve(process.cwd(), 'logs')
const LOG_FILE = path.join(LOG_DIR, 'agent-execution.log')

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true })
}

function timestamp(): string {
  return new Date().toISOString()
}

export function log(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', message: string, data?: unknown) {
  const logLine = \`[\${timestamp()}] [\${level}] \${message}\${data ? '\\n' + JSON.stringify(data, null, 2) : ''}\\n\`
  fs.appendFileSync(LOG_FILE, logLine, 'utf-8')
  const consoleMsg = \`[\${level}] \${message}\`
  switch (level) {
    case 'ERROR': console.error(consoleMsg, data || ''); break
    case 'WARN':  console.warn(consoleMsg, data || ''); break
    default:      console.log(consoleMsg, data || '')
  }
}

export function logAgentStart(agentName: string, input: unknown) {
  log('INFO', \`Agent 启动: \${agentName}\`, { input })
}

export function logAgentComplete(agentName: string, output: unknown, durationMs: number, tokens?: number) {
  log('INFO', \`Agent 完成: \${agentName}\`, { output, durationMs: \`\${durationMs}ms\`, tokensUsed: tokens })
}

export function logAgentError(agentName: string, error: unknown) {
  log('ERROR', \`Agent 失败: \${agentName}\`, { error: String(error) })
}

export function logScheduleCreated(schedule: unknown) {
  log('INFO', '日程已创建', schedule)
}

export function logExecutionFlow(data: { input: string; result: unknown; traces: unknown[]; durationMs: number }) {
  log('INFO', 'Multi-Agent 执行流程完成', { input: data.input, result: data.result, agentTraces: data.traces, totalDurationMs: data.durationMs })
}

export function clearLog() {
  fs.writeFileSync(LOG_FILE, '', 'utf-8')
}

export function readLog(): string {
  if (fs.existsSync(LOG_FILE)) {
    return fs.readFileSync(LOG_FILE, 'utf-8')
  }
  return ''
}
`;

fs.writeFileSync('server/utils/logger.ts', content, 'utf-8');
console.log('logger.ts written successfully');
