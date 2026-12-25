import { useEffect, useState } from 'react'
import { Icon, IconSprite } from '../components/Icon'
import { t } from '../i18n'
import { loadPageFont, pageFontFamily } from '../lib/fonts'
import { downloadCardImage, renderShareCard, sendCardImage } from '../lib/shareImage'
import type { SharePayload } from '../lib/shareLink'

/** Страница в браузере телефона: картинка из мини-приложения и меню «Поделиться» (см. lib/shareLink) */
export function SharePage({ data }: { data: SharePayload }) {
  const [pic, setPic] = useState<{ blob: Blob; url: string } | null>(null)

  useEffect(() => {
    let url = '', live = true
    const { card, tajweed, theme, style } = data
    const draw = async () => {
      let arabicFont: string | undefined
      if (card.page) {
        // без шрифта страницы мусхафа вместо аята вышли бы чужие знаки — тогда рисуем только перевод
        arabicFont = await loadPageFont(card.page, tajweed, theme).then(() => pageFontFamily(card.page!, tajweed, theme), () => undefined)
      }
      const blob = await renderShareCard({ ...card, arabicFont }, style)
      if (!live) return
      url = URL.createObjectURL(blob)
      setPic({ blob, url })
    }
    draw().catch(() => { if (live) setPic(null) })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [data])

  return (
    <div className="shr-page">
      <IconSprite />
      {pic ? <img src={pic.url} alt={t('Предпросмотр')} /> : <div className="loading">{t('Рисую…')}</div>}
      <button className="bigbtn" disabled={!pic} onClick={() => { if (pic) sendCardImage(pic.blob, data.card.kind, data.caption).catch(() => {}) }}><Icon id="share" />{t('Отправить')}</button>
      <button className="bigbtn alt" disabled={!pic} onClick={() => { if (pic) downloadCardImage(pic.blob, data.card.kind) }}><Icon id="download" />{t('Сохранить')}</button>
    </div>
  )
}
