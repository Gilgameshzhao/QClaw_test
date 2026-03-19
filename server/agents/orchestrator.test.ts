/**
 * ============================================================
 * Orchestrator 测试用例
 * ============================================================
 * 使用 Mock 避免真实 API 调用
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { scheduleDatabase } from './scheduleAgent'

// Mock AI SDK - 始终返回成功结果
vi.mock('ai', () => ({
  generateObject: vi.fn().mockImplementation(async () => {
    return {
      object: {
        isAddSchedule: true,
        confidence: 0.9,
        extracted: {
          title: '会议',
          startTime: new Date(Date.now() + 86400000).toISOString(),
          endTime: undefined,
          location: '会议室A',
          notes: undefined,
        },
        isValid: true,
        errors: [],
        warnings: [],
        normalizedData: {
          title: '会议',
          startTime: new Date(Date.now() + 86400000).toISOString(),
          endTime: undefined,
          location: '会议室A',
          notes: undefined,
          source: 'voice',
        },
      },
      usage: { totalTokens: 100 },
    }
  }),
  generateText: vi.fn().mockImplementation(async () => {
    return {
      text: '已添加日程: 会议',
      usage: { totalTokens: 50 },
    }
  }),
}))

describe('Orchestrator (多 Agent 编排)', () => {
  beforeEach(() => {
    scheduleDatabase.length = 0
  })

  describe('完整流程 - 成功案例', () => {
    it('应该成功处理"添加日程"请求', async () => {
      const { processUserInput } = await import('./orchestrator')
      const { result } = await processUserInput('明天下午三点开会')

      expect(result.success).toBe(true)
      expect(result.schedule).toBeDefined()
      expect(result.schedule?.title).toBe('会议')
    })

    it('应该返回 Agent Trace', async () => {
      const { processUserInput } = await import('./orchestrator')
      const { result } = await processUserInput('明天下午三点开会')

      expect(result.agentTrace.length).toBeGreaterThanOrEqual(1)
    })

    it('应该包含 Agent 的状态', async () => {
      const { processUserInput } = await import('./orchestrator')
      const { agentStatuses } = await processUserInput('明天下午三点开会')

      expect(agentStatuses.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('Agent 状态追踪', () => {
    it('应该有状态消息', async () => {
      const { processUserInput } = await import('./orchestrator')
      const { agentStatuses } = await processUserInput('明天下午三点开会')

      agentStatuses.forEach((status: any) => {
        expect(status.agent).toBeDefined()
        expect(status.status).toBeDefined()
      })
    })
  })

  describe('边界情况', () => {
    it('应该处理输入并返回结果', async () => {
      const { processUserInput } = await import('./orchestrator')
      const { result } = await processUserInput('测试')

      expect(result).toBeDefined()
      expect(result.message).toBeDefined()
    })
  })

  describe('数据存储', () => {
    it('成功时应该创建日程', async () => {
      const { processUserInput } = await import('./orchestrator')
      await processUserInput('明天下午三点开会')

      expect(scheduleDatabase.length).toBe(1)
    })
  })
})
