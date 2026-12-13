# Portafolio de Wismar Benítez

Sitio estático (HTML, CSS y JavaScript sin frameworks) en español e inglés, con modo claro y oscuro, publicado en https://chuchobck.github.io

## Cómo funciona

El portafolio no se recorre bajando con scroll: es un **mapa de sistema**. Tu perfil es el gateway y cada sección es un servicio (`/projects`, `/experience`, `/achievements`, `/stack`, `/about`, `/contact`).

- Al elegir un servicio, una petición viaja del visitante al gateway y del gateway al nodo; el mapa se recoge en una barra lateral y el contenido se abre en un panel.
- La consola de abajo registra cada petición (`GET /projects 200 14 ms`) y hace health checks de vez en cuando.
- Cada sección tiene su enlace (`https://chuchobck.github.io/#projects`) y el botón atrás del navegador funciona.
- Atajos: `1`–`6` abre un servicio, `Esc` vuelve al mapa, las flechas recorren los nodos.
- En pantallas angostas o bajas, el mapa se vuelve una lista de servicios conectados y el panel ocupa toda la pantalla.
- Con "reducir movimiento" activado no hay animaciones; sin JavaScript se ve como una página normal.

## Estructura

```
index.html              Página única. El texto en español vive aquí.
assets/css/styles.css   Paleta Axon índigo (claro y oscuro), tipografía y layout
assets/css/fonts.css    Space Grotesk, Inter y JetBrains Mono, alojadas en el sitio
assets/js/i18n.js       Textos en inglés (misma clave que data-i18n del HTML)
assets/js/main.js       Idioma, tema, menú móvil, filtro de proyectos, terminal y correo
assets/fonts/           Archivos .woff2 y sus licencias (SIL OFL)
assets/img/favicon.svg  Ícono "WB"
assets/cv/              Aquí va tu CV en PDF
.nojekyll               Le dice a GitHub Pages que sirva los archivos tal cual
```

## Antes de publicar

1. **Correo:** abre `assets/js/main.js` y escribe tu correo en `CONFIG.email`. Mientras esté vacío, la fila del correo no aparece.
2. **CV:** guarda tu CV como `assets/cv/Wismar-Benitez-CV.pdf`. Si el archivo no existe, el botón "Descargar CV" se oculta solo.

## Publicar en GitHub Pages

Ya está publicado: cada `git push` a `main` se despliega solo en uno o dos minutos. Si algún día lo montas desde cero:

1. En GitHub crea un repositorio público llamado exactamente `chuchobck.github.io`.
2. Sube el contenido de esta carpeta a la raíz del repositorio:
   ```bash
   cd portfolio
   git init
   git add .
   git commit -m "feat: primera versión del portafolio"
   git branch -M main
   git remote add origin https://github.com/chuchobck/chuchobck.github.io.git
   git push -u origin main
   ```
3. En el repositorio ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`.
4. Espera uno o dos minutos y abre https://chuchobck.github.io

Si usas otro nombre de repositorio (por ejemplo `portfolio`), la URL será `https://chuchobck.github.io/portfolio/`. En ese caso actualiza `og:url` y `canonical` en `index.html`.

## Probar en tu máquina

```bash
cd portfolio
python3 -m http.server 8000
# abre http://localhost:8000
```

## Cómo editar contenido

- **Texto en español:** edítalo directamente en `index.html`.
- **Texto en inglés:** busca la misma clave (`data-i18n="..."`) en `assets/js/i18n.js`. Si falta una clave en inglés, se muestra el español y aparece un aviso en la consola.
- **Contenido de cada servicio:** está en las `<section class="view">` dentro del panel (`#projects`, `#experience`, etc.).
- **Nuevo proyecto:** copia un `<li class="project">` dentro de `#project-list`. Ponle `data-cat` con una o varias categorías (`backend`, `fullstack`, `ia`, `auto`) y agrega sus claves en inglés.
- **Colores:** todos están como variables al inicio de `styles.css`, en `[data-theme="light"]` y `[data-theme="dark"]`.

## Caché

GitHub Pages guarda los archivos unos 10 minutos. Cuando cambies `styles.css`, `i18n.js` o `main.js`, sube el número `?v=` en sus enlaces de `index.html` para que los visitantes vean el cambio enseguida.

## Accesibilidad (IHC) incluida

- Contraste WCAG AA o superior en todos los textos, en ambos temas
- Tema inicial según el sistema; recuerda tu elección
- Idioma inicial según el navegador; cambia `lang`, título y descripción
- Enlace "Saltar al contenido", foco visible y menú móvil operable con teclado (Escape lo cierra)
- Respeta "reducir movimiento": sin animaciones ni tipeo en la terminal
- Botones y enlaces de al menos 44 px, filtros con `aria-pressed` y anuncio del resultado
- HTML semántico (`header`, `nav`, `main`, `section`, `article`, `dl`, `ol`) y diagrama SVG con título y descripción
- Fuentes alojadas en el propio sitio: no carga nada de terceros
