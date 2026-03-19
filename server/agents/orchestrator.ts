/**
 * ============================================================
 * Orchestrator Agent - 多 Agent 系统编排器
 * ============================================================
 *
 * 【学习重点】这是本项目的核心 - Multi-Agent 编排模式
 *
 * 为什么需要 Orchestrator？
 * - 单一 Agent 难以处理复杂任务
 * - 把任务拆分成多个專門 Agent，每个 Agent 做一件事（单一职责）
 * - Orchestrator 负责协调这些 Agent，形成工作流
 *
 * 编排模式对比：
 *
 * 1. Sequential（顺序）: A → B → C
 *    适用场景：步骤必须按顺序执行
 *    示例：意图识别 → 验证 → 写入
 *
 * 2. Parallel（并行）: A → [B1, B2, B3]
 *    适用场景：多个独立任务同时执行
 *    示例：同时获取天气、新闻、股价
 *
 * 3. Loop（循环）: A → B → (判断) → [结束 / 回到 A]
 *    适用场景：需要多次迭代直到满足条件
 *    示例：LLM 生成 → 用户确认 → 不满意则重新生成
 *
 * 本项目采用 Sequential 模式：
 * User → Intent Agent → Validator Agent → Schedule Agent → User
 *
 * 【进阶】更复杂的编排可以参考：
 * - LangGraph: 基于图的编排
 * - AutoGen: Microsoft 的多 Agent 框架
 * - CrewAI: 角色扮演的多 Agent 框架
 * ============================================================
 */

import { getModel } from '../config/model.js'
import { runIntentAgent } from './intentAgent.js'
import { runValidatorAgent } from './validatorAgent.js'
import { runScheduleAgent } from './scheduleAgent.js'
import { 
  logAgentStart, 
  logAgentComplete, 
  logAgentError,
  logScheduleCreated,
  logExecutionFlow 
} from '../utils/logger.js'
import type {
  OrchestratorResult,
  AgentTrace,
  AgentStatus,
  IntentResult,
  ValidationResult,
  ScheduleItem,
  CreateScheduleInput,
} from '../../src/types/index.js'

/**
 * 处理用户输入的入口函数
 *
 * 这就是 Orchestrator 的核心 - 编排多个 Agent 顺序执行
 *
 * @param transcript - 用户语音识别后的文字
 * @returns 最终结果和所有 Agent 的状态
 */
export async function processUserInput(
  transcript: string
): Promise<{ result: OrchestratorResult; agentStatuses: AgentStatus[] }> {
  const startTime = Date.now()
  const agentTraces: AgentTrace[] = []
  const agentStatuses: AgentStatus[] = []

  // ========== Step 1: Intent Agent ==========
  // 意图识别 - 判断用户是否想添加日程
  console.log('[Orchestrator] 🚀 启动 Intent Agent...')
  logAgentStart('IntentAgent', { transcript })
  agentStatuses.push({ agent: 'intent', status: 'running', message: '分析意图中...' })

  const intentResult = await runIntentAgent(transcript)
  agentTraces.push(intentResult.trace)
  logAgentComplete('IntentAgent', intentResult.result, intentResult.trace.durationMs, intentResult.trace.tokensUsed)

  // 更新状态
  agentStatuses.push({
    agent: 'intent',
    status: 'done',
    message: intentResult.result.isAddSchedule ? '识别为添加日程' : '非添加日程意图',
    result: intentResult.result,
  })

  // 如果不是添加日程的意图，直接返回
  if (!intentResult.result.isAddSchedule) {
    console.log('[Orchestrator] ❌ 意图不匹配:', intentResult.result.reason)
    logExecutionFlow({
      input: transcript,
      result: { success: false, reason: intentResult.result.reason },
      traces: agentTraces,
      durationMs: Date.now() - startTime,
    })

    return {
      result: {
        success: false,
        message: intentResult.result.reason || '无法理解您的意图',
        agentTrace: agentTraces,
      },
      agentStatuses,
    }
  }

  // ========== Step 2: Validator Agent ==========
  // 数据验证 - 验证日程数据的合法性
  console.log('[Orchestrator] 🚀 启动 Validator Agent...')
  logAgentStart('ValidatorAgent', intentResult.result.extracted)
  agentStatuses.push({ agent: 'validator', status: 'running', message: '验证数据中...' })

  const extracted = intentResult.result.extracted!
  const validationResult = await runValidatorAgent(
    {
      title: extracted.title,
      startTime: extracted.startTime,
      endTime: extracted.endTime,
      location: extracted.location,
      notes: extracted.notes,
    },
    'voice'
  )
  agentTraces.push(validationResult.trace)
  logAgentComplete('ValidatorAgent', validationResult.result, validationResult.trace.durationMs, validationResult.trace.tokensUsed)

  // 更新状态
  agentStatuses.push({
    agent: 'validator',
    status: validationResult.result.isValid ? 'done' : 'error',
    message: validationResult.result.isValid
      ? '数据验证通过'
      : `验证失败: ${validationResult.result.errors.join(', ')}`,
    result: validationResult.result,
  })

  // 如果验证不通过，返回错误
  if (!validationResult.result.isValid) {
    console.log('[Orchestrator] ❌ 验证失败:', validationResult.result.errors)
    logExecutionFlow({
      input: transcript,
      result: { success: false, errors: validationResult.result.errors },
      traces: agentTraces,
      durationMs: Date.now() - startTime,
    })

    return {
      result: {
        success: false,
        message: `数据验证失败: ${validationResult.result.errors.join('; ')}`,
        agentTrace: agentTraces,
      },
      agentStatuses,
    }
  }

  // ========== Step 3: Schedule Agent ==========
  // 执行写入 - 将日程保存到数据库
  console.log('[Orchestrator] 🚀 启动 Schedule Agent...')
  logAgentStart('ScheduleAgent', validationResult.result.normalizedData)
  agentStatuses.push({ agent: 'schedule', status: 'running', message: '保存日程中...' })

  const normalizedData: CreateScheduleInput = {
    ...validationResult.result.normalizedData!,
    source: 'voice',
  }

  const scheduleResult = await runScheduleAgent(normalizedData)
  agentTraces.push(scheduleResult.trace)
  logAgentComplete('ScheduleAgent', scheduleResult.schedule, scheduleResult.trace.durationMs, scheduleResult.trace.tokensUsed)
  logScheduleCreated(scheduleResult.schedule)

  // 更新状态
  agentStatuses.push({
    agent: 'schedule',
    status: 'done',
    message: '日程已保存',
    result: scheduleResult.schedule,
  })

  // ========== 完成 ==========
  console.log('[Orchestrator] ✅ Multi-Agent 流程完成')
  logExecutionFlow({
    input: transcript,
    result: { success: true, schedule: scheduleResult.schedule },
    traces: agentTraces,
    durationMs: Date.now() - startTime,
  })

  return {
    result: {
      success: true,
      schedule: scheduleResult.schedule,
      message: `已添加日程: ${scheduleResult.schedule.title}`,
      agentTrace: agentTraces,
    },
    agentStatuses,
  }
}

/**
 * 【学习重点】扩展阅读：更复杂的编排方式
 *
 * 除了 Sequential（顺序），还有以下编排模式：
 *
 * 1. Parallel + Reduce（并行收集）：
 *    ┌─ Agent A: 查天气
 *  User ─┤─ Agent B: 查新闻  ─→ Reduce → 最终回复
 *    └─ Agent C: 查股价
 *
 * 2. Router（路由）：
 *    User → LLM 判断类型 → [Agent A / Agent B / Agent C]
 *
 * 3. Loop + Condition（循环+条件判断）：
 *    User → Generate → [满意? → 结束 : → 重新生成]
 *
 * 4. Hierarchical（层级）：
 *    Manager Agent → Worker Agent 1
 *                   → Worker Agent 2
 *                   → Worker Agent 3
 *
 * Vercel AI SDK 本身不直接提供这些编排模式，
 * 需要结合 LangChain/LangGraph 或自己实现。
 *
 * 但通过这个项目，你可以理解 Multi-Agent 的核心思想：
 * - 拆分任务 → 專門 Agent → 组合结果
 */
