import { pedir } from "./apiClient";

export const questionService = {
  // Obtener preguntas de un producto
  obtenerPreguntasProducto: async (idProducto) =>
    (await pedir(`/preguntas/producto/${idProducto}`)) ?? [],

  // Obtener preguntas de un servicio
  obtenerPreguntasServicio: async (idServicio) =>
    (await pedir(`/preguntas/servicio/${idServicio}`)) ?? [],

  // Publicar una pregunta
  crearPregunta: async (tipo, id_item, pregunta) =>
    pedir("/preguntas", {
      method: "POST",
      body: { tipo, id_item, pregunta },
    }),
};