# Locke Navideño

Web del Locke Navideño de Pokémon Negro Boundless 2: clasificación, combates, ruleta, cajas de PKHeX e intercambios.

Web: https://oscarraymondserrano-source.github.io/locke-navideno/

## 1. Crear la base de datos en Firebase (unos 5 minutos)

1. Entra en https://console.firebase.google.com con tu cuenta de Google.
2. **Crear un proyecto** → ponle de nombre `locke-navideno` → puedes desactivar Google Analytics → Crear.
3. En el menú de la izquierda: **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: `europe-west` (la que salga en Europa).
   - Modo: **producción**.
4. Dentro de Firestore, pestaña **Reglas**: borra lo que haya, pega el contenido del archivo `firestore.rules` y pulsa **Publicar**.
5. Arriba a la izquierda, rueda dentada ⚙️ → **Configuración del proyecto** → baja hasta **Tus apps** → botón **`</>`** (Web).
   - Nombre: `locke` → **Registrar app** (no hace falta Firebase Hosting).
   - Te enseña un bloque `const firebaseConfig = { apiKey: "...", ... }`.
6. Copia esos valores dentro de `firebase-config.js` (o pásamelos y lo hago yo). No son contraseñas: es normal que vayan dentro de la web.

Después, los valores de `firebaseConfig` van en `firebase-config.js`.
