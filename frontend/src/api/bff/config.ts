import { get } from './request'

export interface PublicConfig {
  aiEnabled: boolean
  aiConfigured: boolean
  mapConfigured: boolean
  model: string
  sunsetThreshold: number
  dailyUploadLimit: number
}

/** 获取脱敏公开配置（用于配置页状态卡片，不含任何 Key） */
export function getPublicConfig(): Promise<PublicConfig> {
  return get<PublicConfig>('/config/public')
}
