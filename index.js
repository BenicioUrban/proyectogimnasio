// =====================================================================
//  MI ENTRENO - app.js
//  Todo el código de la app está en este archivo. El orden es:
//   1) configuración de Firebase   2) variables   3) cargar datos
//   4) acciones (lo que hacen los botones)   5) dibujar la pantalla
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
    nombre: nombre,
    series: [ { kg: "", reps: "", hecha: false } ]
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
        textos.push((s.kg || 0) + "×" + (s.reps || 0));   // por ejemplo 80×8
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
                 <button onclick="marcarSerie(${i}, ${j})">✓</button>
               </div>`;
    }

    html += `<button class="ancho" onclick="agregarSerie(${i})">+ Serie</button>`;
    html += `</div>`;
  }

  // Agregar un ejercicio nuevo
  html += `<div class="tarjeta">
             <input id="nuevoEjercicio" placeholder="Nombre del ejercicio (ej: Press banca)">
             <button class="ancho" onclick="agregarEjercicio()">+ Agregar ejercicio</button>
           </div>`;

  html += `<button class="grande verde" onclick="terminarEntreno()">Terminar entrenamiento</button>`;
  html += `<button class="peligro ancho" onclick="descartarEntreno()">Descartar</button>`;
  return html;
}