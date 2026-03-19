/**
 * ============================================================
 * Schedule Agent - 日程写入 Agent
 * ============================================================
 *
 * 【学习重点】这个 Agent 展示了 Vercel AI SDK 的另一种用法：
 * generateText() vs generateObject() 的选择
 *
 * - generateText(): 当你只需要 LLM 的自由文本回复时
 * - generateObject(): 当你需要结构化 JSON 输出时
 *
 * 对于 Schedule Agent，我们其实只需要把数据写入存储，
 * 不需要 LLM 返回复杂结构，但这里我们用它来做最后一层"人性化确认"。
 *
 * 另外，这个 Agent 展示了 Multi-Agent 中的"执行"环节：
 * - Intent Agent: 分析意图
 * - Validator Agent: 验证数据
 * - Schedule Agent: 执行写入（真正的副作用操作）
 *
 * 在复杂系统中，执行环节通常需要单独的 Agent，
 * 便于权限控制和日志审计。
 * ============================================================
 */

import { generateText } from 'ai'
import { getModel } from '../config/model.js'
import type { ScheduleItem, CreateScheduleInput, AgentTrace } from '../../src/types/index.js'
import { v4 as uuidv4 } from 'uuid'

// 模拟数据库 - 实际项目中替换为 SQLite/PostgreSQL
const scheduleDatabase: ScheduleItem[] = []

/**
 * 模拟数据库操作
 * 【学习重点】这是最朴素的"Agent"形式：
 * 纯粹的函数调用，没有 LLM 参与。
 * 在真实系统中，这里应该是数据库 CRUD 操作。
 */
export function addSchedule(data: CreateScheduleInput): ScheduleItem {
  const newSchedule: ScheduleItem = {
    id: uuidv4(),
    ...data,
    createdAt: new Date().toISOString(),
  }

  scheduleDatabase.push(newSchedule)

  return newSchedule
}

/**
 * 获取所有日程
 */
export function getAllSchedules(): ScheduleItem[] {
  return [...scheduleDatabase].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  )
}

/**
 * 删除日程
 */
export function deleteSchedule(id: string): boolean {
  const index = scheduleDatabase.findIndex(s => s.id === id)
  if (index === -1) return false

  scheduleDatabase.splice(index, 1)
  return true
}

/**
 * Schedule Agent 主函数
 *
 * 这个 Agent 的特殊之处在于：
 * 1. 它主要是"执行"操作（写入数据库）
 * 2. 但在写入前，让 LLM 生成一条人性化的确认消息
 * 3. 这样用户体验更好（而不是干巴巴的"保存成功"）
 *
 * @param data - Validator 验证通过的数据
 * @returns 创建的日程和 AgentTrace
 */
export async function runScheduleAgent(
  data: CreateScheduleInput
): Promise<{ schedule: ScheduleItem; trace: AgentTrace }> {
  const startTime = Date.now()

  /**
   * 【学习重点】generateText() 的使用
   *
   * 这里我们用 generateText() 来生成一条确认消息。
   * 不需要结构化输出，只需要自然语言。
   *
   * 其实对于简单的"写入"操作，可以直接调用 addSchedule()，
   * 不需要 LLM。但为了让这个 Agent 有"智能感"，
   * 我们加上了 LLM 确认步骤。
   */
  const { usage, text: confirmationMessage } = await generateText({
    model: getModel('qwen-turbo'),  // 用更小的模型，省钱且快
    system: `你是一个日程管理助手。当用户添加日程成功后，
你需要生成一条简洁、友好的确认消息。

要求:
- 30字以内
- 包含事件名称和时间
- 语气友好但不啰嗦`,

    prompt: `用户添加了一个日程:
标题: ${data.title}
时间: ${data.startTime}
${data.location ? `地点: ${data.location}` : ''}

请生成一条确认消息。`,
  })

  // 实际执行写入操作
  const schedule = addSchedule(data)

  const durationMs = Date.now() - startTime

  const trace: AgentTrace = {
    agent: 'schedule',
    input: data,
    output: { schedule, confirmationMessage },
    durationMs,
    tokensUsed: usage?.totalTokens,
  }

  return {
    schedule,
    trace,
  }
}

// 为了方便测试，导出数据库
export { scheduleDatabase }
