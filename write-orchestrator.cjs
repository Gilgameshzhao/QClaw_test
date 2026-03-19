const fs = require('fs');

const content = `/**
 * Orchestrator Agent - 多 Agent 系统编排器
 */

import { runIntentAgent } from './intentAgent.js'
import { runValidatorAgent } from './validatorAgent.js'
import { runScheduleAgent } from './scheduleAgent.js'
import { 
  logAgentStart,
  logAgentComplete,
  logScheduleCreated,
  logExecutionFlow
} from '../utils/logger.js'
import type {
  OrchestratorResult,
  AgentTrace,
  AgentStatus,
  CreateScheduleInput,
} from '../../src/types/index.js'

export async function processUserInput(
  transcript: string
): Promise<{ result: OrchestratorResult; agentStatuses: AgentStatus[] }> {
  const startTime = Date.now()
  const agentTraces: AgentTrace[] = []
  const agentStatuses: AgentStatus[] = []

  // Step 1: Intent Agent
  console.log('[Orchestrator] 启动 Intent Agent...')
  logAgentStart('IntentAgent', { transcript })
  agentStatuses.push({ agent: 'intent', status: 'running', message: '分析意图中...' })

  const intentResult = await runIntentAgent(transcript)
  agentTraces.push(intentResult.trace)
  logAgentComplete('IntentAgent', intentResult.result, intentResult.trace.durationMs, intentResult.trace.tokensUsed)

  agentStatuses.push({
    agent: 'intent',
    status: 'done',
    message: intentResult.result.isAddSchedule ? '识别为添加日程' : '非添加日程意图',
    result: intentResult.result,
  })

  if (!intentResult.result.isAddSchedule) {
    console.log('[Orchestrator] 意图不匹配:', intentResult.result.reason)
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

  // Step 2: Validator Agent
  console.log('[Orchestrator] 启动 Validator Agent...')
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

  agentStatuses.push({
    agent: 'validator',
    status: validationResult.result.isValid ? 'done' : 'error',
    message: validationResult.result.isValid
      ? '数据验证通过'
      : '验证失败: ' + validationResult.result.errors.join(', '),
    result: validationResult.result,
  })

  if (!validationResult.result.isValid) {
    console.log('[Orchestrator] 验证失败:', validationResult.result.errors)
    logExecutionFlow({
      input: transcript,
      result: { success: false, errors: validationResult.result.errors },
      traces: agentTraces,
      durationMs: Date.now() - startTime,
    })

    return {
      result: {
        success: false,
        message: '数据验证失败: ' + validationResult.result.errors.join('; '),
        agentTrace: agentTraces,
      },
      agentStatuses,
    }
  }

  // Step 3: Schedule Agent
  console.log('[Orchestrator] 启动 Schedule Agent...')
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

  agentStatuses.push({
    agent: 'schedule',
    status: 'done',
    message: '日程已保存',
    result: scheduleResult.schedule,
  })

  // 完成
  console.log('[Orchestrator] Multi-Agent 流程完成')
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
      message: '已添加日程: ' + scheduleResult.schedule.title,
      agentTrace: agentTraces,
    },
    agentStatuses,
  }
}
`;

fs.writeFileSync('server/agents/orchestrator.ts', content, 'utf-8');
console.log('orchestrator.ts written successfully');
