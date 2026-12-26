import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadEncLinks, type EncLink } from '../../lib/hadith'
import { haptic } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { t } from '../../i18n'

const SHORT: Record<string, string> = { bukhari: 'аль-Бухари', sharkasi: 'аль-Бухари', muslim: 'Муслим', riyad: 'Рияд ас-Салихин', nawawi: '40 хадисов ан-Навави' }

/** «Где найти»: в каких сборниках приложения есть этот хадис «Энциклопедии» — с номером; нажатие открывает его там */
export function EncWhere({ id, className = '' }: { id: number; className?: string }) {
  const nav = useNavigate()
  const ver = useStore((s) => s.hdBukhari)
  const [links, setLinks] = useState<EncLink[]>([])
  useEffect(() => { let on = true; loadEncLinks(id).then((l) => on && setLinks(l)).catch(() => {}); return () => { on = false } }, [id])
  // из двух версий аль-Бухари — та, что выбрана в настройках
  const shown = links.filter(([c]) => c !== (ver === 'sharkasi' ? 'bukhari' : 'sharkasi'))
  if (!shown.length) return null
  return (
    <div className={'enc-where ' + className}>
      <span>{t('Где найти:')}</span>
      {shown.map(([c, b, i, no]) => (
        <button key={c} onClick={(e) => { e.stopPropagation(); haptic.tap(); nav(`/hadith/c/${c}/${b}?i=${i}`) }}>
          {t(SHORT[c] ?? c)}{no ? `, № ${no}` : ''}
        </button>
      ))}
    </div>
  )
}
