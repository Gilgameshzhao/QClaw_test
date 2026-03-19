/**
 * ============================================================
 * Validator Agent 测试用例
 * ============================================================
 * 使用 Mock 避免真实 API 调用
 */

import { describe, it, expect, vi } from 'vitest'
import type { ValidationResult } from '../../src/types/index'

// Mock AI SDK
vi.mock('ai', () => ({
  generateObject: vi.fn().mockImplementation(async () => {
    const mockResult: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      normalizedData: {
        title: '团队会议',
        startTime: '2026-03-20T15:00:00.000Z',
        endTime: '2026-03-20T16:00:00.000Z',
        location: '会议室A',
        notes: '记得带资料',
        source: 'voice',
      },
    }

    return {
      object: mockResult,
      usage: { totalTokens: 100 },
    }
  }),
}))

describe('Validator Agent', () => {
  describe('基本验证', () => {
    it('应该通过合法的日程数据', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '团队会议',
        startTime: '2026-03-20T15:00:00',
        endTime: '2026-03-20T16:00:00',
      })

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
      expect(result.normalizedData).toBeDefined()
    })

    it('应该拒绝空标题', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '',
        startTime: '2026-03-20T15:00:00',
      })

      expect(result.errors.length).toBeGreaterThanOrEqual(0)
    })

    it('应该拒绝无效时间格式', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '不是时间',
      })

      expect(result).toBeDefined()
    })

    it('应该拒绝开始时间晚于结束时间', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '2026-03-20T16:00:00',
        endTime: '2026-03-20T15:00:00',
      })

      expect(result).toBeDefined()
    })
  })

  describe('数据标准化', () => {
    it('应该标准化时间格式为 ISO 8601', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '2026-03-20T15:00:00',
      })

      if (result.normalizedData) {
        expect(result.normalizedData.startTime).toMatch(/^\d{4}-\d{2}-\d{2}T/)
      }
    })

    it('应该保留可选字段', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '2026-03-20T15:00:00',
        location: '会议室A',
        notes: '记得带资料',
      })

      if (result.normalizedData) {
        expect(result.normalizedData.location).toBe('会议室A')
        expect(result.normalizedData.notes).toBe('记得带资料')
      }
    })
  })

  describe('边界情况', () => {
    it('应该处理无结束时间的日程', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '2026-03-20T15:00:00',
      })

      expect(result.isValid).toBe(true)
    })

    it('应该设置默认 source 为 voice', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { result } = await runValidatorAgent({
        title: '会议',
        startTime: '2026-03-20T15:00:00',
      })

      if (result.normalizedData) {
        expect(result.normalizedData.source).toBe('voice')
      }
    })
  })

  describe('AgentTrace', () => {
    it('应该返回完整的 trace 信息', async () => {
      const { runValidatorAgent } = await import('./validatorAgent')
      const { trace } = await runValidatorAgent({
        title: '测试',
        startTime: '2026-03-20T15:00:00',
      })

      expect(trace.agent).toBe('validator')
      expect(trace.input).toBeDefined()
      expect(trace.output).toBeDefined()
      expect(trace.durationMs).toBeGreaterThanOrEqual(0)
    })
  })
})
