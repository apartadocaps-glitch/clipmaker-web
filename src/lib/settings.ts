// La clave de IA de cada usuario se guarda solo en su navegador (nunca en nuestro servidor).
const GEMINI_KEY = 'clipmaker.geminiKey'

export const getGeminiKey = () => localStorage.getItem(GEMINI_KEY) ?? ''
export const setGeminiKey = (k: string) =>
  k.trim() ? localStorage.setItem(GEMINI_KEY, k.trim()) : localStorage.removeItem(GEMINI_KEY)
