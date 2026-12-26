import { Icon } from '../../components/Icon'
import { haptic, openTeacher } from '../../lib/telegram'
import { t } from '../../i18n'

/** Строка-кнопка под описанием ступеней 1 и 2: книга, по которой объяснены правила; ведёт в канал о книге */
export function TeacherLine() {
  return (
    <button className="tj-by" onClick={() => { haptic.tap(); openTeacher() }}>
      <Icon id="book" /><span>{t('«Уроки таджвида» — о книге и авторе')}</span><Icon id="right" />
    </button>
  )
}
