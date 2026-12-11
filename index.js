// =====================================================================
//  MI ENTRENO - app.js
//  Todo el código de la app está en este archivo. El orden es:
//   1) configuración de Firebase   2) variables   3) cargar datos
//   4) acciones (lo que hacen los botones)   5) dibujar la pantalla   6) gráfica de progreso
// =====================================================================


// ---------- 1) CONFIGURACIÓN DE FIREBASE ----------
// Pegá acá lo que te da Firebase:
// Configuración del proyecto > Tus apps > Web.
const firebaseConfig = {
  apiKey: "AIzaSyAtiaIqs6F-2hehkLPdflGZ8Drurv9Iii8",
  authDomain: "proyectogimnasio-9af8d.firebaseapp.com",
  // OJO: esta URL no venía en tu configuración. Verificala en Firebase >
  // Realtime Database (aparece arriba de los datos) y copiala exacta.
  databaseURL: "https://proyectogimnasio-9af8d-default-rtdb.firebaseio.com",
  projectId: "proyectogimnasio-9af8d",
  storageBucket: "proyectogimnasio-9af8d.firebasestorage.app",
  messagingSenderId: "22633708342",
  appId: "1:22633708342:web:e9c2b4ea5e8b34f8ec1197"
};

// Si todavía no pegaste tu configuración, avisamos y frenamos.
if (firebaseConfig.apiKey === "PEGA_AQUI") {
  document.getElementById("app").innerHTML =
    "<p>Falta pegar tu configuración de Firebase en app.js</p>";
  throw new Error("Falta configurar Firebase");
}

firebase.initializeApp(firebaseConfig);
const db = firebase.database();   // "db" es nuestra base de datos


// ---------- 2) VARIABLES (lo que la app "recuerda") ----------
let entrenoActual = null;  // el entrenamiento que estoy haciendo (null = ninguno)
let historial = [];        // los entrenamientos ya terminados
let cargado = false;       // se pone en true cuando ya hablamos con Firebase
let ejercicioGrafica = "";  // el ejercicio que elegí para ver en la gráfica

// Ajustes de la gráfica (los podés cambiar):
const KG_POR_REP = 2.5;      // cada 5 kg de más = 2 reps menos, o sea 1 rep vale 2,5 kg
const REPS_REFERENCIA = 10;  // la gráfica muestra "el peso equivalente a 10 reps"


// ---------- 3) CARGAR DATOS AL ABRIR LA PÁGINA ----------

// Si había un entrenamiento a medias, lo recuperamos.
db.ref("estado/activo").once("value")
  .then(function (snap) {
    entrenoActual = arreglar(snap.val());
    cargado = true;
    dibujar();
  })
  .catch(function (error) {
    document.getElementById("app").innerHTML = "No se pudo conectar: " + error.message;
  });

// Escuchamos el historial: cada vez que cambia en Firebase, se actualiza solo.
db.ref("entrenos").on("value", function (snap) {
  const datos = snap.val() || {};                 // un objeto con todos los entrenos
  historial = Object.values(datos).map(arreglar); // lo pasamos a lista
  historial.sort(function (a, b) { return b.fin - a.fin; }); // el más nuevo primero
  dibujar();
});

// Firebase no guarda listas vacías, así que al leer un entrenamiento
// nos aseguramos de que "ejercicios" y "series" existan siempre.
function arreglar(entreno) {
  if (!entreno) return null;
  if (!entreno.ejercicios) entreno.ejercicios = [];
  entreno.ejercicios.forEach(function (ej) {
    if (!ej.series) ej.series = [];
  });
  return entreno;
}


// ---------- 4) ACCIONES (lo que hace cada botón) ----------

// Guarda el entrenamiento en curso en Firebase (se llama después de cada cambio).
function guardarActual() {
  db.ref("estado/activo").set(entrenoActual);
}

function iniciarEntreno() {
  entrenoActual = {
    id: "w" + Date.now(),
    nombre: "Entrenamiento",
    inicio: Date.now(),
    ejercicios: []
  };
  guardarActual();
  dibujar();
}

function cambiarNombre(valor) {
  entrenoActual.nombre = valor;
  guardarActual();
}

function agregarEjercicio() {
  const campo = document.getElementById("nuevoEjercicio");
  const nombre = campo.value.trim();
  if (nombre === "") return;   // si está vacío, no hago nada
  entrenoActual.ejercicios.push({
    nombre: nombreUnificado(nombre),   // si ya lo escribiste antes, usa la misma forma
    series: [ { kg: "", reps: "", rir: "", hecha: false } ]
  });
  guardarActual();
  dibujar();
}

function borrarEjercicio(i) {
  entrenoActual.ejercicios.splice(i, 1);   // saca 1 elemento de la posición i
  guardarActual();
  dibujar();
}

function agregarSerie(i) {
  const series = entrenoActual.ejercicios[i].series;
  const ultima = series[series.length - 1];   // la serie anterior (si hay)
  series.push({
    kg: ultima ? ultima.kg : "",      // copio kg y reps de la anterior
    reps: ultima ? ultima.reps : "",
    rir: "",                          // el RIR cambia en cada serie: lo dejo vacío
    hecha: false
  });
  guardarActual();
  dibujar();
}

// Se llama cuando cambio los kg o las reps de una serie.
// i = número de ejercicio, j = número de serie, campo = "kg" o "reps"
function cambiarDato(i, j, campo, valor) {
  entrenoActual.ejercicios[i].series[j][campo] = valor;
  guardarActual();
}

// Marca o desmarca el ✓ de una serie.
function marcarSerie(i, j) {
  const serie = entrenoActual.ejercicios[i].series[j];
  serie.hecha = !serie.hecha;
  guardarActual();
  dibujar();
}

function terminarEntreno() {
  // Me quedo solo con las series marcadas con ✓
  const ejercicios = [];
  entrenoActual.ejercicios.forEach(function (ej) {
    const hechas = ej.series.filter(function (s) { return s.hecha; });
    if (hechas.length > 0) {
      ejercicios.push({ nombre: ej.nombre, series: hechas });
    }
  });

  if (ejercicios.length === 0) {
    alert("Marcá al menos una serie con ✓");
    return;
  }
  if (!confirm("¿Terminar y guardar el entrenamiento?")) return;

  const terminado = {
    id: entrenoActual.id,
    nombre: entrenoActual.nombre,
    inicio: entrenoActual.inicio,
    fin: Date.now(),
    ejercicios: ejercicios
  };
  db.ref("entrenos/" + terminado.id).set(terminado);  // lo guardo en el historial
  db.ref("estado/activo").remove();                   // ya no hay entreno en curso
  entrenoActual = null;
  dibujar();
}

function descartarEntreno() {
  if (!confirm("¿Descartar este entrenamiento? Se pierde todo.")) return;
  db.ref("estado/activo").remove();
  entrenoActual = null;
  dibujar();
}

function borrarEntreno(id) {
  if (!confirm("¿Borrar este entrenamiento del historial?")) return;
  db.ref("entrenos/" + id).remove();   // el historial se redibuja solo
}


// ---------- 5) DIBUJAR LA PANTALLA ----------
// Cada vez que algo cambia llamamos a dibujar(): borra la pantalla
// y la vuelve a armar con los datos actuales.

function dibujar() {
  const app = document.getElementById("app");
  if (entrenoActual) {
    app.innerHTML = htmlEntrenoActual();
  } else {
    app.innerHTML = htmlInicio();
  }
}

// Evita que un texto con comillas o < > rompa el HTML.
function limpiar(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Pantalla de inicio: botón para empezar + historial.
// Los textos entre `comillas invertidas` pueden tener ${variables} adentro.
function htmlInicio() {
  let html = `<h1>Mi Entreno</h1>`;
  html += `<button class="grande" onclick="iniciarEntreno()" ${cargado ? "" : "disabled"}>
             ${cargado ? "Iniciar entrenamiento" : "Conectando…"}
           </button>`;
  html += htmlGrafica();   // la gráfica de progreso (está más abajo, en la parte 6)
  html += `<h2>Historial (${historial.length})</h2>`;

  if (historial.length === 0) {
    html += `<p class="gris">Todavía no hay entrenamientos.</p>`;
  }

  for (let i = 0; i < historial.length; i++) {
    const e = historial[i];
    const fecha = new Date(e.fin).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
    const minutos = Math.max(1, Math.round((e.fin - e.inicio) / 60000));

    html += `<div class="tarjeta">`;
    html += `<b>${limpiar(e.nombre)}</b>`;
    html += `<div class="gris">${fecha} · ${minutos} min</div>`;

    for (let k = 0; k < e.ejercicios.length; k++) {
      const ej = e.ejercicios[k];
      const textos = [];
      for (let j = 0; j < ej.series.length; j++) {
        const s = ej.series[j];
        let texto = (s.kg || 0) + "×" + (s.reps || 0);       // por ejemplo 80×8
        if (s.rir !== undefined && s.rir !== "") texto += " (RIR " + s.rir + ")";
        textos.push(texto);
      }
      html += `<p><b>${limpiar(ej.nombre)}</b><br><span class="gris">${textos.join(" · ")}</span></p>`;
    }

    html += `<button class="peligro ancho" onclick="borrarEntreno('${e.id}')">Borrar</button>`;
    html += `</div>`;
  }
  return html;
}

// Pantalla del entrenamiento en curso.
function htmlEntrenoActual() {
  let html = `<h1>Entrenando 💪</h1>`;
  html += `<input class="nombre" value="${limpiar(entrenoActual.nombre)}" onchange="cambiarNombre(this.value)">`;

  // Una tarjeta por cada ejercicio
  for (let i = 0; i < entrenoActual.ejercicios.length; i++) {
    const ej = entrenoActual.ejercicios[i];

    html += `<div class="tarjeta">`;
    html += `<div class="titulo"><b>${limpiar(ej.nombre)}</b>
               <button onclick="borrarEjercicio(${i})">✕</button></div>`;

    // Una fila por cada serie
    for (let j = 0; j < ej.series.length; j++) {
      const s = ej.series[j];
      html += `<div class="serie ${s.hecha ? "hecha" : ""}">
                 <span>${j + 1}</span>
                 <input type="number" step="any" inputmode="decimal" placeholder="kg"
                        value="${limpiar(s.kg)}" onchange="cambiarDato(${i}, ${j}, 'kg', this.value)">
                 <input type="number" inputmode="numeric" placeholder="reps"
                        value="${limpiar(s.reps)}" onchange="cambiarDato(${i}, ${j}, 'reps', this.value)">
                 <input type="number" inputmode="numeric" placeholder="RIR" min="0" max="10"
                        value="${limpiar(s.rir == null ? "" : s.rir)}" onchange="cambiarDato(${i}, ${j}, 'rir', this.value)">
                 <button onclick="marcarSerie(${i}, ${j})">✓</button>
               </div>`;
    }

    html += `<button class="ancho" onclick="agregarSerie(${i})">+ Serie</button>`;
    html += `</div>`;
  }

  // Agregar un ejercicio nuevo
  // Lista de ejercicios que ya usaste, para que el teléfono te los sugiera al escribir
  let opciones = "";
  const conocidos = listaEjercicios();
  for (let i = 0; i < conocidos.length; i++) {
    opciones += `<option value="${limpiar(conocidos[i].nombre)}">`;
  }
  html += `<div class="tarjeta">
             <input id="nuevoEjercicio" list="ejerciciosConocidos" placeholder="Nombre del ejercicio (ej: Press banca)">
             <datalist id="ejerciciosConocidos">${opciones}</datalist>
             <button class="ancho" onclick="agregarEjercicio()">+ Agregar ejercicio</button>
           </div>`;

  html += `<button class="grande verde" onclick="terminarEntreno()">Terminar entrenamiento</button>`;
  html += `<button class="peligro ancho" onclick="descartarEntreno()">Descartar</button>`;
  return html;
}


// ---------- 6) GRÁFICA DE PROGRESO ----------
// Para el ejercicio que elijas, muestra cómo evolucionó tu mejor serie de cada entreno.
//
// Problema: 90 kg × 4 reps y 80 kg × 10 reps no se pueden comparar a ojo.
// Solución: pasamos cada serie a "kg equivalentes a 10 reps" con esta regla:
//   - cada 5 kg de más = 2 reps menos (1 rep vale 2,5 kg)
//   - las reps que cuentan son: reps hechas + RIR (las que te sobraban)
// Ejemplos:  80 kg × 10 reps (RIR 0) = 80 kg equivalentes
//            75 kg × 12 reps (RIR 0) = 80 kg equivalentes
//            90 kg × 4 reps (RIR 1)  = 77,5 kg equivalentes
// Los ajustes KG_POR_REP y REPS_REFERENCIA están arriba, en la parte 2.

// Convierte un nombre en una "clave" para compararlo: todo en minúscula, sin tildes
// y sin espacios de más. "Press  Banca " y "press banca" dan la misma clave.
function clave(nombre) {
  return String(nombre)
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")   // saca las tildes
    .replace(/\s+/g, " ")                               // varios espacios -> uno solo
    .trim();
}

// Si ya hiciste ese ejercicio antes (aunque lo hayas escrito distinto),
// devuelve el nombre tal como lo guardaste. Si es nuevo, le pone la primera letra en mayúscula.
function nombreUnificado(nombre) {
  const c = clave(nombre);
  for (let i = 0; i < historial.length; i++) {
    for (let k = 0; k < historial[i].ejercicios.length; k++) {
      if (clave(historial[i].ejercicios[k].nombre) === c) return historial[i].ejercicios[k].nombre;
    }
  }
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

// Se llama cuando elijo otro ejercicio en el menú desplegable.
function cambiarEjercicio(c) {
  ejercicioGrafica = c;
  dibujar();
}

// Lista de ejercicios sin repetir: [{ clave: "press banca", nombre: "Press banca" }, ...]
// Como el historial va del más nuevo al más viejo, el nombre es como lo escribiste la última vez.
function listaEjercicios() {
  const lista = [];
  const vistas = [];
  historial.forEach(function (entreno) {
    entreno.ejercicios.forEach(function (ej) {
      const c = clave(ej.nombre);
      if (vistas.indexOf(c) === -1) {
        vistas.push(c);
        lista.push({ clave: c, nombre: ej.nombre });
      }
    });
  });
  lista.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); });
  return lista;
}

// Kg equivalentes a REPS_REFERENCIA repeticiones (reps ya incluye el RIR).
function equivalente(kg, reps) {
  return kg + (reps - REPS_REFERENCIA) * KG_POR_REP;
}

// Para un ejercicio devuelve un "punto" por entrenamiento: la fecha y la mejor serie de ese día.
function puntosDe(c) {
  const puntos = [];
  // El historial está del más nuevo al más viejo: lo recorremos al revés.
  for (let i = historial.length - 1; i >= 0; i--) {
    const entreno = historial[i];
    let hay = false;
    let mejorEq = -Infinity;
    let maxKg = 0;
    let maxReps = 0;
    entreno.ejercicios.forEach(function (ej) {
      if (clave(ej.nombre) !== c) return;   // otro ejercicio: lo salteo
      hay = true;
      ej.series.forEach(function (s) {
        const kg = Number(s.kg) || 0;
        const reps = (Number(s.reps) || 0) + (Number(s.rir) || 0);   // reps + RIR
        if (reps === 0) return;                                      // serie vacía
        mejorEq = Math.max(mejorEq, equivalente(kg, reps));
        maxKg = Math.max(maxKg, kg);
        maxReps = Math.max(maxReps, reps);
      });
    });
    if (hay && maxReps > 0) puntos.push({ fecha: entreno.fin, eq: mejorEq, kg: maxKg, reps: maxReps });
  }
  return puntos;
}

function fechaCorta(milisegundos) {
  return new Date(milisegundos).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
}

function htmlGrafica() {
  const lista = listaEjercicios();
  if (lista.length === 0) return "";   // sin historial no hay nada que graficar
  if (!lista.some(function (x) { return x.clave === ejercicioGrafica; })) ejercicioGrafica = lista[0].clave;

  // Menú desplegable para elegir el ejercicio
  let html = `<h2>Progreso</h2><div class="tarjeta">`;
  html += `<select onchange="cambiarEjercicio(this.value)">`;
  for (let i = 0; i < lista.length; i++) {
    const elegido = lista[i].clave === ejercicioGrafica ? "selected" : "";
    html += `<option value="${limpiar(lista[i].clave)}" ${elegido}>${limpiar(lista[i].nombre)}</option>`;
  }
  html += `</select>`;

  const puntos = puntosDe(ejercicioGrafica);
  if (puntos.length < 2) {
    html += `<p class="gris">Hacen falta al menos 2 entrenamientos con este ejercicio.</p></div>`;
    return html;
  }

  // Si el ejercicio no usa peso (ej: dominadas) graficamos las repeticiones (reps + RIR).
  const usaPeso = puntos.some(function (p) { return p.kg > 0; });
  const unidad = usaPeso ? "kg" : "reps";
  const valores = puntos.map(function (p) { return Math.round((usaPeso ? p.eq : p.reps) * 10) / 10; });

  // Medidas del dibujo (en "unidades SVG", después se estira al ancho de la tarjeta)
  const ancho = 360, alto = 180, izq = 36, der = 12, arriba = 12, abajo = 26;

  // Rango de valores que vamos a mostrar, con un poco de aire arriba y abajo
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const aire = (maximo - minimo) * 0.15 || 1;
  const y0 = minimo - aire;
  const y1 = maximo + aire;
  const t0 = puntos[0].fecha;
  const t1 = puntos[puntos.length - 1].fecha;

  // Convierten una fecha / un valor en una posición dentro del dibujo
  function posX(fecha) { return izq + (fecha - t0) / (t1 - t0) * (ancho - izq - der); }
  function posY(valor) { return arriba + (y1 - valor) / (y1 - y0) * (alto - arriba - abajo); }

  let svg = `<svg class="grafica" viewBox="0 0 ${ancho} ${alto}">`;

  // Líneas horizontales de fondo con su número
  for (let i = 0; i <= 3; i++) {
    const valor = y0 + (y1 - y0) * i / 3;
    const y = posY(valor);
    svg += `<line x1="${izq}" y1="${y}" x2="${ancho - der}" y2="${y}"/>`;
    svg += `<text x="${izq - 6}" y="${y + 3}" text-anchor="end">${Math.round(valor)}</text>`;
  }

  // La línea que une los puntos
  let linea = "";
  puntos.forEach(function (p, i) {
    linea += posX(p.fecha) + "," + posY(valores[i]) + " ";
  });
  svg += `<polyline points="${linea}"/>`;

  // Un círculo en cada entrenamiento
  puntos.forEach(function (p, i) {
    svg += `<circle cx="${posX(p.fecha)}" cy="${posY(valores[i])}" r="3.5"/>`;
  });

  // Fecha del primer y del último entrenamiento
  svg += `<text x="${izq}" y="${alto - 6}">${fechaCorta(t0)}</text>`;
  svg += `<text x="${ancho - der}" y="${alto - 6}" text-anchor="end">${fechaCorta(t1)}</text>`;
  svg += `</svg>`;

  // Resumen en texto debajo de la gráfica
  const primero = valores[0];
  const ultimo = valores[valores.length - 1];
  const mejor = Math.max(...valores);
  const dif = Math.round((ultimo - primero) * 10) / 10;

  html += usaPeso
    ? `<p class="gris">Peso equivalente a ${REPS_REFERENCIA} reps (mejor serie de cada entreno)</p>`
    : `<p class="gris">Repeticiones máximas (reps + RIR) de cada entreno</p>`;
  html += svg;
  html += `<p class="gris">Primero: ${primero} ${unidad} → Último: ${ultimo} ${unidad} (${dif >= 0 ? "+" : ""}${dif} ${unidad})<br>
           Mejor marca: ${mejor} ${unidad}</p>`;
  if (usaPeso) {
    html += `<p class="gris">Cálculo: cada ${KG_POR_REP * 2} kg de más = 2 reps menos, contando reps + RIR.</p>`;
  }
  html += `</div>`;
  return html;
}
