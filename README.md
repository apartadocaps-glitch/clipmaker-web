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
5. En *Environment variables* agrega:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la clave anon public
6. Dale **Save and Deploy**. Cada vez que se suba código nuevo a `main`, Cloudflare publica solo.

## Para programar en tu PC
```
npm install
copy .env.example .env   (y llena los datos)
npm run dev
```

## Fases
1. Web base con login ✅
2. Clips en el navegador
3. Creador de historias (10 plantillas)
4. Videos largos y novelas por capítulos
5. Noticias y tendencias con avisos
6. Planes de venta y panel de administradora
