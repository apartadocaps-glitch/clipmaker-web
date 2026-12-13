// Las claves de cada usuario se guardan solo en su navegador (nunca en nuestro servidor).
const k = (n: string) => `clipmaker.${n}`
const get = (n: string) => localStorage.getItem(k(n)) ?? ''
const set = (n: string, v: string) => (v.trim() ? localStorage.setItem(k(n), v.trim()) : localStorage.removeItem(k(n)))

export const getGeminiKey = () => get('geminiKey')
export const setGeminiKey = (v: string) => set('geminiKey', v)
export const getPollinationsKey = () => get('pollinationsKey')
export const setPollinationsKey = (v: string) => set('pollinationsKey', v)
export const getGroqKey = () => get('groqKey')
export const setGroqKey = (v: string) => set('groqKey', v)
export const getHfToken = () => get('hfToken')
export const setHfToken = (v: string) => set('hfToken', v)
