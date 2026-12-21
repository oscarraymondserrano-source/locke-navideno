# Pokédex con Claude (Cloudflare Worker)

La web está en GitHub Pages y no puede guardar claves secretas, así que la Pokédex habla con Claude
a través de este pequeño servidor gratuito de Cloudflare, que guarda tu clave de Anthropic.

## Montarlo (una vez, unos 10 minutos)

1. **Clave de Anthropic**: entra en https://console.anthropic.com, añade saldo en *Billing* (con 5 $ hay
   para muchas preguntas) y crea una clave en *API keys*. Pon un límite de gasto mensual en *Limits*.
2. **Cloudflare**: crea una cuenta gratis en https://dash.cloudflare.com → *Workers & Pages* →
   *Create* → *Start with Hello World* → ponle de nombre `pokedex-locke` → *Deploy*.
3. *Edit code*: borra todo, pega el contenido de [`worker.js`](worker.js) (entero) y pulsa *Deploy*.
4. En el Worker, *Settings* → *Variables and Secrets* → *Add*: tipo **Secret**, nombre
   `ANTHROPIC_API_KEY`, valor tu clave → *Deploy*.
5. Copia la dirección del Worker (algo como `https://pokedex-locke.TU-USUARIO.workers.dev`) y ponla en
   [`../ai-config.js`](../ai-config.js): `window.BB2_AI_URL = 'https://…workers.dev';`

## Detalles

- Modelo: Claude Opus 5.6 con esfuerzo bajo (respuestas rápidas). Cada pregunta manda unas 10 páginas
  de la wiki (≈10.000 tokens): unos 4-5 céntimos de dólar por pregunta.
- Solo acepta peticiones desde la web del Locke, y como mucho 30 preguntas cada 10 minutos por persona.
- Si el Worker falla o no está configurado, la Pokédex responde con la búsqueda básica de siempre.
- Código fuente en `src/index.js`; `worker.js` se genera con `npm install && npm run build`.
