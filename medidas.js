// ─────────────────────────────────────────
// PESO Y MEDIDAS: registro corporal del alumno
// Peso (kg) + cintura, cadera, brazos y muslos (cm). Vive dentro de Progreso.
// Usa variables y funciones de app.js, nutricion.js y avisos.js
// ─────────────────────────────────────────

const METRICAS = [
  { id: "peso",    nombre: "Peso",    unidad: "kg" },
  { id: "cintura", nombre: "Cintura", unidad: "cm" },
  { id: "cadera",  nombre: "Cadera",  unidad: "cm" },
  { id: "brazos",  nombre: "Brazos",  unidad: "cm" },
  { id: "muslos",  nombre: "Muslos",  unidad: "cm" },
];

let medidas = [];                 // registros del alumno, de más viejo a más nuevo
let medidaElegida = "peso";       // qué métrica muestra el gráfico
let medidaEditando = null;        // id del registro que estás corrigiendo (null = uno nuevo)

// 62.4 → "62,4"
function textoMedida(n) {
  return String(redondear(n)).replace(".", ",");
}

function valoresDe(id) {
  return medidas.filter(m => m[id] !== null && m[id] !== undefined);
}

async function cargarMedidas() {
  const respuesta = await db.from("medidas").select("*").eq("alumno_id", alumnoActual.id).order("fecha");
  if (respuesta.error) {
    mostrarToast("No se pudieron cargar las medidas: " + respuesta.error.message);
    return;
  }
  medidas = respuesta.data;
}

// ─────────────────────────────────────────
// 1. TARJETA EN PROGRESO
// ─────────────────────────────────────────
function tarjetaCuerpo() {
  const conPeso = valoresDe("peso");
  const ultimo = medidas[medidas.length - 1];

  let texto = "Registrá peso, cintura, cadera, brazos y muslos.";
  if (ultimo) {
    const partes = [];
    if (ultimo.peso !== null) partes.push(`${textoMedida(ultimo.peso)} kg`);
    partes.push(`última vez ${fechaCorta(ultimo.fecha)}`);
    texto = partes.join(" · ");
  }

  return `
    <button class="card ej-prog tarjeta-cuerpo" data-accion="abrir-medidas">
      <span class="ep-texto">
        <h3>Peso y medidas</h3>
        <p>${texto}</p>
      </span>
      ${miniGrafico(conPeso.map(m => ({ maxKg: m.peso })))}
      <span class="chev">›</span>
    </button>
  `;
}

// ─────────────────────────────────────────
// 2. PANTALLA: evolución + historial
// ─────────────────────────────────────────
function pantallaMedidas() {
  const metrica = METRICAS.find(m => m.id === medidaElegida) || METRICAS[0];
  const puntos = valoresDe(metrica.id);

  const chips = METRICAS.map(m => `
    <button class="chip-dia ${m.id === metrica.id ? "on" : ""}" type="button"
            data-accion="elegir-metrica" data-metrica="${m.id}" aria-pressed="${m.id === metrica.id}">${m.nombre}</button>
  `).join("");

  // Números: actual, cambio vs. el registro anterior y cambio desde el primero
  const signo = n => (n > 0 ? "+" : "") + textoMedida(n);
  let actual = "—", vsAnterior = "—", desdeInicio = "—";
  if (puntos.length) {
    const ultimo = puntos[puntos.length - 1][metrica.id];
    actual = textoMedida(ultimo);
    if (puntos.length > 1) {
      vsAnterior = signo(redondear(ultimo - puntos[puntos.length - 2][metrica.id]));
      desdeInicio = signo(redondear(ultimo - puntos[0][metrica.id]));
    }
  }

  const stats = `
    <div class="stats">
      <div class="stat"><div class="v">${actual}</div><div class="k">Actual (${metrica.unidad})</div></div>
      <div class="stat"><div class="v">${vsAnterior}</div><div class="k">Vs. anterior</div></div>
      <div class="stat"><div class="v">${desdeInicio}</div><div class="k">Desde el inicio</div></div>
    </div>
  `;

  const nombre = metrica.nombre.toLowerCase();
  const graf = `
    <h3 class="sec-title">Evolución de ${nombre}</h3>
    <div class="grafico-card">${grafico(
      puntos.map(m => ({ fecha: m.fecha, maxKg: m[metrica.id] })),
      { aria: `Evolución de ${nombre}`, vacio: puntos.length ? "Con un registro más podés ver la evolución 📈" : `Todavía no registraste ${nombre}.` }
    )}</div>
  `;

  const historial = [...medidas].reverse().map(m => {
    const datos = METRICAS
      .filter(x => m[x.id] !== null && m[x.id] !== undefined)
      .map(x => `${x.nombre} ${textoMedida(m[x.id])} ${x.unidad}`)
      .join(" · ");
    return `
      <button class="card sesion-hist" data-accion="editar-medida" data-id="${m.id}">
        <div class="sh-top"><h3>${fechaLarga(m.fecha)}</h3></div>
        <p class="series-hist">${datos}</p>
      </button>
    `;
  }).join("");

  return `
    <button class="volver" data-accion="volver-alumno">← ${alumnoActual.nombre}</button>
    <h1 class="titulo">Peso y medidas</h1>

    <div class="con-iniciar-fijo">
      <div class="chips-dias">${chips}</div>
      ${stats}
      ${graf}

      <h3 class="sec-title">Historial</h3>
      ${medidas.length ? `<div class="historial">${historial}</div>` : `<p class="vacio">Todavía no hay registros.<br>Tocá «Registrar» para cargar el primero.</p>`}
    </div>

    <div class="iniciar-fijo">
      <button class="btn" data-accion="nueva-medida">Registrar peso y medidas</button>
    </div>
  `;
}

// ─────────────────────────────────────────
// 3. PANTALLA: formulario (nuevo o corregir)
// ─────────────────────────────────────────
function pantallaFormMedida() {
  const editando = medidas.find(m => m.id === medidaEditando) || null;
  const v = campo => (editando && editando[campo] !== null && editando[campo] !== undefined ? String(editando[campo]).replace(".", ",") : "");

  return `
    <button class="volver" type="button" data-accion="volver-medidas">← Peso y medidas</button>
    <h1 class="titulo">${editando ? "Corregir registro" : "Nuevo registro"}</h1>

    <form id="form-medida" class="form">
      <label>Fecha
        <input name="fecha" type="date" required max="${hoy()}" value="${editando ? editando.fecha : hoy()}">
      </label>
      <label>Peso (kg)
        <input name="peso" inputmode="decimal" value="${v("peso")}" placeholder="Ej: 62,4">
      </label>
      <div class="dos-columnas">
        <label>Cintura (cm)<input name="cintura" inputmode="decimal" value="${v("cintura")}" placeholder="cm"></label>
        <label>Cadera (cm) <input name="cadera"  inputmode="decimal" value="${v("cadera")}"  placeholder="cm"></label>
      </div>
      <div class="dos-columnas">
        <label>Brazos (cm) <input name="brazos"  inputmode="decimal" value="${v("brazos")}"  placeholder="cm"></label>
        <label>Muslos (cm) <input name="muslos"  inputmode="decimal" value="${v("muslos")}"  placeholder="cm"></label>
      </div>
      <p class="error"></p>
      <button class="btn" type="submit">${editando ? "Guardar corrección" : "Guardar registro"}</button>
      ${editando ? `<button class="btn peligro" type="button" data-accion="eliminar-medida">Eliminar este registro</button>` : ""}
    </form>

    <p class="ayuda">Todos los datos son opcionales: cargá solo lo que mediste hoy. Si ya hay un registro en esa fecha, se completa.</p>
  `;
}

// ─────────────────────────────────────────
// 4. BOTONES
// ─────────────────────────────────────────
document.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("[data-accion]");
  if (!boton) return;
  const accion = boton.dataset.accion;

  if (accion === "abrir-medidas") {
    vista = "medidas";
    render();
  }

  if (accion === "elegir-metrica") {
    medidaElegida = boton.dataset.metrica;
    render();
  }

  if (accion === "nueva-medida") {
    medidaEditando = null;
    vista = "form-medida";
    render();
  }

  if (accion === "editar-medida") {
    medidaEditando = Number(boton.dataset.id);
    vista = "form-medida";
    render();
  }

  if (accion === "volver-medidas") {
    vista = "medidas";
    render();
  }

  if (accion === "eliminar-medida") {
    const m = medidas.find(x => x.id === medidaEditando);
    if (!m) return;
    pedirConfirmacion({
      titulo: "¿Eliminar este registro?",
      texto: `Se borran los datos del <strong>${fechaLarga(m.fecha)}</strong>. El gráfico se recalcula. No se puede deshacer.`,
      no: "Conservar registro",
      si: "Sí, eliminar registro",
      accion: "confirmar-eliminar-medida",
      peligro: true,
    });
  }

  if (accion === "confirmar-eliminar-medida") {
    const id = medidaEditando;
    const respuesta = await db.from("medidas").delete().eq("id", id).select();
    if (respuesta.error) return mostrarToast("No se pudo eliminar: " + respuesta.error.message);
    if (!respuesta.data.length) return mostrarToast("No se pudo eliminar: Supabase no dio permiso para borrar.");

    medidas = medidas.filter(m => m.id !== id);
    medidaEditando = null;
    vista = "medidas";
    render();
    mostrarToast("Registro eliminado");
  }
});

// ─────────────────────────────────────────
// 5. GUARDAR
// ─────────────────────────────────────────
document.addEventListener("submit", async (evento) => {
  const form = evento.target;
  if (form.id !== "form-medida") return;
  evento.preventDefault();

  const datos = Object.fromEntries(new FormData(form));
  const boton = form.querySelector("button[type=submit]");
  const mensaje = form.querySelector(".error");

  function fallo(texto) {
    mensaje.textContent = texto;
    boton.disabled = false;
    boton.textContent = medidaEditando ? "Guardar corrección" : "Guardar registro";
  }

  const valores = {};
  for (const m of METRICAS) {
    const texto = String(datos[m.id] ?? "").trim();
    if (texto === "") { valores[m.id] = null; continue; }
    const n = numero(texto);
    if (n === null || n <= 0 || n > 500) return fallo(`${m.nombre}: ese número no parece válido.`);
    valores[m.id] = redondear(n);
  }

  const hayDatos = METRICAS.some(m => valores[m.id] !== null);
  if (!hayDatos) return fallo("Cargá al menos un dato.");
  if (!datos.fecha) return fallo("Elegí una fecha.");

  boton.disabled = true;
  boton.textContent = "Guardando…";
  mensaje.textContent = "";

  // Un registro por día: si ya hay uno en esa fecha (y no es el que estás corrigiendo), lo completamos
  const mismoDia = medidas.find(m => m.fecha === datos.fecha && m.id !== medidaEditando);
  let respuesta;

  if (medidaEditando) {
    if (mismoDia) return fallo("Ya hay otro registro en esa fecha.");
    respuesta = await db.from("medidas").update({ fecha: datos.fecha, ...valores }).eq("id", medidaEditando).select();
  } else if (mismoDia) {
    const soloLoCargado = Object.fromEntries(Object.entries(valores).filter(([, valor]) => valor !== null));
    respuesta = await db.from("medidas").update(soloLoCargado).eq("id", mismoDia.id).select();
  } else {
    respuesta = await db.from("medidas").insert({ alumno_id: alumnoActual.id, fecha: datos.fecha, ...valores }).select();
  }

  if (respuesta.error) return fallo("No se pudo guardar: " + respuesta.error.message);
  if (!respuesta.data.length) return fallo("Supabase no dio permiso para guardar.");

  await cargarMedidas();
  medidaEditando = null;
  vista = "medidas";
  render();
  mostrarToast("✓ Registro guardado");
});
