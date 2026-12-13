import { useEffect, useRef } from 'react'
import { CAPTION_STYLES, LAYOUTS, POSITIONS, drawCaption, type CaptionStyle, type ClipLook } from '../lib/captionStyles'

function Preview({ style, pos }: { style: CaptionStyle; pos: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, 0, c.height)
    g.addColorStop(0, '#3a4a6b'); g.addColorStop(1, '#1b2233')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)
    drawCaption(ctx, c.width, c.height, 'Esto cambió mi vida para siempre', 0.45, style, pos)
  }, [style, pos])
  return <canvas ref={ref} width={180} height={320} className="preview" />
}

export default function StylePicker({ look, onChange }: { look: ClipLook; onChange: (l: ClipLook) => void }) {
  return (
    <div className="card">
      <h3>🎨 Plantilla de subtítulos</h3>
      <div className="styles">
        {CAPTION_STYLES.map((s) => (
          <button key={s.id} className={`stylebtn ${look.caption === s.id ? 'sel' : ''}`} onClick={() => onChange({ ...look, caption: s.id })}>
            <Preview style={s} pos={0.5} />
            <small>{s.name}</small>
          </button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <label>Diseño del video<select value={look.layout} onChange={(e) => onChange({ ...look, layout: e.target.value })}>{LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        <label>Posición del subtítulo<select value={look.pos} onChange={(e) => onChange({ ...look, pos: +e.target.value })}>{POSITIONS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</select></label>
      </div>
      <p className="muted">{LAYOUTS.find((l) => l.id === look.layout)?.desc}</p>
      <label className="check"><input type="checkbox" checked={look.hook} onChange={(e) => onChange({ ...look, hook: e.target.checked })} /> Gancho en pantalla los primeros 3 segundos</label>
      <label className="check"><input type="checkbox" checked={look.bar} onChange={(e) => onChange({ ...look, bar: e.target.checked })} /> Barra de progreso abajo</label>
    </div>
  )
}
