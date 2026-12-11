// Языки интерфейса
export type Lang = 'ru' | 'en' | 'ar' | 'tr' | 'kk' | 'uz' | 'tt' | 'uk' | 'ce'
export interface LangInfo {
  id: Lang
  /** название на самом языке */
  native: string
  /** письмо справа налево */
  rtl?: boolean
}
