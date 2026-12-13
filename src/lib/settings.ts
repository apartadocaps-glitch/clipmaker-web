// Las claves de cada usuario se guardan solo en su navegador (nunca en nuestro servidor).
const GEMINI_KEY = 'clipmaker.geminiKey'
const POLL_KEY = 'clipmaker.pollinationsKey'

const get = (k: string) => localStorage.getItem(k) ?? ''
const set = (k: string, v: string) => (v.trim() ? localStorage.setItem(k, v.trim()) : localStorage.removeItem(k))

export const getGeminiKey = () => get(GEMINI_KEY)
export const setGeminiKey = (v: string) => set(GEMINI_KEY, v)
export const getPollinationsKey = () => get(POLL_KEY)
export const setPollinationsKey = (v: string) => set(POLL_KEY, v)
