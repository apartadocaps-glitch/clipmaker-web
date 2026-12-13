# ClipMaker web

Web para crear clips, historias con IA y ver tendencias, pensada para quienes monetizan Facebook y YouTube. Todo con servicios gratis.

## Qué usa (todo gratis)
- **Cloudflare Pages**: aloja la web.
- **Supabase**: cuentas de usuario (correo y contraseña).
- **Gemini**: cada usuario pone su propia clave gratis en *Ajustes*. Se guarda solo en su navegador.

## Publicar en Cloudflare Pages (una sola vez)
1. Crea el proyecto en **supabase.com** (New project). En *Project Settings > API* copia la **Project URL** y la clave **anon public**.
2. En Supabase, en *Authentication > URL Configuration*, pon en **Site URL** la dirección que te dé Cloudflare (por ejemplo `https://clipmaker-web.pages.dev`).
3. Entra a **dash.cloudflare.com > Workers & Pages > Create > Pages > Connect to Git** y elige este repositorio.
4. Configuración de build:
   - Framework preset: **Vite** (o React (Vite))
   - Build command: `npm run build`
   - Build output directory: `dist`
5. No hace falta poner variables: la dirección y la clave pública de Supabase ya están en `src/lib/supabase.ts`.
6. Dale **Save and Deploy**. Cada vez que se suba código nuevo a `main`, Cloudflare publica solo.

## Para programar en tu PC
```
npm install
copy .env.example .env   (y llena los datos)
npm run dev
```

## Qué hace
- **Clips** (`/clips`): saca el audio en el navegador, Gemini elige los mejores momentos con subtítulos, y se exporta MP4 vertical 1080x1920.
- **Historias** (`/historias`): 16 plantillas; Gemini escribe el guion, Gemini TTS pone la voz, Pollinations dibuja las imágenes, y el navegador arma el MP4. Cortos (vertical) o largos (horizontal) y novela por capítulos.
- **Tendencias** (`/tendencias`): Google News por país (función en `functions/api/feed.ts`) y lo más buscado (Google Trends, o Wikipedia en español si falla). Ideas con Gemini y avisos del navegador.
- **Clientes** (`/admin`): solo la administradora. Activa usuarios, plan y fecha de vencimiento. Tabla en `supabase/schema.sql` (ya ejecutada).
