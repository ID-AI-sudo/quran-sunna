// Линии прописей для всех букв: открывает scripts/writing-tool.html в Edge (без окна), забирает посчитанные линии
// и пишет src/lib/tajweedWriting.json. Буквы ا ر ز — ручные (в CFG инструмента), их не трогаем.
// Запуск: node scripts/build-writing.mjs
import { execSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FILE = join(root, 'src/lib/tajweedWriting.json')
const LETTERS = 'مت نيب كلوه فق شسث صط جخح غع دضذظ'.replace(/ /g, '')
const BROWSERS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
const browser = BROWSERS.find(existsSync)
if (!browser) throw new Error('Нужен Edge или Chrome')
const profile = join(tmpdir(), `writing-profile-${Date.now()}`)
const url = pathToFileURL(join(root, 'scripts/writing-tool.html')).href + '?auto=' + encodeURIComponent(LETTERS)
// Edge без окна + протокол отладки (вывод страницы Edge в Windows в консоль не отдаёт)
const PORT = 9333
const proc = spawn(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 60 && !target; i++) { await sleep(500); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page') } catch { /* ещё запускается */ } }
if (!target) throw new Error('Edge не запустился')
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0
const wait = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m.result); wait.delete(m.id) } })
const send = (method, params = {}) => new Promise((r) => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })) })
await send('Page.navigate', { url })
let out = null
for (let i = 0; i < 240 && !out; i++) {
  await sleep(500)
  const r = await send('Runtime.evaluate', { expression: "document.title === 'ready' ? JSON.stringify(window.OUT) : ''", returnByValue: true })
  if (r?.result?.value) out = r.result.value
}
ws.close()
// закрываем всё дерево процессов браузера, иначе он держит профиль (сотни МБ) и тот копится во временной папке
if (process.platform === 'win32') { try { execSync(`taskkill /T /F /PID ${proc.pid}`, { stdio: 'ignore' }) } catch { /* уже закрыт */ } } else proc.kill()
await sleep(800)
try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }) } catch { console.warn('Не удалось удалить временный профиль, удалите вручную:', profile) }
if (!out) throw new Error('Инструмент не отдал результат')
const auto = JSON.parse(out)
const all = JSON.parse(readFileSync(FILE, 'utf8'))
for (const [ch, forms] of Object.entries(auto)) all[ch] = forms
const ORDER = 'ا ر ز م ت ن ي ب ك ل و ه ف ق ش س ث ص ط ج خ ح غ ع د ض ذ ظ'.split(' ')
const keys = Object.keys(all).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
writeFileSync(FILE, '{\n' + keys.map((ch) => ' ' + JSON.stringify(ch) + ': {\n' + Object.entries(all[ch]).map(([p, v]) => '  ' + JSON.stringify(p) + ': ' + JSON.stringify(v)).join(',\n') + '\n }').join(',\n') + '\n}\n')
console.log('Готово:', keys.length, 'букв,', keys.reduce((n, ch) => n + Object.keys(all[ch]).length, 0), 'форм')
