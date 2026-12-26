// Uso: node armar.js  (junta La Arena + Instagram + Marketplace + geo-cache.json y escribe ../alquileres.html)
const fs = require('fs');
const path = require('path');
const { cerrar } = require('./clave.js');

const DIR = __dirname;
const FECHA = '2026-12-26';
const PLAZA = { lat: -36.62030, lon: -64.29060 }; // Plaza San Martín

const leer = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const consultas = JSON.parse(leer('geo-consultas.json'));
const cache = JSON.parse(leer('geo-cache.json'));
const fotos = new Set(fs.readdirSync(path.join(DIR, '..', 'fotos')));
const webs = JSON.parse(leer('webs.json'));
const diasHasta = f => Math.round((Date.parse(FECHA) - Date.parse(f)) / 86400000);
const fechaCorta = f => f.split('-').reverse().slice(0, 2).join('/');

// Avisos repetidos entre inmobiliarias: el segundo se marca como duplicado del primero
const DUPLICADOS = { 'Dfj-Rn-kdQc': 'DebzFlGEfbd', 'DghllcBGx25': 'dest-trenel-1-3', 'DerhiWcFi1R': 'DezYCOcFO5C', 'DfsSRKKI9TF': 'DfpsjdqGAfo', 'hist-rohwain-1': 'DgKsnhmFbao', 'hist-rohwain-2': 'Dd_r1k1EbPl', 'hist-flores-1': 'Df0bCt3sVtH', 'DfC6TBvFC7o': 'DgNkSohIx1l', 'De2ZxeuI2WG': 'Df5AGuJIzQ7', 'DhQhejZoy5U': 'hist-normavilla-1', 'web-moranvillabr-8': 'DgxRK-gEQBH', 'DhTHYE2I8yi': 'DgaDm2snHFm' };

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function fechaDeCodigo(sc) {
  let n = 0n;
  for (const c of sc.slice(0, 11)) n = n * 64n + BigInt(B64.indexOf(c));
  return new Date(Number((n >> 23n) + 1314220021721n)).toISOString().slice(0, 10);
}

// Suma expensas, municipales, tasas e impuestos con monto; ignora montos alternativos (con cochera, rebajado desde, total)
function gastos(nota) {
  if (!nota) return { monto: 0, sinDato: false };
  let monto = 0;
  const re = /\$\s?([\d.]+)/g;
  let m;
  while ((m = re.exec(nota))) {
    const antes = nota.slice(Math.max(0, m.index - 30), m.index).toLowerCase();
    const despues = nota.slice(m.index, m.index + 25).toLowerCase();
    if (/(desde|con cochera|total|estimado):?\s*$/.test(antes)) continue;
    if (/^\s*$/.test(antes)) continue;
    if (/cochera\)/.test(despues)) continue;
    let v = +m[1].replace(/\./g, '');
    if (v < 1000) v *= 1000; // "$35 / 000" quedó cortado en el texto original
    monto += v;
  }
  const nombraGastos = /expensa|municipal|tasa|impuest|servicios/i.test(nota);
  return { monto, sinDato: nombraGastos && monto === 0 };
}

function distancia(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

const filas = [];
const vistos = {};
for (const l of leer('ig-2026-12-26.jsonl').split('\n').filter(x => x.trim())) {
  const r = JSON.parse(l);
  if (r.excluir || r.tipo === 'revisar' || r.tipo === 'video') continue;
  // Cruce con la web de la inmobiliaria: si su web lista alquileres y este no está, se da por no disponible
  if (r.web === 'no_figura' && r.estado === 'disponible') r.estado = 'retirado';
  let id = r.sc;
  vistos[id] = (vistos[id] || 0) + 1;
  if (vistos[id] > 1) id += '-' + vistos[id];
  const esPosteo = !r.origen;
  const fecha = r.fecha || fechaDeCodigo(r.sc);
  // Sin web propia no hay dónde confirmar que siga disponible: si pasaron dos meses desde el posteo o desde la última vez
  // que la inmobiliaria lo volvió a mostrar (campo visto: historia o republicación), se lo marca, pero sigue en el mapa
  const ultimo = r.visto && r.visto > fecha ? r.visto : fecha;
  const sospecha = r.estado === 'disponible' && !webs[r.cuenta]?.web && diasHasta(ultimo) > 60
    ? `la inmobiliaria lo mostró por última vez el ${fechaCorta(ultimo)}, hace más de dos meses, y la inmobiliaria no tiene web donde confirmar que siga disponible` : null;
  filas.push({ ...r, id, fuente: 'Instagram', fecha, sospecha,
    link: r.url ? r.url : esPosteo ? `https://www.instagram.com/p/${r.sc}/` : `https://www.instagram.com/${r.cuenta}/`, foto: fotos.has(`alq_${r.cuenta}_${r.sc}.jpg`) ? `fotos/alq_${r.cuenta}_${r.sc}.jpg` : null });
}
JSON.parse(leer('laarena-2026-12-26.json')).forEach((r, i) => {
  // Un clasificado que no se volvió a publicar trae estado 'sospecha' y sale al registro; la clave lo reconoce entre relevamientos
  const clave = [(r.contacto || '').replace(/\D/g, '').slice(-6), r.direccion || '', r.dorm ?? '', r.tipo].join('|');
  filas.push({ ...r, id: 'la' + i, clave: 'La Arena/' + clave, cuenta: r.anunciante, fuente: 'La Arena', fecha: r.primera_vez || FECHA, estado: r.estado || 'disponible',
    detalle: r.texto, link: 'https://www.laarena.com.ar/clasificados', foto: null });
});

// Marketplace no muestra la fecha de publicación de los alquileres: se cuenta desde la que figure en el aviso o, si no
// figura, desde la primera vez que lo vio el relevamiento. Un aviso que lleva más de un mes sale como sospecha de alquilado;
// uno que ya no está publicado viene con estado 'retirado'
JSON.parse(leer('marketplace-2026-12-26.json')).forEach(r => {
  const fecha = r.publicado || r.primera_vez;
  const estado = r.estado || (diasHasta(fecha) > 30 ? 'sospecha' : 'disponible');
  filas.push({ ...r, id: 'mp' + r.id, clave: 'Marketplace/' + r.id, cuenta: r.anunciante, fuente: 'Marketplace', fecha, estado, fechaVista: !r.publicado,
    link: `https://www.facebook.com/marketplace/item/${r.id}/`, foto: fotos.has(`alq_marketplace_${r.id}.jpg`) ? `fotos/alq_marketplace_${r.id}.jpg` : null });
});

// Ubicaciones corregidas a mano: pisan lo que devolvió el geocodificador (null = sin ubicación)
const correcciones = JSON.parse(leer('geo-correcciones.json'));

for (const f of filas) {
  const c = consultas[f.id];
  let g = c ? cache[JSON.stringify(c)] : null;
  if (f.id in correcciones) g = correcciones[f.id];
  else if (c && g === undefined) throw new Error(`Falta geocodificar ${f.id}: corré node geocodificar.js`);
  if (g && g.localidad) f.localidad = g.localidad;
  f.lat = g ? g.lat : null;
  f.lon = g ? g.lon : null;
  f.precision = g ? g.precision : null;
  f.metros = g ? distancia(PLAZA, g) : null;
  f.localidad = f.localidad || (/toay/i.test(f.direccion || '') ? 'Toay' : 'Santa Rosa');
  const gs = gastos(f.precio_nota);
  f.gastos = gs.monto;
  f.gastosSinDato = gs.sinDato;
  f.total = f.precio ? f.precio + gs.monto : null;
  f.duplicadoDe = DUPLICADOS[f.id] || null;
  f.tipo = { depto: 'Depto', casa: 'Casa', duplex: 'Dúplex' }[f.tipo] || f.tipo;
  for (const k of ['sc', 'texto', 'anunciante', 'dup_sc', 'pendientes', 'video', 'barrio', 'publicado', 'primera_vez', 'ultima_vez']) delete f[k];
}

function zona(f) {
  if (f.localidad === 'Toay') return 'Toay';
  if (f.metros == null) return 'Sin ubicación';
  if (f.metros <= 600) return 'Microcentro';
  if (f.metros <= 1500) return 'Centro';
  return f.metros <= 3000 ? 'Barrios cercanos' : 'Barrios alejados';
}

// Lo alquilado o reservado sale del mapa y queda en alquilados.csv con la fecha en que se lo vio así por primera vez.
// Un duplicado de un aviso que salió es la misma unidad, así que también sale.
const SALEN = ['alquilado', 'reservado', 'retirado', 'sospecha'];
const fuera = new Set(filas.filter(f => SALEN.includes(f.estado)).map(f => f.id));
const disponibles = filas.filter(f => !fuera.has(f.id) && !fuera.has(f.duplicadoDe));

const COLUMNAS = ['id', 'estado', 'detectado', 'publicado', 'inmobiliaria', 'tipo', 'dormitorios', 'direccion', 'localidad', 'zona', 'metros_plaza', 'alquiler', 'gastos', 'total', 'enlace'];
const csvPath = path.join(DIR, 'alquilados.csv');
const celda = v => /[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? '');
function leerCsv(texto) {
  const filasCsv = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); filasCsv.push(fila); fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filasCsv.push(fila); }
  const [cab, ...resto] = filasCsv;
  return resto.map(r => Object.fromEntries(cab.map((k, j) => [k, r[j]])));
}
const leido = fs.existsSync(csvPath) ? leerCsv(fs.readFileSync(csvPath, 'utf8')) : [];
for (const r of leido) r.estado = r.estado || 'alquilado';
const claveRegistro = f => f.clave || `${f.cuenta}/${f.id}`;
const porClave = new Map(filas.filter(f => !f.duplicadoDe).map(f => [claveRegistro(f), f]));
// Una reserva que se cayó o un aviso que volvió a su web (el aviso está disponible otra vez) sale del registro;
// una reserva o un retiro que pasó a alquilado se actualiza
const provisorio = r => ['reservado', 'retirado', 'sospecha'].includes(r.estado);
const caidas = leido.filter(r => provisorio(r) && porClave.get(r.id)?.estado === 'disponible');
const registro = leido.filter(r => !caidas.includes(r));
const confirmadas = registro.filter(r => provisorio(r) && porClave.get(r.id)?.estado === 'alquilado');
for (const r of confirmadas) { r.estado = 'alquilado'; r.detectado = FECHA; }
const yaRegistrados = new Set(registro.map(r => r.id));
const nuevos = filas.filter(f => fuera.has(f.id) && !f.duplicadoDe && !yaRegistrados.has(claveRegistro(f))).map(f => ({
  id: claveRegistro(f), estado: f.estado, detectado: FECHA, publicado: f.fecha, inmobiliaria: f.cuenta, tipo: f.tipo, dormitorios: f.dorm ?? '',
  direccion: f.direccion || '', localidad: f.localidad, zona: zona(f), metros_plaza: f.metros ?? '',
  alquiler: f.precio ?? '', gastos: f.gastos || '', total: f.total ?? '', enlace: f.link
}));
registro.push(...nuevos);
fs.writeFileSync(csvPath, [COLUMNAS.join(','), ...registro.map(r => COLUMNAS.map(k => celda(r[k])).join(','))].join('\n') + '\n');

const html = leer('plantilla.html')
  .replace('/*DATOS*/[]', JSON.stringify(disponibles))
  .replace('/*ALQUILADOS*/[]', JSON.stringify(registro))
  .replace('/*PLAZA*/{}', JSON.stringify(PLAZA))
  .replace(/__FECHA__/g, '26 de diciembre de 2026')
  .replace(/__FECHA_WEBS__/g, '26');
fs.writeFileSync(path.join(DIR, '..', 'alquileres.html'), cerrar(html));
// Copia abierta para probar en esta máquina; .gitignore la deja afuera del repo
fs.writeFileSync(path.join(DIR, '..', 'sin-clave.html'), html);

const n = disponibles.length, ubic = disponibles.filter(f => f.lat).length;
console.log(`${n} avisos disponibles, ${ubic} en el mapa, ${n - ubic} sin ubicación, ${disponibles.filter(f => f.foto).length} con foto`);
for (const r of nuevos) console.log(`nuevo ${r.estado}: ${r.direccion || 'sin dirección'} (${r.inmobiliaria}), ${r.zona}, ${r.alquiler || 'sin precio'}`);
for (const r of confirmadas) console.log(`pasó a alquilado: ${r.direccion} (${r.inmobiliaria})`);
for (const r of caidas) console.log(`vuelve al mapa: ${r.direccion} (${r.inmobiliaria})`);
const cuenta = e => registro.filter(r => r.estado === e).length;
console.log(`alquilados.csv: ${cuenta('alquilado')} alquilados, ${cuenta('reservado')} reservados, ${cuenta('retirado')} que ya no figuran en la web de su inmobiliaria`);
console.log(`${cuenta('sospecha')} con sospecha de alquilado (clasificados que no se volvieron a publicar y avisos de Marketplace con más de un mes); ${disponibles.filter(f => f.sospecha).length} disponibles con más de dos meses y sin web`);
const enWeb = disponibles.filter(f => f.web === 'figura').length;
console.log(`${enWeb} de ${n} disponibles confirmados en la web de su inmobiliaria`);
