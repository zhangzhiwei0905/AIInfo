export const CONTROLLED_TAGS = [
  'LLM', '多模态', 'Agent', '推理', '开源', '芯片', '产品', '安全', '研究', '机器人',
] as const

export type ControlledTag = typeof CONTROLLED_TAGS[number]
