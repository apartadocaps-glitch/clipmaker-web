// Plantillas de historias (se activan en la Fase 3).
export type Template = { id: string; name: string; emoji: string; desc: string }

export const TEMPLATES: Template[] = [
  { id: 'animales', name: 'Novela de animales', emoji: '🐾', desc: 'Animales con emociones humanas, drama y final con giro.' },
  { id: 'frutas', name: 'Novela de frutas', emoji: '🍓', desc: 'Frutas y verduras con personalidad en historias de amor y traición.' },
  { id: 'drama', name: 'Drama familiar', emoji: '🎭', desc: 'Historias de familia, celos, secretos y reconciliación.' },
  { id: 'moraleja', name: 'Historias con moraleja', emoji: '📖', desc: 'Cuentos cortos que terminan con una enseñanza.' },
  { id: 'infantil', name: 'Cuentos infantiles', emoji: '🧸', desc: 'Historias tiernas y seguras para niños.' },
  { id: 'stickman', name: 'Animación stickman', emoji: '🕺', desc: 'Monigotes en situaciones graciosas o explicativas.' },
  { id: 'explicativo', name: 'Video explicativo', emoji: '💡', desc: 'Explica un tema en 60 segundos con imágenes.' },
  { id: 'ingles', name: 'Aprende inglés', emoji: '🇺🇸', desc: 'Frases y palabras en inglés con pronunciación.' },
  { id: 'asmr', name: 'ASMR relajante', emoji: '🎧', desc: 'Sonidos y escenas tranquilas para relajarse.' },
  { id: 'familia', name: 'Familia que conmueve', emoji: '❤️', desc: 'Momentos emotivos que la gente comparte.' },
]
