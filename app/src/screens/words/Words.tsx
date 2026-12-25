import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { FreqTab } from './FreqTab'
import { GrammarTab } from './GrammarTab'
import { ConceptsTab } from './ConceptsTab'
import { TopicsTab } from './TopicsTab'
import { t } from '../../i18n'

type Tab = 'freq' | 'grammar' | 'concepts' | 'topics'
const SECTIONS = {
  words: { title: t('Слова Корана'), sub: t('Частота и грамматика'), tabs: [['freq', t('Частые слова')], ['grammar', t('Грамматика')]] as [Tab, string][] },
  meaning: { title: t('Смысл Корана'), sub: t('Понятия и темы'), tabs: [['topics', t('Темы')], ['concepts', t('Понятия')]] as [Tab, string][] },
}

/** «Слова Корана» (частые слова, грамматика) и «Смысл Корана» (темы, понятия) — на данных Quranic Arabic Corpus и QUL */
export default function Words({ section }: { section: 'words' | 'meaning' }) {
  const nav = useNavigate()
  const sec = SECTIONS[section]
  const state = useLocation().state as { concept?: string; topic?: number } | null
  const concept = state?.concept ?? null // пришли из аята или слова: открыть это понятие
  const topic = state?.topic ?? null // или эту тему
  const [tab, setTab] = useState<Tab>(section === 'words' ? 'freq' : concept ? 'concepts' : 'topics')
  const [fold, setFold] = useState(false) // свёрнуты ли вкладки под названием
  return (
    <div className="screen words">
      <div className="words-head">
        <div className="topbar">
          <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
          <div className="ttl"><b>{sec.title}</b><span>{sec.sub}</span></div>
          <button className={'icon-btn fold' + (fold ? ' on' : '')} onClick={() => setFold(!fold)} aria-label={fold ? t('Показать разделы') : t('Свернуть разделы')} aria-expanded={!fold}><Icon id="down" /></button>
        </div>
        {!fold && (
          <div className="wd-tabs">
            {sec.tabs.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
          </div>
        )}
      </div>
      {tab === 'freq' ? <FreqTab /> : tab === 'grammar' ? <GrammarTab /> : tab === 'concepts' ? <ConceptsTab focus={concept} /> : <TopicsTab focus={topic} />}
    </div>
  )
}
