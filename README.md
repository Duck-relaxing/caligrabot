# Caligrabot

Convierte tu letra en una letra digital y escribe apuntes con ella. Funciona en tu propio ordenador, desde el navegador, y también puedes abrirlo desde el móvil.

1. **Captura tu letra:** con fotos de tus apuntes, con una plantilla impresa o dibujando en la pantalla.
2. **Escribe tu texto:** papel, boli, tachones, márgenes irregulares, dibujos propios, y ejercicios de matemáticas y física resueltos paso a paso.
3. **Descarga:** PDF, PNG, SVG para plotter, G-code o un archivo para que una impresora Bambu Lab escriba la hoja con un boli de verdad.

## Ponerlo en marcha

Necesitas [Node.js](https://nodejs.org) 22 o posterior. No hay que instalar nada más del proyecto.

```
node server.mjs
```

Abre <http://localhost:8767>. En Windows también vale con hacer doble clic en `Abrir Caligrabot.bat`. En la ventana sale la dirección para entrar desde el móvil, si está en la misma wifi.

## Elegir la IA que lee tu letra

Solo hace falta para el escaneo automático de apuntes. Dibujar la letra o usar la plantilla funciona sin ninguna IA.

En el paso 1, entra en **Escanear apuntes** y pulsa **Elegir la IA que lee mi letra**. Puedes usar una o varias; si marcas varias, se comparan sus lecturas.

| IA | Qué necesitas | Coste | ¿Salen las fotos del PC? |
|---|---|---|---|
| Ollama (la de serie) | [Ollama](https://ollama.com) y un modelo que vea imágenes | Gratis | No |
| Claude | Una clave de [platform.claude.com](https://platform.claude.com) | Por uso | Sí, los renglones |
| ChatGPT (OpenAI) | Una clave de [platform.openai.com](https://platform.openai.com) | Por uso | Sí, los renglones |
| Codex | Codex instalado y `codex login` | Tu cuota de Codex | Sí, los renglones |
| Otro servicio | Dirección compatible con OpenAI (LM Studio, OpenRouter, vLLM…) | Según cuál | Según cuál |

Para la lectura local de serie:

```
ollama pull qwen3-vl:8b-instruct
ollama pull gemma4:12b
```

Con el primero basta; el segundo sirve para contrastar.

## Privacidad

- Tu letra se guarda en tu navegador, y las fotos se borran del PC en cuanto termina la lectura.
- Las claves se guardan sin cifrar en `ajustes-ia.json`, en tu PC. Solo se pueden poner o cambiar desde ese mismo PC, y nunca se devuelven a la página. Si lo prefieres, usa las variables `ANTHROPIC_API_KEY` y `OPENAI_API_KEY`.
- `.gitignore` deja fuera tu letra, tus escaneos y tus claves.
- La página carga las tipografías de Google Fonts y, para abrir PDF, pdf.js desde cdnjs.
- **Cualquiera de tu red puede abrir la web y lanzar un escaneo**, que gastaría de tu cuenta si has elegido una IA de pago. Para que solo entre tu PC, arranca con `HOST=127.0.0.1`. No la publiques en internet tal cual: no tiene usuarios ni contraseñas.

## Opciones

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `8767` | Puerto |
| `HOST` | `0.0.0.0` | `127.0.0.1` para que solo entre tu PC |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Dónde está Ollama |
| `CALIGRABOT_MODELOS` | `qwen3-vl:8b-instruct,gemma4:12b` | Modelos locales de serie |

## Impresora 3D

La salida para impresoras Bambu Lab es **experimental**. Prueba siempre primero el ensayo sin boli y no dejes la impresora sola. Úsala bajo tu responsabilidad.

| Impresoras | Estado |
|---|---|
| P2S | Ensayo sin boli hecho en una de verdad. Con boli, todavía no |
| P1P, P1S, X1, X1 Carbon, X1E, X2D, A1, A1 mini | Solo simulación, con las medidas publicadas de los soportes |
| A2L, H2S, H2D, H2D Pro, H2C, H3C, P3C | Solo simulación. Tienes que medir dónde queda el boli en tu soporte |

Las que más dudas dejan son la H2C, la H3C y la P3C: recogen la boquilla de un cambiador al empezar y eso no se puede comprobar en una simulación. Para las series H2 y H3, la A2L y la P3C todavía no conocemos un soporte comprobado para un Bic Cristal.

En la A1 mini solo cabe el A5. Si pruebas una impresora de la lista, cuenta cómo ha ido en un *issue*.

Los soportes son de otras personas y se descargan de MakerWorld; la página enlaza el de cada impresora y explica cómo usar un Bic Cristal. La carpeta `js/bambu` contiene los perfiles que genera Bambu Studio, con las temperaturas a 0.

La idea de escribir con una Bambu Lab y el formato del archivo se apoyan en [p1s-pen-plotter](https://github.com/gtls64/p1s-pen-plotter), de gtls64 (licencia MIT). Este proyecto no tiene relación con Bambu Lab.

## Licencia

[MIT](LICENSE): puedes usarlo, cambiarlo y compartirlo. Las propuestas de cambio son bienvenidas.
