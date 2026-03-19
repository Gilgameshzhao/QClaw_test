/**
 * 真实 API 测试 - 不使用 mock，直接调用阿里巴巴云百炼 API
 *
 * 运行前请确保：
 * 1. .env 文件中已配置 DASHSCOPE_API_KEY
 * 2. API 余额充足
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { runIntentAgent } from './intentAgent.js'
import { runValidatorAgent } from './validatorAgent.js'
import { runScheduleAgent } from './scheduleAgent.js'
import { processUserInput } from './orchestrator.js'

describe('真实 API 测试', () => {
  beforeAll(() => {
    // 日志会在各 Agent 中自动记录
  })

  describe('Intent Agent - 真实 API', () => {
    it('应该正确识别"明天下午三点开会"的意图', async () => {
      const result = await runIntentAgent('明天下午三点开会')

      console.log('Intent Agent 结果:', JSON.stringify(result.result, null, 2))

      expect(result.result.isAddSchedule).toBe(true)
      expect(result.result.extracted).toBeDefined()
      expect(result.result.extracted!.title).toBeDefined()
      expect(result.trace.durationMs).toBeGreaterThan(0)
    }, 60000)

    it('应该正确识别"后天上午10点去看医生"的意图', async () => {
      const result = await runIntentAgent('后天上午10点去看医生')

      console.log('Intent Agent 结果:', JSON.stringify(result.result, null, 2))

      expect(result.result.isAddSchedule).toBe(true)
      expect(result.result.extracted!.title).toContain('医')
    }, 60000)

    it('应该识别非日程意图', async () => {
      const result = await runIntentAgent('今天天气怎么样')

      console.log('Intent Agent 结果:', JSON.stringify(result.result, null, 2))
      expect(result.result.isAddSchedule).toBe(false)
      expect(result.result.reason).toBeDefined()
    }, 60000)
  })

  describe('Validator Agent - 真实 API', () => {
    it('应该验证有效的日程数据', async () => {
      const result = await runValidatorAgent({
        title: '团队会议',
        startTime: new Date(Date.now() + 86400000).toISOString(), // 明天
        endTime: undefined,
        location: '会议室A',
        notes: undefined,
      }, 'voice')

      console.log('Validator Agent 结果:', JSON.stringify(result.result, null, 2))

      expect(result.result.isValid).toBe(true)
    }, 60000)

    it('应该拒绝无效的时间', async () => {
      const result = await runValidatorAgent({
        title: '测试会议',
        startTime: '2020-01-01T00:00:00Z', // 过去的时间
        endTime: undefined,
        location: undefined,
        notes: undefined,
      }, 'voice')

      console.log('Validator Agent 结果:', JSON.stringify(result.result, null, 2))
      // 过去的时间应该被标记为警告或错误
      expect(result.result.warnings.length + result.result.errors.length).toBeGreaterThan(0)
    }, 60000)
  })

  describe('Schedule Agent - 真实 API', () => {
    it('应该成功创建日程', async () => {
      const result = await runScheduleAgent({
        title: 'API 测试会议',
        startTime: new Date(Date.now() + 86400000).toISOString(),
        endTime: undefined,
        location: '线上',
        notes: '这是一个测试日程',
        source: 'voice',
      })

      console.log('Schedule Agent 结果:', JSON.stringify(result.schedule, null, 2))

      expect(result.schedule.id).toBeDefined()
      expect(result.schedule.title).toBe('API 测试会议')
    }, 60000)
  })

  describe('完整流程 - 真实 API', () => {
    it('应该完成完整的日程添加流程', async () => {
      const { result, agentStatuses } = await processUserInput('下周一上午9点开项目启动会')

      console.log('完整流程结果:', JSON.stringify(result, null, 2))
      console.log('Agent 状态:', JSON.stringify(agentStatuses, null, 2))

      expect(result.success).toBe(true)
      expect(result.schedule).toBeDefined()
      expect(result.schedule!.title).toBeDefined()

      // 检查所有 Agent 都被执行
      expect(agentStatuses.length).toBeGreaterThanOrEqual(3)
    }, 120000)

    it('应该处理模糊的时间表达', async () => {
      const { result } = await processUserInput('明天下午三点开产品评审会')

      console.log('模糊时间结果:', JSON.stringify(result, null, 2))

      expect(result.success).toBe(true)
      expect(result.schedule).toBeDefined()
    }, 120000)

    it('应该拒绝无效输入', async () => {
      const { result } = await processUserInput('今天吃什么')

      console.log('无效输入结果:', JSON.stringify(result, null, 2))

      expect(result.success).toBe(false)
    }, 60000)
  })
})
