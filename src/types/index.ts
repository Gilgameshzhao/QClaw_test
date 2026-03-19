/**
 * 全局类型定义
 * 这里定义了整个应用中使用的所有 TypeScript 类型
 */

// ============================================================
// 日程相关类型
// ============================================================

/** 日程条目 */
export interface ScheduleItem {
  id: string
  title: string          // 事件标题
  startTime: string      // ISO 8601 格式: "2026-03-19T14:00:00"
  endTime?: string       // 可选的结束时间
  location?: string      // 地点
  notes?: string         // 备注
  createdAt: string      // 创建时间
  source: 'voice' | 'text'  // 输入来源
}

/** 创建日程的输入（不含 id 和 createdAt）*/
export type CreateScheduleInput = Omit<ScheduleItem, 'id' | 'createdAt'>

// ============================================================
// Agent 相关类型
// ============================================================

/**
 * Agent 处理状态
 * 用于前端展示 Agent 的实时处理进度
 */
export interface AgentStatus {
  agent: AgentName
  status: 'idle' | 'running' | 'done' | 'error'
  message?: string
  result?: unknown
}

/** Agent 名称枚举 */
export type AgentName =
  | 'orchestrator'   // 总调度 Agent
  | 'intent'         // 意图识别 Agent
  | 'validator'      // 验证 Agent
  | 'schedule'       // 日程写入 Agent

// ============================================================
// Intent Agent 输出类型
// ============================================================

/**
 * 意图识别结果
 * Intent Agent 分析用户输入后返回的结构化数据
 */
export interface IntentResult {
  /** 是否是"添加日程"的意图 */
  isAddSchedule: boolean
  /** 置信度 0-1 */
  confidence: number
  /** 提取的日程信息（仅当 isAddSchedule=true 时有值）*/
  extracted?: {
    title: string
    startTime: string      // ISO 8601
    endTime?: string
    location?: string
    notes?: string
  }
  /** 如果不是添加日程，说明原因 */
  reason?: string
}

// ============================================================
// Validator Agent 输出类型
// ============================================================

/**
 * 验证结果
 * Validator Agent 检查日程数据合法性后返回
 */
export interface ValidationResult {
  isValid: boolean
  errors: string[]         // 错误列表
  warnings: string[]       // 警告列表（不阻止保存）
  normalizedData?: CreateScheduleInput  // 标准化后的数据
}

// ============================================================
// Orchestrator 输出类型
// ============================================================

/**
 * 整个 Multi-Agent 流程的最终结果
 * Orchestrator 汇总所有子 Agent 的结果后返回
 */
export interface OrchestratorResult {
  success: boolean
  schedule?: ScheduleItem   // 成功时返回创建的日程
  message: string           // 给用户看的消息
  agentTrace: AgentTrace[]  // Agent 执行链路（用于学习/调试）
}

/**
 * Agent 执行追踪记录
 * 记录每个 Agent 的输入、输出和耗时，帮助理解 Multi-Agent 流程
 */
export interface AgentTrace {
  agent: AgentName
  input: unknown
  output: unknown
  durationMs: number
  tokensUsed?: number
  rawResponse?: string  // LLM 原始响应（用于调试）
}

// ============================================================
// API 请求/响应类型
// ============================================================

export interface ProcessVoiceRequest {
  transcript: string   // 语音识别后的文字
}

export interface ProcessVoiceResponse {
  result: OrchestratorResult
  agentStatuses: AgentStatus[]
}

export interface GetSchedulesResponse {
  schedules: ScheduleItem[]
}
