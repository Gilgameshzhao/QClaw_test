/**
 * ============================================================
 * Schedule Agent 测试用例
 * ============================================================
 *
 * 测试重点：
 * 1. addSchedule() 正确创建日程
 * 2. getAllSchedules() 返回排序后的列表
 * 3. deleteSchedule() 正确删除
 * 4. 数据完整性（id, createdAt 自动生成）
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { addSchedule, getAllSchedules, deleteSchedule, scheduleDatabase } from './scheduleAgent'

describe('Schedule Agent (数据层)', () => {
  // 每个测试前清空数据库
  beforeEach(() => {
    scheduleDatabase.length = 0
  })

  describe('addSchedule', () => {
    it('应该创建包含所有字段的日程', () => {
      const input = {
        title: '团队会议',
        startTime: '2026-03-20T15:00:00',
        endTime: '2026-03-20T16:00:00',
        location: '会议室A',
        notes: '记得带资料',
        source: 'voice' as const,
      }

      const result = addSchedule(input)

      expect(result.id).toBeDefined()
      expect(result.title).toBe('团队会议')
      expect(result.startTime).toBe('2026-03-20T15:00:00')
      expect(result.endTime).toBe('2026-03-20T16:00:00')
      expect(result.location).toBe('会议室A')
      expect(result.notes).toBe('记得带资料')
      expect(result.source).toBe('voice')
      expect(result.createdAt).toBeDefined()
    })

    it('应该生成唯一的 UUID id', () => {
      const input1 = { title: '会议1', startTime: '2026-03-20T15:00:00', source: 'voice' as const }
      const input2 = { title: '会议2', startTime: '2026-03-20T16:00:00', source: 'voice' as const }

      const result1 = addSchedule(input1)
      const result2 = addSchedule(input2)

      expect(result1.id).not.toBe(result2.id)
    })

    it('应该自动生成 createdAt 时间戳', () => {
      const before = new Date().toISOString()
      const result = addSchedule({ title: '会议', startTime: '2026-03-20T15:00:00', source: 'voice' })
      const after = new Date().toISOString()

      expect(result.createdAt).toBeDefined()
      expect(result.createdAt >= before).toBe(true)
      expect(result.createdAt <= after).toBe(true)
    })

    it('应该处理可选字段缺失', () => {
      const result = addSchedule({ title: '会议', startTime: '2026-03-20T15:00:00', source: 'voice' })

      expect(result.endTime).toBeUndefined()
      expect(result.location).toBeUndefined()
      expect(result.notes).toBeUndefined()
    })

    it('应该处理空字符串可选字段', () => {
      const result = addSchedule({
        title: '会议',
        startTime: '2026-03-20T15:00:00',
        location: '',
        notes: '',
        source: 'voice',
      })

      // 空字符串应该被保留或转换为 undefined
      expect(result.location).toBe('')
      expect(result.notes).toBe('')
    })

    it('应该正确处理 text source', () => {
      const result = addSchedule({ title: '会议', startTime: '2026-03-20T15:00:00', source: 'text' })

      expect(result.source).toBe('text')
    })
  })

  describe('getAllSchedules', () => {
    it('应该返回空数组当数据库为空', () => {
      const result = getAllSchedules()

      expect(result).toEqual([])
    })

    it('应该按开始时间排序', () => {
      addSchedule({ title: '会议3', startTime: '2026-03-20T17:00:00', source: 'voice' })
      addSchedule({ title: '会议1', startTime: '2026-03-20T15:00:00', source: 'voice' })
      addSchedule({ title: '会议2', startTime: '2026-03-20T16:00:00', source: 'voice' })

      const result = getAllSchedules()

      expect(result[0].title).toBe('会议1')
      expect(result[1].title).toBe('会议2')
      expect(result[2].title).toBe('会议3')
    })

    it('应该返回副本而非原始数组', () => {
      addSchedule({ title: '会议', startTime: '2026-03-20T15:00:00', source: 'voice' })

      const result1 = getAllSchedules()
      const result2 = getAllSchedules()

      expect(result1).not.toBe(result2)
      expect(result1).toEqual(result2)
    })

    it('应该正确处理跨日期排序', () => {
      addSchedule({ title: '明天会议', startTime: '2026-03-20T15:00:00', source: 'voice' })
      addSchedule({ title: '今天会议', startTime: '2026-03-19T15:00:00', source: 'voice' })

      const result = getAllSchedules()

      expect(result[0].title).toBe('今天会议')
      expect(result[1].title).toBe('明天会议')
    })
  })

  describe('deleteSchedule', () => {
    it('应该成功删除存在的日程', () => {
      const created = addSchedule({ title: '会议', startTime: '2026-03-20T15:00:00', source: 'voice' })

      const result = deleteSchedule(created.id)

      expect(result).toBe(true)
      expect(getAllSchedules()).toHaveLength(0)
    })

    it('应该返回 false 当日程不存在', () => {
      const result = deleteSchedule('non-existent-id')

      expect(result).toBe(false)
    })

    it('应该只删除指定日程', () => {
      addSchedule({ title: '会议1', startTime: '2026-03-20T15:00:00', source: 'voice' })
      const toDelete = addSchedule({ title: '会议2', startTime: '2026-03-20T16:00:00', source: 'voice' })
      addSchedule({ title: '会议3', startTime: '2026-03-20T17:00:00', source: 'voice' })

      deleteSchedule(toDelete.id)

      const remaining = getAllSchedules()
      expect(remaining).toHaveLength(2)
      expect(remaining.find(s => s.id === toDelete.id)).toBeUndefined()
    })

    it('应该处理空数据库删除', () => {
      const result = deleteSchedule('any-id')

      expect(result).toBe(false)
    })
  })

  describe('数据完整性', () => {
    it('应该保持数据完整性 - 完整日程', () => {
      const input = {
        title: '完整会议',
        startTime: '2026-03-20T15:00:00',
        endTime: '2026-03-20T16:00:00',
        location: '会议室A',
        notes: '重要',
        source: 'voice' as const,
      }

      const result = addSchedule(input)

      expect(result).toEqual(expect.objectContaining({
        id: expect.any(String),
        title: input.title,
        startTime: input.startTime,
        endTime: input.endTime,
        location: input.location,
        notes: input.notes,
        source: input.source,
        createdAt: expect.any(String),
      }))
    })

    it('应该正确存储特殊字符', () => {
      const input = {
        title: '会议 <test>',
        startTime: '2026-03-20T15:00:00',
        notes: 'emoji 🎉',
        source: 'voice' as const,
      }

      const result = addSchedule(input)

      expect(result.title).toBe('会议 <test>')
      expect(result.notes).toBe('emoji 🎉')
    })

    it('应该正确处理长文本', () => {
      const longTitle = '会议' + 'a'.repeat(100)
      const longNotes = '备注' + 'b'.repeat(500)

      const result = addSchedule({
        title: longTitle,
        startTime: '2026-03-20T15:00:00',
        notes: longNotes,
        source: 'voice',
      })

      expect(result.title).toBe(longTitle)
      expect(result.notes).toBe(longNotes)
    })
  })
})
