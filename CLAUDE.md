# Alquileres Santa Rosa

Mapa de alquileres de Santa Rosa y Toay armado con lo que publican las inmobiliarias en Instagram y los clasificados de La Arena. La página es `alquileres.html`; se arma con `node datos/armar.js`.

## Relevamiento: hacerlo completo cada vez

Cada vez que se actualiza el mapa se revisan **todas** estas fuentes, no solo los posteos nuevos:

1. **Posteos** de cada cuenta de `datos/cuentas.txt`: los nuevos y los ya cargados (pie de foto editado con "ALQUILADO", "RESERVADO", etc.).
2. **Historias y destacadas** de cada cuenta. Van con `"origen":"historia"` o `"origen":"destacada"`.
3. **Comentarios** de los posteos ya cargados: muchas veces la inmobiliaria contesta "ya se alquiló" o "reservado" ahí y no toca el pie.
4. **Web de la inmobiliaria**, si tiene (lista en `datos/webs.json`). Para cada aviso disponible de esa cuenta:
   - si aparece en el listado de alquileres de la web → `"web":"figura"`;
   - si **no** aparece y la web **sí** tiene otros alquileres publicados → `"web":"no_figura"`. Se da por no disponible: `armar.js` lo pasa a estado `retirado`, sale del mapa y queda en `alquilados.csv` como "Ya no está en su web";
   - si la web no tiene ningún alquiler publicado, está caída o no se actualiza → no se pone `web` (no dice nada).
   - Si un aviso de la web no está en Instagram, se carga igual como aviso nuevo de esa cuenta, con `"origen":"web"`, `"web":"figura"` y `"url"` apuntando al listado.
   - El campo `cruce` de `webs.json` dice qué webs sirven para dar de baja: `sí` (completa y al día), `parcial` (solo para confirmar, no para dar de baja por ausencia), `no` (desactualizada o ilegible). Revisar todas las páginas del listado antes de marcar `no_figura`.
   - Si una web marca un aviso como ALQUILADO, se pone `estado: alquilado` directamente.
5. **Clasificados de La Arena**.

Si algo marcado `retirado` vuelve a aparecer en la web o en Instagram como disponible, se le saca el `"web":"no_figura"` y `armar.js` lo devuelve al mapa.

## Datos

- `datos/ig-AAAA-MM-DD.jsonl`: un aviso por línea (`cuenta`, `sc`, `fecha`, `tipo`, `dorm`, `precio`, `precio_nota`, `direccion`, `estado`, `detalle`, `contacto`, opcionales `origen`, `web`, `excluir`).
- `estado`: `disponible`, `reservado`, `alquilado`. `retirado` lo pone `armar.js` a partir de `web`.
- `datos/alquilados.csv`: registro histórico de lo que salió del mapa. Lo mantiene `armar.js`; no se edita a mano.
- Direcciones nuevas: `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node datos/geocodificar.js` antes de armar (en la nube, Node necesita esas variables para salir por el proxy; si Nominatim devuelve un error, reintentar). Correcciones a mano en `geo-correcciones.json`.
- Al cambiar de fecha de relevamiento, actualizar `FECHA`, los nombres de archivo y el texto de fecha en `armar.js`.
- No inventar datos: lo que no se lee en la fuente va como `null` o `[FALTA DATO]`.
