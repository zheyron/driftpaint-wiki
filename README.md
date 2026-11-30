# Wiki técnica de Driftpaint

Abrir `index.html` en el navegador. No necesita servidor ni internet (sin internet usa fuentes del sistema).

## Estructura

- `index.html`: la wiki armada. No se edita a mano: se genera.
- `src/template.html`: la página (barra, índice, buscador).
- `src/sections/*.html`: un archivo por capítulo, en orden de nombre.
- `assets/css/wiki.css`: estilos, tema claro y oscuro, impresión.
- `assets/js/wiki.js`: índice, buscador (Ctrl+K), glosario, resaltado de código y diagramas de secuencia.
- `assets/js/labs.js`: los 10 laboratorios.
- `assets/js/explorer.js`: el explorador del Mapa de sistemas y el glosario.
- `assets/js/data.js`: datos del Mapa de sistemas (generado).
- `assets/img/`: capturas del juego.

## Regenerar

```
python tools/build_data.py "ruta/Driftpaint - Mapa de sistemas de red.xlsx"
python tools/build.py
```

El primero vuelve a leer la planilla; el segundo junta los capítulos en `index.html`.
