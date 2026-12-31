// 구운 소리 파일(출처: assets/snd/SOURCES.md)
import info from '../assets/snd/bank.json'
const files = import.meta.glob('../assets/snd/*.mp3', { eager: true, query: '?inline', import: 'default' })
export const INFO = info
export const FILE = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop().slice(0, -4), v]))
