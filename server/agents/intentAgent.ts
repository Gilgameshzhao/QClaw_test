/**
 * ============================================================
 * Intent Agent - 意图识别 Agent
 * ============================================================
 *
 * 【学习重点】这是你接触的第一个 Vercel AI SDK Agent。
 *
 * 核心 API: generateText() + 手动 JSON 解析
 * - 阿里云百炼不支持 generateObject() 的 response_format
 * - 改用 generateText() 让模型返回 JSON 字符串
 * - 手动解析 JSON 并验证
 *
 * 在 Multi-Agent 系统中，Intent Agent 是第一道关卡：
 * 1. 接收用户的原始语音文字
 * 2. 判断用户是否想"添加日程"（而不是查询、删除等其他操作）
 * 3. 如果是，提取出结构化的日程信息（时间、地点、标题等）
 * 4. 将结构化结果传给下一个 Agent（Validator）
 * ============================================================
 */

import { generateText } from 'ai'  // Vercel AI SDK 核心函数
import { getModel } from '../config/model.js'
import type { IntentResult, AgentTrace } from '../../src/types/index.js'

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
   * 【学习重点】generateText() 的使用方式
   *
   * 由于阿里云百炼不支持 response_format: json_object，
   * 我们让模型直接返回 JSON 字符串，然后手动解析。
   */
  const { text, usage } = await generateText({
    model: getModel(),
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
- 没有明确结束时间时，不填 endTime

你必须只返回一个 JSON 对象，格式如下：
{
  "isAddSchedule": boolean,  // 用户是否想添加日程
  "confidence": number,      // 置信度 0-1
  "extracted": {             // 仅当 isAddSchedule=true 时填写
    "title": string,
    "startTime": string,     // ISO 8601 格式
    "endTime": string | undefined,
    "location": string | undefined,
    "notes": string | undefined
  },
  "reason": string           // 仅当 isAddSchedule=false 时填写
}

只返回 JSON，不要有任何其他文字。`,

    prompt: `用户说: "${transcript}"`,
  })

  const durationMs = Date.now() - startTime

  // 解析 JSON 响应
  let result: IntentResult
  try {
    // 清理可能的 markdown 代码块标记
    const jsonText = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim()
    result = JSON.parse(jsonText) as IntentResult
  } catch (e) {
    // 如果解析失败，返回默认值
    console.error('[IntentAgent] JSON 解析失败:', text)
    result = {
      isAddSchedule: false,
      confidence: 0,
      reason: '无法解析意图',
    }
  }

  // 构建 AgentTrace，记录完整的执行信息（用于学习和调试）
  const trace: AgentTrace = {
    agent: 'intent',
    input: { transcript, currentTime: currentTime.toISOString() },
    output: result,
    durationMs,
    tokensUsed: usage?.totalTokens,
    rawResponse: text,
  }

  return {
    result,
    trace,
  }
}
