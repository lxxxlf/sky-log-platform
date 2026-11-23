import { config } from '../config.js'
import type { ChatRequest, ChatResult } from '../types.js'
import { chatOnce } from './deepseek.js'

/** 智能助手等待 DeepSeek 的最长时间；超时即返回规则答案 */
export const CHAT_TIMEOUT_MS = 5000

type Context = ChatRequest['context']

function contextText(context: Context): string {
  if (context === undefined) return ''
  if (typeof context === 'string') return context.trim()
  try {
    return JSON.stringify(context)
  } catch {
    return ''
  }
}

/**
 * 规则答案：无 Key / 超时 / 上游异常时的兜底，保证断网也有答案。
 * 复用知识库与 Helpers 中的口径，不虚构实时数据。
 */
export function ruleAnswer(question: string, context?: Context): string {
  const q = question.trim()
  const hit = (...keywords: string[]) => keywords.some((k) => q.includes(k))

  let answer: string
  if (hit('晚霞', '霞光', '出片')) {
    answer =
      '判断晚霞看三件事：① 中高云 4—7 成提供染色介质；② 低云少于 3 成、通透；③ 降水量接近 0、风速小于 15 km/h。本平台的晚霞出片指数就是按这套口径加权计算的。'
  } else if (hit('火烧云')) {
    answer =
      '火烧云是晚霞的高配版：低角度阳光把中高云染成橙红。出片指数 ≥80 的日期更值得蹲守，日落前 40 分钟到场，对准云底测光并压 0.7—1 EV。'
  } else if (hit('参数', '相机', '拍照', '曝光', '怎么拍')) {
    answer =
      '拍晚霞建议 f/8—f/11、ISO 100—400、快门 1/60s 起步，三脚架固定后手动对焦无穷远；曝光补偿 -0.3EV 至 -0.7EV 保住高光，逆光时用包围曝光。'
  } else if (hit('云量', '云层', '卷云', '积云', '层积云')) {
    answer =
      '总云量 0—2 成是晴、3—7 成多云、8—10 成阴。卷云由冰晶组成、呈丝缕状；积云是块状「花椰菜」；层积云常成片铺满天空。晚霞最佳组合是低云少、中高云适中。'
  } else if (hit('星空', '银河')) {
    answer =
      '拍星空要避开强月光，云量低于 3 成、光污染少时最佳；f/2.8、ISO 3200、快门 20s 起步，用三脚架并手动对焦到无穷远。'
  } else if (hit('蓝调', '暮色')) {
    answer =
      '蓝调时刻是日落后约 15—40 分钟，天空深蓝与地面暖灯亮度接近，适合城市天际线。f/5.6—f/8、8—15s、ISO 400—800 配合三脚架。'
  } else if (hit('防潮', '保养', '镜头')) {
    answer =
      '潮湿环境回来后先把镜头放进防潮箱并放干燥剂；清洁顺序是气吹 → 镜头布 → 清洁液，避免用纸巾擦拭造成划痕。'
  } else {
    answer =
      '我可以从这些角度帮你：晚霞成因与判断标准、拍摄参数建议、云量与云型的关系、蓝调与星空时机、器材保养。你的记录都绑定了温度、云量分项、风速与能见度，可以据此做趋势分析。'
  }

  const extra = contextText(context)
  return extra ? `${answer}\n（结合你提供的上下文：${extra.slice(0, 160)}）` : answer
}

/**
 * 智能助手统一入口：有 Key 先问 DeepSeek，5 秒内没拿到答案就降级规则引擎。
 * 不向上抛异常——调用方永远拿得到 answer。
 */
export async function answerChat(req: ChatRequest): Promise<ChatResult> {
  const fallback = (): ChatResult => ({
    answer: ruleAnswer(req.question, req.context),
    engine: 'rule',
    fallback: true,
  })

  if (!config.aiAvailable || !config.DEEPSEEK_API_KEY) return fallback()

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS)
  try {
    const extra = contextText(req.context)
    const answer = await chatOnce(
      [
        {
          role: 'system',
          content:
            '你是「天空观测台」的晚霞摄影顾问。用简洁中文回答，控制在 160 字内，不编造实时观测数据。',
        },
        {
          role: 'user',
          content: extra ? `问题：${req.question}\n上下文：${extra}` : req.question,
        },
      ],
      controller.signal,
    )
    return { answer, engine: 'deepseek', fallback: false }
  } catch {
    return fallback()
  } finally {
    clearTimeout(timer)
  }
}
