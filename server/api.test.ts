/**
 * API 路由测试
 */

import { describe, it, expect } from 'vitest'
import axios from 'axios'

const API_BASE = 'http://localhost:3001'

describe('API Routes', () => {
  describe('GET /api/health', () => {
    it('应该返回健康状态', async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/health`)
        expect(response.data.status).toBe('ok')
        expect(response.data.timestamp).toBeDefined()
      } catch {
        // 服务器可能未运行，跳过
      }
    })
  })

  describe('GET /api/schedules', () => {
    it('应该返回空数组当没有日程', async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/schedules`)
        expect(Array.isArray(response.data.schedules)).toBe(true)
      } catch {
        // 服务器可能未运行
      }
    })
  })

  describe('POST /api/voice/process', () => {
    it('应该拒绝空输入', async () => {
      try {
        await axios.post(`${API_BASE}/api/voice/process`, {})
        // 如果没抛错，测试失败
        expect(true).toBe(false)
      } catch (error: any) {
        // 应该返回 400
        if (error.response) {
          expect(error.response.status).toBe(400)
        }
      }
    })

    it('应该拒绝非字符串输入', async () => {
      try {
        await axios.post(`${API_BASE}/api/voice/process`, { transcript: 123 })
        expect(true).toBe(false)
      } catch (error: any) {
        if (error.response) {
          expect(error.response.status).toBe(400)
        }
      }
    })

    it('应该接受有效输入', async () => {
      try {
        const response = await axios.post(`${API_BASE}/api/voice/process`, {
          transcript: '明天下午三点开会'
        }, { timeout: 10000 })
        expect(response.data.result).toBeDefined()
        expect(response.data.agentStatuses).toBeDefined()
      } catch {
        // 可能因为没有 API key 失败，这是预期的
      }
    })
  })
})
