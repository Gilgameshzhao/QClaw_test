/**
 * 阿里云百炼模型配置
 *
 * Vercel AI SDK 通过 @ai-sdk/openai-compatible 支持任何兼容 OpenAI 格式的 API。
 * 阿里云百炼提供了 OpenAI 兼容接口，所以可以直接使用。
 *
 * 官方文档: https://bailian.console.aliyun.com/
 * 
 * 注意：阿里云百炼的 qwen 模型对结构化输出的支持有限，
 * 可能会返回 snake_case 的字段名。我们在各个 Agent 中处理这个问题。
 */

import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import * as dotenv from 'dotenv'

dotenv.config()

// 验证必要的环境变量
const apiKey = process.env.DASHSCOPE_API_KEY
const baseURL = process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1'
const modelName = process.env.DASHSCOPE_MODEL || 'qwen-plus'

if (!apiKey || apiKey === 'your_dashscope_api_key_here') {
  console.warn('[Config] ⚠️  DASHSCOPE_API_KEY 未设置，请在 .env 文件中填入你的 API Key')
}

/**
 * 创建阿里云百炼 Provider
 *
 * createOpenAICompatible 是 Vercel AI SDK 提供的工厂函数，
 * 用于创建兼容 OpenAI 格式的模型 Provider。
 * 只需要提供 baseURL 和 apiKey，就能接入任何兼容 OpenAI 的服务。
 */
export const dashscope = createOpenAICompatible({
  name: 'dashscope',
  baseURL,
  apiKey: apiKey || 'placeholder',
})

/**
 * 获取模型实例
 *
 * 在 Vercel AI SDK 中，模型是通过 provider(modelName) 的方式获取的。
 * 这里封装成函数，方便在不同 Agent 中使用不同模型（如 qwen-turbo 更快，qwen-max 更准）
 */
export function getModel(model?: string) {
  return dashscope(model || modelName)
}

export { modelName, baseURL }
