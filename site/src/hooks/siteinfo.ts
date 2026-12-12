import { useEffect, useState } from 'react'
import { api } from '../api'
import { getLang } from '../i18n'

export interface SiteInfo {
  phone: string; email: string; work_hours: string; address: string
  instagram_url: string; facebook_url: string; telegram_url: string; youtube_url: string; tiktok_url: string; maps_url: string
}
export interface PageLink { slug: string; title: string }

let cache: Promise<{ info: SiteInfo | null; pages: PageLink[] }> | null = null
const load = () => cache ??= Promise.all([
  api<SiteInfo>('/site/settings/?lang=' + getLang()).catch(() => null),
  api<PageLink[]>('/pages/?lang=' + getLang()).catch(() => [] as PageLink[]),
]).then(([info, pages]) => ({ info, pages }))

/** Footer / contact details and footer pages, editable by the shop owner in the admin panel. */
export function useSiteInfo() {
  const [s, setS] = useState<{ info: SiteInfo | null; pages: PageLink[] }>({ info: null, pages: [] })
  useEffect(() => { let on = true; load().then(r => on && setS(r)); return () => { on = false } }, [])
  return s
}
