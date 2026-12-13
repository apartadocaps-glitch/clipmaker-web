import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny'
import { cached, hash } from './cache'
import { getHfToken } from './settings'

// Espacio oficial de Hugging Face con Wan 2.2 rápido (imagen → video). Gratis: ~5 min de GPU al día por cuenta.
const SPACES = ['zerogpu-aoti/wan2-2-fp8da-aoti-faster', 'r3gm/wan2-2-fp8da-aoti-preview']

/** Anima una imagen (3,5 s). Devuelve los cuadros o null si se acabó la cuota o falló. */
export async function animateImage(img: Blob, prompt: string): Promise<ImageBitmap[] | null> {
  const token = getHfToken()
  if (!token) return null
  const key = `anim:${await hash(prompt, img.size)}`
  const video = await cached<Blob | null>(key, async () => {
    const { Client } = await import('@gradio/client')
    for (const space of SPACES) {
      try {
        const app = await Client.connect(space, { token: token as `hf_${string}` })
        const r = await app.predict('/generate_video', {
          input_image: img,
          prompt: `${prompt}. smooth natural motion, cinematic camera movement`,
          steps: 6,
          duration_seconds: 3.5,
          guidance_scale: 1,
          guidance_scale_2: 1,
          seed: 42,
          randomize_seed: true,
        })
        const out = (r.data as { video?: { url: string }; url?: string }[])[0]
        const url = out?.video?.url ?? out?.url
        if (url) return await (await fetch(url)).blob()
      } catch { /* prueba el siguiente o se rinde */ }
    }
    return null
  })
  if (!video) return null
  const input = new Input({ source: new BlobSource(video), formats: ALL_FORMATS })
  const track = await input.getPrimaryVideoTrack()
  if (!track) return null
  const frames: ImageBitmap[] = []
  for await (const wc of new CanvasSink(track).canvases()) frames.push(await createImageBitmap(wc.canvas))
  return frames.length ? frames : null
}
