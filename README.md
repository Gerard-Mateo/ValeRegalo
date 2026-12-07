# 🎁 Regalo de Navidad · Ruleta

Una página para escanear con un QR: aparece una ruleta de premios, ella la toca,
la ruleta gira y cae en el **McLaren Senna**… hasta que aparece un dedito que la
mueve una casilla y le toca el regalo de verdad: **1 año de Spotify Premium**.
Termina con una tarjeta 3D giratoria y brillante.

## Archivos

| Archivo      | Qué es                                          |
|--------------|-------------------------------------------------|
| `index.html` | Estructura de la página                         |
| `styles.css` | Todo el diseño y las animaciones                |
| `app.js`     | La ruleta, el giro, el dedo, el confeti y los sonidos |
| `fonts/`     | Tipografías (van incluidas, no se piden a Internet) |

## Cambiar nombre, premios o precios

Abre `app.js` y edita el bloque `CONFIG` / `PRIZES` del principio:

```js
const CONFIG = { nombre: 'Vale', mensajeFinal: 'Feliz Navidad ❤️' };

const PRIZES = [
  { id: 'mclaren', lines: ['McLaren', 'Senna'], price: '$1,000,000', icon: '🏎️', theme: 'gold', fake: true },
  { id: 'spotify', lines: ['Spotify', 'Premium'], price: '$144', icon: '🎧', theme: 'green', real: true },
  ...
];
```

- `fake: true` → donde cae la ruleta primero (el McLaren).
- `real: true` → el premio de verdad. **Tiene que estar justo al lado del `fake`** en la lista.
- `theme` → `green`, `red`, `cream` o `gold`.

## Probarlo en tu computadora

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

Para verlo como en el celular: abre las herramientas de desarrollador del navegador y activa el modo móvil.

## Publicarlo y hacer el QR

1. Sube el contenido de esta carpeta a un hosting estático. Lo más fácil:
   **GitHub Pages** (Settings → Pages → Deploy from a branch → `main` / root),
   o arrastra la carpeta a **Netlify Drop** / **Cloudflare Pages**.
2. Copia la URL final (por ejemplo `https://tuusuario.github.io/ValeRegalo/`).
3. Pega esa URL en cualquier generador de códigos QR y descarga la imagen.
4. **Prueba el QR con tu propio celular antes de dárselo.**

> Tip: el sonido solo se activa después del primer toque (así lo exigen los celulares).
> Hay un botón 🔊 arriba a la derecha para silenciarlo.
