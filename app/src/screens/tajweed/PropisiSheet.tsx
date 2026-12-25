import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { PROPISI, propisiUrl } from '../../lib/tajweedPropisi'
import { haptic, openFile } from '../../lib/telegram'
import { t } from '../../i18n'

/** Листы прописей для печати: все буквы одним файлом или по урокам */
export function PropisiSheet({ onClose }: { onClose: () => void }) {
  const open = (file: string) => { haptic.tap(); openFile(propisiUrl(file)) }
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Прописи для печати')} sub={t('PDF, лист А4')} onClose={onClose} />
      <div className="tj-pdfs">
        <button className="all" onClick={() => open('vse-bukvy')}><Icon id="download" /><span><b>{t('Все буквы одним файлом')}</b></span></button>
        {PROPISI.map((p) => (
          <button key={p.file} onClick={() => open(p.file)}><Icon id="download" /><span><b dir="rtl">{[...p.letters].join(' ')}</b><small>{t(p.title)}</small></span></button>
        ))}
      </div>
    </Sheet>
  )
}
