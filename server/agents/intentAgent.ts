/**
 * ============================================================
 * Intent Agent - 意图识别 Agent
 * ============================================================
 *
 * 【学习重点】这是你接触的第一个 Vercel AI SDK Agent。
 *
 * 核心 API: generateObject()
 * - 作用: 让 LLM 返回结构化的 JSON 对象，而不是自由文本
 * - 优势: 结合 Zod schema 做类型验证，输出 100% 符合 TypeScript 类型
 * - 文档: https://sdk.vercel.ai/docs/ai-sdk-core/generating-structured-data
 *
 * 在 Multi-Agent 系统中，Intent Agent 是第一道关卡：
 * 1. 接收用户的原始语音文字
 * 2. 判断用户是否想"添加日程"（而不是查询、删除等其他操作）
 * 3. 如果是，提取出结构化的日程信息（时间、地点、标题等）
 * 4. 将结构化结果传给下一个 Agent（Validator）
 * ============================================================
 */

import { generateObject } from 'ai'  // Vercel AI SDK 核心函数
import { z } from 'zod'              // Zod 用于定义输出 schema
import { getModel } from '../config/model.js'
import type { IntentResult, AgentTrace } from '../../src/types/index.js'

/**
 * 定义 Intent Agent 的输出 Schema
 *
 * 【学习重点】Zod Schema 在 Vercel AI SDK 中的作用：
 * - generateObject() 会把这个 schema 转换成 JSON Schema 传给 LLM
 * - LLM 被要求严格按照这个格式返回 JSON
 * - SDK 会自动验证返回值，不符合格式会自动重试
 *
 * 这解决了 LLM 输出不稳定的问题！
 */
const intentSchema = z.object({
  isAddSchedule: z.boolean().describe(
    '用户是否想要添加/创建/新增一个日程或事件'
  ),
  confidence: z.number().min(0).max(1).describe(
    '判断的置信度，0到1之间，1表示非常确定'
  ),
  extracted: z.object({
    title: z.string().describe('事件标题，简洁明了'),
    startTime: z.string().describe(
      '开始时间，ISO 8601格式，如 2026-03-19T14:00:00。' +
      '如果用户说"明天"、"后天"等相对时间，请基于当前时间计算'
    ),
    endTime: z.string().optional().describe('结束时间，ISO 8601格式，可选'),
    location: z.string().optional().describe('地点，可选'),
    notes: z.string().optional().describe('备注信息，可选'),
  }).optional().describe('提取的日程信息，仅当 isAddSchedule=true 时填写'),
  reason: z.string().optional().describe(
    '如果 isAddSchedule=false，说明为什么不是添加日程的意图'
  ),
})

/**
 * Intent Agent 主函数
 *
 * @param transcript - 用户语音识别后的文字
 * @param currentTime - 当前时间（用于解析"明天"等相对时间）
 * @returns IntentResult 和 AgentTrace（用于调试和学习）
 */
export async function runIntentAgent(
  transcript: string,
  currentTime: Date = new Date()
): Promise<{ result: IntentResult; trace: AgentTrace }> {
  const startTime = Date.now()

  /**
   * 【学习重点】generateObject() 的使用方式
   *
   * generateObject({
   *   model,      // 使用哪个模型
   *   schema,     // 期望的输出格式（Zod schema）
   *   prompt,     // 用户输入
   *   system,     // 系统提示词（定义 Agent 的角色和行为）
   * })
   *
   * 返回值中的 object 就是符合 schema 类型的对象，
   * TypeScript 会自动推断出正确的类型！
   */
  const { object, usage } = await generateObject({
    model: getModel(),
    schema: intentSchema,
    system: `你是一个日程管理助手的意图识别模块。
你的任务是分析用户的输入，判断用户是否想要添加一个新的日程/事件/提醒。

当前时间: ${currentTime.toISOString()}
当前时区: Asia/Shanghai (UTC+8)

判断规则:
- "添加日程"包括: 创建、新增、安排、预约、提醒我、记一下等
- 不是"添加日程"的情况: 查询日程、删除日程、修改日程、闲聊等
- 如果用户说"明天下午3点开会"，这就是添加日程
- 如果用户说"我明天有什么安排"，这是查询，不是添加

时间解析规则:
- 相对时间（今天/明天/后天）基于当前时间计算
- 如果只说时间没说日期，默认为今天
- 如果时间已过，默认为明天
- 没有明确结束时间时，不填 endTime`,

    prompt: `用户说: "${transcript}"

请分析这段话，判断用户是否想添加日程，并提取相关信息。`,
  })

  const durationMs = Date.now() - startTime

  // 构建 AgentTrace，记录完整的执行信息（用于学习和调试）
  const trace: AgentTrace = {
    agent: 'intent',
    input: { transcript, currentTime: currentTime.toISOString() },
    output: object,
    durationMs,
    tokensUsed: usage?.totalTokens,
  }

  return {
    result: object as IntentResult,
    trace,
  }
}
