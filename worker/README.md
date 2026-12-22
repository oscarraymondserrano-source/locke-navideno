# Pokédex con IA (Cloudflare Worker)

La web está en GitHub Pages y no puede guardar claves secretas, así que la Pokédex habla con la IA
a través de este pequeño servidor gratuito de Cloudflare, que guarda la clave.

Sirve con tres IA; usa la primera cuya clave encuentre:

| Secreto | IA | Precio |
|---|---|---|
| `GEMINI_API_KEY` | Gemini de Google | **Gratis** (con límite de preguntas al día) |
| `OPENAI_API_KEY` | ChatGPT | De pago, aparte de ChatGPT Plus |
| `ANTHROPIC_API_KEY` | Claude | De pago |

## Montarlo gratis con Gemini (unos 10 minutos, sin tarjeta)

1. **Clave de Gemini**: entra con tu cuenta de Google en https://aistudio.google.com/apikey →
   *Create API key* → cópiala. No hace falta tarjeta.
2. **Cloudflare** (gratis): crea una cuenta en https://dash.cloudflare.com → *Workers & Pages* →
   *Create* → *Start with Hello World* → ponle de nombre `pokedex-locke` → *Deploy*.
3. *Edit code*: borra todo, pega el contenido de [`worker.js`](worker.js) (entero) y pulsa *Deploy*.
4. En el Worker, *Settings* → *Variables and Secrets* → *Add*: tipo **Secret**, nombre
   `GEMINI_API_KEY`, valor tu clave → *Deploy*.
5. Copia la dirección del Worker (algo como `https://pokedex-locke.TU-USUARIO.workers.dev`) y ponla en
   [`../ai-config.js`](../ai-config.js): `window.BB2_AI_URL = 'https://…workers.dev';`

## Detalles

- Modelo: se prueba en orden `gemini-3-flash`, `gemini-flash-latest`, `gemini-2.5-flash`, `gemini-2.0-flash`
  y se queda con el primero que exista. Para fijar otro, añade la variable `GEMINI_MODEL`
  (o `OPENAI_MODEL` con ChatGPT).
- En el plan gratis de Gemini, Google puede usar las preguntas para mejorar sus productos (aquí solo
  van preguntas del juego y páginas de la wiki). Si se pasa el límite diario, la Pokédex avisa y
  responde con la búsqueda básica.
- Solo acepta peticiones desde la web del Locke, y como mucho 30 preguntas cada 10 minutos por persona.
- Código fuente en `src/index.js`; `worker.js` se genera con `npm install && npm run build`.
