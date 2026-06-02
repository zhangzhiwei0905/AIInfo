export type DiagnosticCode = 'NETWORK' | 'HTTP' | 'PARSE' | 'EMPTY' | 'CONFIG'

export interface SourceDiagnostic {
  code: DiagnosticCode
  message: string
  rawError?: string
}

export class DiagnosticError extends Error {
  constructor(
    public readonly code: DiagnosticCode,
    message: string,
    public readonly rawError?: string,
  ) {
    super(message)
    this.name = 'DiagnosticError'
  }
}

const PREFIX_RE = /^\[(NETWORK|HTTP|PARSE|EMPTY|CONFIG)\]\s*(.*)$/

export function encodeDiagnostic(diagnostic: SourceDiagnostic): string {
  const firstLine = `[${diagnostic.code}] ${diagnostic.message}`
  return diagnostic.rawError ? `${firstLine}\n${diagnostic.rawError}` : firstLine
}

export function parseDiagnostic(value: string | null | undefined): SourceDiagnostic | null {
  if (!value) return null
  const [firstLine, ...raw] = value.split('\n')
  const match = firstLine.match(PREFIX_RE)
  if (!match) {
    return { code: 'NETWORK', message: firstLine, rawError: value }
  }
  const [, code, message] = match
  return {
    code: code as DiagnosticCode,
    message: message || firstLine,
    rawError: raw.length ? raw.join('\n') : undefined,
  }
}

export function diagnosticFromUnknown(err: unknown): SourceDiagnostic {
  if (err instanceof DiagnosticError) {
    return { code: err.code, message: err.message, rawError: err.rawError }
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return { code: 'NETWORK', message: 'Request timed out', rawError: err.message }
  }
  if (err instanceof Error) {
    return { code: 'NETWORK', message: err.message, rawError: err.stack ?? err.message }
  }
  return { code: 'NETWORK', message: String(err), rawError: String(err) }
}

export function suggestionForDiagnostic(code: DiagnosticCode): string {
  switch (code) {
    case 'NETWORK':
      return '检查本地网络、代理或目标站访问限制，也可以更换 Feed 地址。'
    case 'HTTP':
      return '检查 HTTP 状态码；如果是 403/404，建议替换 Feed 地址或禁用该来源。'
    case 'PARSE':
      return '该地址返回内容无法按 RSS/Atom/JSON 解析，建议替换为标准 RSS 地址。'
    case 'EMPTY':
      return '抓取成功但没有解析到条目，确认地址是 Feed，或检查筛选条件是否过窄。'
    case 'CONFIG':
      return '补全该来源需要的 URL 或配置字段后再测试抓取。'
  }
}
