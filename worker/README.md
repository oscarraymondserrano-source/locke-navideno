# Pokédex con ChatGPT (Cloudflare Worker)

La web está en GitHub Pages y no puede guardar claves secretas, así que la Pokédex habla con ChatGPT
a través de este pequeño servidor gratuito de Cloudflare, que guarda tu clave de OpenAI.

## Montarlo (una vez, unos 10 minutos)

1. **Clave de OpenAI**: entra en https://platform.openai.com, añade saldo en *Billing* (con 5 $ hay para
   muchas preguntas) y crea una clave en *API keys*. Pon un límite de gasto mensual en *Limits*.
   (La suscripción ChatGPT Plus no sirve: la API se paga aparte.)
2. **Cloudflare**: crea una cuenta gratis en https://dash.cloudflare.com → *Workers & Pages* →
   *Create* → *Start with Hello World* → ponle de nombre `pokedex-locke` → *Deploy*.
3. *Edit code*: borra todo, pega el contenido de [`worker.js`](worker.js) (entero) y pulsa *Deploy*.
4. En el Worker, *Settings* → *Variables and Secrets* → *Add*: tipo **Secret**, nombre
   `OPENAI_API_KEY`, valor tu clave → *Deploy*.
   Opcional: una variable de texto `OPENAI_MODEL` con el modelo que quieras (si no, usa el primero que
   funcione de esta lista: gpt-5.6-terra, gpt-5.4-mini, gpt-5-mini, gpt-4.1-mini, gpt-4o-mini).
5. Copia la dirección del Worker (algo como `https://pokedex-locke.TU-USUARIO.workers.dev`) y ponla en
   [`../ai-config.js`](../ai-config.js): `window.BB2_AI_URL = 'https://…workers.dev';`

## Detalles

- Cada pregunta manda unas 10 páginas de la wiki (≈10.000 tokens). Con un modelo «mini» son décimas de céntimo.
- Solo acepta peticiones desde la web del Locke, y como mucho 30 preguntas cada 10 minutos por persona.
- Si el Worker falla o no está configurado, la Pokédex responde con la búsqueda básica de siempre.
- También funciona con Claude: si en vez de `OPENAI_API_KEY` pones el secreto `ANTHROPIC_API_KEY`.
- Código fuente en `src/index.js`; `worker.js` se genera con `npm install && npm run build`.
