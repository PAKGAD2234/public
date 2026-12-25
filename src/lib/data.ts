import { supabase } from './supabase'
import type { Category, Plan, Template, TemplateConfig } from './types'

const TEMPLATE_SELECT = '*, plan:plans(*), category:categories(*), version:template_versions!templates_current_version_fk(id, version, config)'

export async function fetchTemplates(opts: { includeDrafts?: boolean } = {}): Promise<Template[]> {
  let q = supabase.from('templates').select(TEMPLATE_SELECT).order('sort_order')
  if (!opts.includeDrafts) q = q.eq('status', 'published')
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as Template[]
}

export async function fetchTemplate(idOrSlug: string): Promise<Template | null> {
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug)
  const { data, error } = await supabase.from('templates').select(TEMPLATE_SELECT)
    .eq(isUuid ? 'id' : 'slug', idOrSlug).maybeSingle()
  if (error) throw error
  return data as unknown as Template | null
}

export async function fetchConfigForVersion(versionId: string): Promise<TemplateConfig> {
  const { data } = await supabase.from('template_versions').select('config').eq('id', versionId).maybeSingle()
  return (data?.config ?? {}) as TemplateConfig
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await supabase.from('categories').select('*').order('sort_order')
  return (data ?? []) as Category[]
}

export async function fetchPlans(): Promise<Plan[]> {
  const { data } = await supabase.from('plans').select('*').order('sort_order')
  return (data ?? []) as Plan[]
}

export async function fetchSetting<T = Record<string, string>>(key: string): Promise<T | null> {
  const { data } = await supabase.from('settings').select('value').eq('key', key).maybeSingle()
  return (data?.value ?? null) as T | null
}

export function errMsg(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: string }).message)
  return 'เกิดข้อผิดพลาด ลองใหม่อีกครั้งนะ'
}
