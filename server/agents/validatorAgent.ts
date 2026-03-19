/**
 * ============================================================
 * Validator Agent - 数据验证 Agent
 * ============================================================
 *
 * 【学习重点】这个 Agent 展示了 LLM 做"智能验证"的用法
 *
 * 普通验证 vs LLM 验证的区别：
 * - 普通验证: "时间格式是否正确？" → 正则表达式就能做
 * - LLM 验证: "这个时间安排合理吗？" → 需要理解语义
 *
 * 例如：
 * - "明天凌晨3点开会" → 格式正确，但 LLM 会给出警告（时间不合理）
 * - "开始时间晚于结束时间" → LLM 能理解并报错
 *
 * 在 Multi-Agent 系统中，Validator Agent 是第二道关卡：
 * 1. 接收 Intent Agent 提取的结构化数据
 * 2. 验证数据的合法性和合理性
 * 3. 标准化数据格式（如统一时间格式）
 * 4. 将验证通过的数据传给 Schedule Agent
 * ============================================================
 */

import { generateText } from 'ai'
import { getModel } from '../config/model.js'
import type { ValidationResult, IntentResult, AgentTrace } from '../../src/types/index.js'

/**
 * Validator Agent 主函数
 *
 * @param data - Intent Agent 提取的日程数据
 * @param source - 输入来源（语音或文字）
 * @returns ValidationResult 和 AgentTrace
 */
export async function runValidatorAgent(
  data: NonNullable<IntentResult['extracted']>,
  source: 'voice' | 'text' = 'voice'
): Promise<{ result: ValidationResult; trace: AgentTrace }> {
  const startTime = Date.now()

  const { text, usage } = await generateText({
    model: getModel(),
    system: `你是一个日程数据验证模块。
你的任务是验证日程数据的合法性和合理性，并标准化数据格式。

验证规则:
1. 标题不能为空，长度在1-100字符之间
2. 开始时间必须是有效的 ISO 8601 格式
3. 如果有结束时间，结束时间必须晚于开始时间
4. 开始时间不能是过去超过1小时的时间（可能是用户说错了）

警告规则（不阻止保存）:
1. 时间在深夜（23:00-06:00）给出提醒
2. 时间在过去30分钟内给出提醒
3. 事件持续超过8小时给出提醒

标准化规则:
1. 确保时间格式为完整的 ISO 8601（包含时区信息）
2. 标题首字母大写（中文不需要）
3. 去除多余的空格

你必须只返回一个 JSON 对象，格式如下：
{
  "isValid": boolean,        // 数据是否通过验证
  "errors": string[],        // 错误列表（必须修复才能保存）
  "warnings": string[],      // 警告列表（不阻止保存）
  "normalizedData": {        // 仅当 isValid=true 时填写
    "title": string,
    "startTime": string,
    "endTime": string | undefined,
    "location": string | undefined,
    "notes": string | undefined,
    "source": "voice" | "text"
  }
}

只返回 JSON，不要有任何其他文字。`,

    prompt: `请验证以下日程数据:

标题: ${data.title}
开始时间: ${data.startTime}
结束时间: ${data.endTime || '未设置'}
地点: ${data.location || '未设置'}
备注: ${data.notes || '未设置'}
输入来源: ${source}

当前时间: ${new Date().toISOString()}`,
  })

  const durationMs = Date.now() - startTime

  // 解析 JSON 响应
  let result: ValidationResult
  try {
    const jsonText = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim()
    result = JSON.parse(jsonText) as ValidationResult
  } catch (e) {
    console.error('[ValidatorAgent] JSON 解析失败:', text)
    result = {
      isValid: false,
      errors: ['无法解析验证结果'],
      warnings: [],
    }
  }

  const trace: AgentTrace = {
    agent: 'validator',
    input: { data, source },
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
