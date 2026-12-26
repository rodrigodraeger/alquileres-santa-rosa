# Alquileres Santa Rosa

Mapa de alquileres de Santa Rosa y Toay armado con lo que publican las inmobiliarias en Instagram y los clasificados de La Arena. La página es `alquileres.html`; se arma con `node datos/armar.js`.

De Instagram y de las webs se cargan todos los alquileres mensuales de vivienda, de monoambiente a 3 dormitorios o más (`dorm: 0` es monoambiente, `null` es sin dato). El recorte a 1 y 2 dormitorios vale solo para Marketplace.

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
   - El campo `cruce` de `webs.json` dice qué webs sirven para dar de baja: `sí` (completa y al día), `parcial` (solo para confirmar, no para dar de baja por ausencia), `no` (desactualizada o ilegible). Revisar todas las páginas del listado antes de marcar `no_figura`: las webs de Tokko siguen en `/Alquiler?p=2`, `?p=3`…; MAS muestra 30 avisos y el resto sale de su búsqueda (`POST /api/properties`); Morán Villa los da todos en `wp-json/wp/v2/properties`, con la clase `property-status-alquiler`.
   - Si una web marca un aviso como ALQUILADO, se pone `estado: alquilado` directamente.
5. **Clasificados de La Arena**. Cada aviso lleva `primera_vez` y `ultima_vez` (fechas de relevamiento en que salió). El archivo nuevo se arma copiando el anterior: a los que siguen publicados se les actualiza `ultima_vez`; los que no aparecen se dejan con `"estado":"sospecha"` (salen del mapa y quedan en `alquilados.csv` como "Sospecha de alquilado"); si uno vuelve a aparecer, se le saca el estado. Los avisos se reconocen por teléfono, dirección, dormitorios y tipo.
6. **Listados mensuales** (Torres, Marusich y otras cuentas que publican "Alquileres disponibles" con varias propiedades en un solo posteo): cada mes sale un posteo nuevo. Hay que buscarlo en la grilla y cruzarlo con las filas del listado anterior: lo que sigue va con `"url"` al posteo nuevo y `"visto"` con su fecha; lo que desaparece del listado nuevo se da por alquilado; lo que aparece se carga. También pueden editar el texto y agregar "ALQUILADO" a un renglón.
7. **Marketplace de Facebook** (Chrome con la sesión de Rodri; la ubicación de Marketplace tiene que estar en Santa Rosa, 20 km, que incluye Toay). Se recorre todo "Alquiler de propiedades" (`facebook.com/marketplace/105921209439457/propertyrentals/`) y se abre cada aviso que pueda ser un alquiler mensual de 1 o 2 dormitorios en Santa Rosa o Toay. Se descartan alquileres por día o temporarios, quintas, salones, locales, galpones, cocheras, ventas, habitaciones compartidas, monoambientes y los posteos de gente que busca alquilar. Los datos van en `datos/marketplace-AAAA-MM-DD.json`, que se arma copiando el anterior:
   - cada aviso lleva `id` (el número de `/marketplace/item/`), `primera_vez` y `ultima_vez`; a los que siguen publicados se les actualiza `ultima_vez`;
   - `publicado` solo si el aviso dice cuándo se publicó ("hace 3 semanas", "Recién publicado"); en los alquileres Facebook casi nunca lo muestra, y entonces queda `null`;
   - la regla del mes: `armar.js` cuenta desde `publicado` o, si falta, desde `primera_vez`; pasados 30 días lo saca del mapa como "Sospecha de alquilado". Si el aviso se renueva o se vuelve a publicar con fecha nueva, se actualiza `publicado` y vuelve;
   - si un aviso ya no está (la página dice que no está disponible o no abre), se pone `"estado":"retirado"` y queda en `alquilados.csv` como "Ya no está en Marketplace"; si está marcado como pendiente o vendido, `"estado":"reservado"` o `"alquilado"`;
   - el anunciante va como "Particular" salvo que sea una inmobiliaria: la página es pública y no se publican nombres de particulares. El teléfono se carga solo si está escrito en el aviso;
   - un precio que no tiene sentido ("$1", "$350", "Gratis") va como `precio: null` y en `precio_nota` lo que figura;
   - el mismo departamento publicado varias veces se carga una sola vez y en `detalle` se anotan los otros números de aviso.

**Sospecha de alquilado en cuentas sin web.** Si la cuenta no tiene web en `webs.json` y pasaron más de dos meses desde el posteo o desde la última vez que la inmobiliaria lo volvió a mostrar, `armar.js` le pone la etiqueta "Sospecha de alquilado" pero lo deja en el mapa. Cada vez que el aviso reaparece en una historia, una destacada, un listado mensual o una republicación, se pone `"visto":"AAAA-MM-DD"` en la fila y la sospecha se va.

Si algo marcado `retirado` vuelve a aparecer en la web o en Instagram como disponible, se le saca el `"web":"no_figura"` y `armar.js` lo devuelve al mapa.

## Cuentas nuevas en prueba

`datos/cuentas-nuevas.txt` tiene cuentas de Instagram de matriculados del padrón del Colegio de Martilleros que todavía no se revisaron (cuenta, localidad, grado de seguridad y web, si apareció). En cada relevamiento, además de `datos/cuentas.txt`, se abren **hasta 15** de esa lista, de arriba hacia abajo y con pausas entre perfil y perfil:

- si la cuenta es de la firma y publica alquileres en Santa Rosa o Toay, se cargan los avisos, pasa a `datos/cuentas.txt` y se suma su entrada en `webs.json`;
- si no publica alquileres, es de otra firma o es una cuenta personal, se borra de `cuentas-nuevas.txt` y se anota en `datos/cuentas-descartadas.txt` con el motivo en pocas palabras;
- si Instagram pide frenar o muestra un aviso de actividad inusual, se corta la revisión de cuentas nuevas y queda para el día siguiente.

## Contraseña

La página publicada pide contraseña para abrir. `armar.js` la escribe cifrada con la parte pública de `datos/clave.json` (función `cerrar` de `datos/clave.js`), así que para actualizar el mapa no hace falta conocer la contraseña ni hay que pedirla, y no va escrita en ningún archivo del repo. La pantalla de entrada es `datos/entrada.html`.

Para probar los cambios, `armar.js` deja además una copia abierta en `sin-clave.html`. No se sube: está en `.gitignore`. Para confirmar que lo publicado quedó al día alcanza con comparar el archivo en línea con el del repo, sin abrirlo.

Para cambiarla: `CLAVE='...' node datos/clave.js`, copiar `datos/clave.json` al otro mapa (alquileres y ventas usan la misma, para que no la pida dos veces) y correr `node datos/armar.js` en los dos. `_config.yml` hace que GitHub Pages no sirva `datos/` ni este archivo.

## Datos

- `datos/ig-AAAA-MM-DD.jsonl`: un aviso por línea (`cuenta`, `sc`, `fecha`, `tipo`, `dorm`, `precio`, `precio_nota`, `direccion`, `estado`, `detalle`, `contacto`, opcionales `origen`, `web`, `excluir`).
- `estado`: `disponible`, `reservado`, `alquilado`. `retirado` lo pone `armar.js` a partir de `web`. En La Arena, además, `sospecha`.
- `visto`: última fecha en que la inmobiliaria volvió a mostrar el aviso (historia, destacada, listado o republicación).
- `datos/alquilados.csv`: registro histórico de lo que salió del mapa. Lo mantiene `armar.js`; no se edita a mano.
- Direcciones nuevas: `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node datos/geocodificar.js` antes de armar (en la nube, Node necesita esas variables para salir por el proxy; si Nominatim devuelve un error, reintentar). Correcciones a mano en `geo-correcciones.json`.
- `precision` dice de dónde sale el pin: `exacta` (la altura está en el mapa), `altura` (calculada con la numeración de esa calle o de las paralelas), `ficha` (el punto que marca la inmobiliaria en su web), `esquina`, `calle` o `barrio`.
- Al cambiar de fecha de relevamiento, actualizar en `armar.js` `FECHA`, los nombres de archivo y los dos textos de fecha: `__FECHA__` (Instagram, La Arena y Marketplace) y `__FECHA_WEBS__` (webs de las inmobiliarias).
- No inventar datos: lo que no se lee en la fuente va como `null` o `[FALTA DATO]`.
