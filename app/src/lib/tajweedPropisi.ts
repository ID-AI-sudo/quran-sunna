// Листы прописей для печати: по одному на урок букв (собираются scripts/build-propisi.mjs — там тот же список файлов)
import { DATA_BASE } from './data'

export const PROPISI = [
  { file: 'alif-ro', letters: 'ار', title: 'алиф и ро' },
  { file: 'zay-mim-ta', letters: 'زمت', title: 'зай, мим, та' },
  { file: 'nun-ya-ba', letters: 'نيب', title: 'нун, я, ба' },
  { file: 'kyaf-lyam-vau-ha', letters: 'كلوه', title: 'кяф, лям, вау, һа' },
  { file: 'fa-qof', letters: 'فق', title: 'фа и қоф' },
  { file: 'shin-sin-tha', letters: 'شسث', title: 'щин, син, ҫа' },
  { file: 'sod-to', letters: 'صط', title: 'с̲од и т̲о' },
  { file: 'jim-kho-ha', letters: 'جخح', title: 'джим, ҳо, ха' },
  { file: 'ghoyn-ayn', letters: 'غع', title: 'ғойн и ъайн' },
  { file: 'dal-dod-dhal-zo', letters: 'دضذظ', title: 'даль, д̲од, ҙаль, з̲о' },
]

export const propisiUrl = (file: string) => `${DATA_BASE}tajweed/propisi/${file}.pdf`
/** файл листа с этой буквой */
export const propisiOf = (ch: string) => PROPISI.find((p) => p.letters.includes(ch))?.file
