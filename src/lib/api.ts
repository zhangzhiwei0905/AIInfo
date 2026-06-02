export interface Meta { total: number; page: number; limit: number }

export function ok<T>(data: T, meta?: Meta) {
  return meta
    ? { success: true as const, data, error: null, meta }
    : { success: true as const, data, error: null }
}

export function fail(error: string) {
  return { success: false as const, data: null, error }
}
