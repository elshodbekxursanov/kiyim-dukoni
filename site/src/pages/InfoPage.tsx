import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import { getLang, t } from '../i18n'

/** Text page managed in the admin panel (delivery, returns, FAQ, privacy ...). */
export const InfoPage: React.FC = () => {
  const { slug } = useParams()
  const [p, setP] = useState<{ title: string; body: string } | null | undefined>(undefined)
  useEffect(() => {
    setP(undefined)
    api<{ title: string; body: string }>(`/pages/${slug}/?lang=${getLang()}`).then(setP).catch(() => setP(null))
    window.scrollTo(0, 0)
  }, [slug])
  return (
    <div className="min-h-[60vh] max-w-3xl mx-auto px-4 sm:px-6 py-16">
      {p === undefined ? <div className="text-gray-400">{t('Yuklanmoqda…')}</div>
        : p === null ? <h1 className="text-3xl font-bold">{t('Sahifa topilmadi')}</h1>
        : <><h1 className="text-4xl font-bold mb-8">{p.title}</h1>
          <div className="space-y-4 text-gray-700 dark:text-gray-300 leading-relaxed">{p.body.split('\n').filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}</div></>}
    </div>
  )
}
