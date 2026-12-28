import { pedir } from './apiClient';

// Mensajería privada (una conversación por venta) y preguntas públicas del usuario.
// Todos los endpoints requieren sesión JWT (MensajesController / PreguntasController [Authorize]).

// BACKEND: GET /api/mensajes/mias?rol=cliente|vendedor
export async function obtenerConversaciones(rol = 'cliente') {
  const datos = await pedir(`/mensajes/mias?rol=${encodeURIComponent(rol)}`);
  return (Array.isArray(datos) ? datos : []).map((c) => ({
    id: c.id_venta,
    contraparte: c.contraparte ?? 'Usuario',
    asunto: c.asunto ?? `Compra #${c.id_venta}`,
    fecha: c.fecha ?? null,
    mensajes: (Array.isArray(c.mensajes) ? c.mensajes : []).map((m) => ({
      id: m.id,
      autor: m.autor, // "cliente" | "vendedor"
      texto: m.texto ?? '',
      fecha: m.fecha ?? null,
      leido: Boolean(m.leido),
    })),
  }));
}

// BACKEND: POST /api/mensajes (máximo 200 caracteres)
export async function enviarMensaje(idVenta, contenido) {
  return pedir('/mensajes', {
    method: 'POST',
    body: { id_venta: Number(idVenta), contenido },
  });
}

// BACKEND: PUT /api/mensajes/venta/{id}/leer
export async function marcarConversacionLeida(idVenta) {
  return pedir(`/mensajes/venta/${Number(idVenta)}/leer`, {
    method: 'PUT',
  });
}

// BACKEND: GET /api/preguntas/mias
export async function obtenerMisPreguntas() {
  const datos = await pedir('/preguntas/mias');
  return (Array.isArray(datos) ? datos : []).map((p) => ({
    id: `${p.tipo}-${p.id}`,
    idPregunta: p.id,
    tipo: p.tipo === 'servicio' ? 'servicio' : 'producto',
    producto: p.item ?? '',
    productoId: p.id_item,
    texto: p.pregunta ?? '',
    fecha: p.fecha ?? null,
    respuesta: p.respuesta
      ? { texto: p.respuesta, fecha: p.fecha_respuesta ?? p.fecha ?? null }
      : null,
  }));
}

// BACKEND: GET /api/preguntas/vendedor (requiere rol Vendedor o Administrador)
export async function obtenerPreguntasVendedor() {
  const datos = await pedir('/preguntas/vendedor');
  return (Array.isArray(datos) ? datos : []).map((p) => ({
    id: `${p.tipo}-${p.id}`,
    idPregunta: p.id,
    tipo: p.tipo === 'servicio' ? 'servicio' : 'producto',
    producto: p.item ?? '',
    productoId: p.id_item,
    persona: p.persona ?? 'Cliente',
    texto: p.pregunta ?? '',
    fecha: p.fecha ?? null,
    respuesta: p.respuesta
      ? { texto: p.respuesta, fecha: p.fecha_respuesta ?? p.fecha ?? null }
      : null,
  }));
}

// BACKEND: PUT /api/preguntas/responder (una pregunta se responde una sola vez, máx 200 caracteres)
export async function responderPregunta(idPregunta, respuesta) {
  return pedir('/preguntas/responder', {
    method: 'PUT',
    body: { id_pregunta: Number(idPregunta), respuesta },
  });
}
