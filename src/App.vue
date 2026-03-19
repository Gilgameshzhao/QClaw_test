<template>
  <div class="app">
    <!-- 头部 -->
    <header class="card">
      <h1>📅 Schedule AI</h1>
      <p style="color: var(--text-secondary); font-size: 14px;">
        语音日程管理 - Powered by Vercel AI SDK Multi-Agent
      </p>
    </header>

    <!-- Agent 状态面板 -->
    <section class="card" v-if="agentStatuses.length > 0">
      <h2>🤖 Agent 执行状态</h2>
      <div
        v-for="(status, index) in agentStatuses"
        :key="index"
        class="agent-status"
      >
        <div
          class="agent-icon"
          :class="status.agent"
        >
          {{ getAgentEmoji(status.agent) }}
        </div>
        <div class="agent-info">
          <div class="agent-name">{{ getAgentName(status.agent) }}</div>
          <div class="agent-message">{{ status.message }}</div>
        </div>
        <span
          class="status"
          :class="`status-${status.status}`"
        >
          {{ getStatusText(status.status) }}
          <span v-if="status.status === 'running'" class="spinner"></span>
        </span>
      </div>
    </section>

    <!-- 结果消息 -->
    <div
      v-if="result"
      class="result-message"
      :class="result.success ? 'result-success' : 'result-error'"
    >
      {{ result.message }}
    </div>

    <!-- 语音输入 -->
    <section class="card">
      <h2>🎤 语音输入</h2>
      <div style="display: flex; gap: 8px; margin-bottom: 12px;">
        <button
          class="btn"
          :class="isRecording ? 'btn-danger' : 'btn-primary'"
          @click="toggleRecording"
          :disabled="isProcessing"
        >
          {{ isRecording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
        </button>
      </div>

      <!-- 实时识别文本 -->
      <div v-if="transcript" style="padding: 12px; background: #f3f4f6; border-radius: 8px;">
        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">识别结果:</div>
        {{ transcript }}
      </div>

      <!-- 手动输入 -->
      <div style="margin-top: 16px;">
        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">
          或手动输入文字:
        </div>
        <input
          v-model="manualInput"
          class="input"
          placeholder="例如: 明天下午3点开会"
          @keyup.enter="processManualInput"
          :disabled="isProcessing"
        />
        <button
          class="btn btn-primary"
          style="width: 100%; margin-top: 8px;"
          @click="processManualInput"
          :disabled="isProcessing || !manualInput.trim()"
        >
          {{ isProcessing ? '处理中...' : '处理' }}
        </button>
      </div>
    </section>

    <!-- 日程列表 -->
    <section class="card">
      <h2>📋 我的日程</h2>
      <button
        class="btn"
        style="width: 100%; margin-bottom: 12px; background: #f3f4f6;"
        @click="loadSchedules"
      >
        🔄 刷新
      </button>

      <div v-if="schedules.length === 0" class="empty">
        暂无日程，点击上方开始添加
      </div>

      <div v-else>
        <div
          v-for="schedule in schedules"
          :key="schedule.id"
          class="schedule-item"
        >
          <div class="schedule-content">
            <div class="schedule-title">{{ schedule.title }}</div>
            <div class="schedule-time">
              🕐 {{ formatTime(schedule.startTime) }}
              <span v-if="schedule.endTime">
                - {{ formatTime(schedule.endTime) }}
              </span>
            </div>
            <div v-if="schedule.location" class="schedule-location">
              📍 {{ schedule.location }}
            </div>
            <div v-if="schedule.notes" class="schedule-location">
              📝 {{ schedule.notes }}
            </div>
          </div>
          <button
            class="btn btn-danger"
            style="padding: 8px 12px; font-size: 12px;"
            @click="handleDelete(schedule.id)"
          >
            删除
          </button>
        </div>
      </div>
    </section>

    <!-- Agent Trace (调试/学习面板) -->
    <section class="card" v-if="result?.agentTrace?.length">
      <h2>🔍 Agent 执行链路 (学习)</h2>
      <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 12px;">
        展示 Multi-Agent 系统中各 Agent 的输入输出，帮助理解流程
      </div>
      <div
        v-for="(trace, index) in result.agentTrace"
        :key="index"
        style="padding: 12px; background: #f9fafb; border-radius: 8px; margin-bottom: 8px;"
      >
        <div style="font-weight: 600; margin-bottom: 8px;">
          {{ getAgentEmoji(trace.agent) }} {{ getAgentName(trace.agent) }}
          <span style="float: right; color: var(--text-secondary);">
            {{ trace.durationMs }}ms
          </span>
        </div>
        <details>
          <summary style="cursor: pointer; color: var(--primary);">查看详情</summary>
          <pre style="margin-top: 8px; font-size: 11px; overflow-x: auto; white-space: pre-wrap;">{{ JSON.stringify(trace, null, 2) }}</pre>
        </details>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'
import type { ScheduleItem, AgentStatus, OrchestratorResult } from './types'

// API Base URL
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'

// 状态
const isRecording = ref(false)
const isProcessing = ref(false)
const transcript = ref('')
const manualInput = ref('')
const schedules = ref<ScheduleItem[]>([])
const agentStatuses = ref<AgentStatus[]>([])
const result = ref<OrchestratorResult | null>(null)

// Web Speech API
let recognition: SpeechRecognition | null = null

onMounted(() => {
  initSpeechRecognition()
  loadSchedules()
})

/**
 * 初始化语音识别
 */
function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

  if (!SpeechRecognition) {
    console.warn('浏览器不支持 Web Speech API')
    return
  }

  recognition = new SpeechRecognition()
  recognition.continuous = false
  recognition.interimResults = true
  recognition.lang = 'zh-CN'

  recognition.onresult = (event) => {
    const current = event.resultIndex
    transcript.value = event.results[current][0].transcript
  }

  recognition.onend = () => {
    isRecording.value = false
    // 如果有识别结果，自动处理
    if (transcript.value.trim()) {
      processInput(transcript.value)
    }
  }

  recognition.onerror = (event) => {
    console.error('语音识别错误:', event.error)
    isRecording.value = false
  }
}

/**
 * 切换录音状态
 */
function toggleRecording() {
  if (isRecording.value) {
    recognition?.stop()
  } else {
    transcript.value = ''
    recognition?.start()
    isRecording.value = true
  }
}

/**
 * 处理手动输入
 */
function processManualInput() {
  if (manualInput.value.trim()) {
    processInput(manualInput.value)
    manualInput.value = ''
  }
}

/**
 * 发送到后端处理
 */
async function processInput(text: string) {
  isProcessing.value = true
  agentStatuses.value = []
  result.value = null

  try {
    const response = await axios.post(`${API_BASE}/api/voice/process`, {
      transcript: text
    })

    agentStatuses.value = response.data.agentStatuses
    result.value = response.data.result

    // 如果成功，刷新日程列表
    if (response.data.result.success) {
      loadSchedules()
    }
  } catch (error) {
    console.error('处理失败:', error)
    result.value = {
      success: false,
      message: error instanceof Error ? error.message : '处理失败',
      agentTrace: []
    }
  } finally {
    isProcessing.value = false
  }
}

/**
 * 加载日程列表
 */
async function loadSchedules() {
  try {
    const response = await axios.get(`${API_BASE}/api/schedules`)
    schedules.value = response.data.schedules
  } catch (error) {
    console.error('加载日程失败:', error)
  }
}

/**
 * 删除日程
 */
async function handleDelete(id: string) {
  try {
    await axios.delete(`${API_BASE}/api/schedules/${id}`)
    loadSchedules()
  } catch (error) {
    console.error('删除失败:', error)
  }
}

/**
 * 格式化时间
 */
function formatTime(isoString: string): string {
  const date = new Date(isoString)
  return date.toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * 获取 Agent 名称
 */
function getAgentName(agent: string): string {
  const names: Record<string, string> = {
    orchestrator: 'Orchestrator (调度)',
    intent: 'Intent Agent (意图识别)',
    validator: 'Validator Agent (验证)',
    schedule: 'Schedule Agent (写入)',
  }
  return names[agent] || agent
}

/**
 * 获取 Agent Emoji
 */
function getAgentEmoji(agent: string): string {
  const emojis: Record<string, string> = {
    orchestrator: '🎛️',
    intent: '🎯',
    validator: '✅',
    schedule: '💾',
  }
  return emojis[agent] || '🤖'
}

/**
 * 获取状态文本
 */
function getStatusText(status: string): string {
  const texts: Record<string, string> = {
    idle: '等待',
    running: '处理中',
    done: '完成',
    error: '错误',
  }
  return texts[status] || status
}
</script>
