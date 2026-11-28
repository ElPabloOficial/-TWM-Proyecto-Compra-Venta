import { pedir } from "./apiClient";

export const reviewService = {
  // Reseñas que escribió el usuario con sesión iniciada (productos y servicios)
  obtenerMisResenias: async () => (await pedir("/resenias/mias")) ?? [],

  // Reseñas que recibieron los productos y servicios del vendedor con sesión iniciada
  obtenerReseniasDeMisPublicaciones: async () => (await pedir("/resenias/vendedor")) ?? [],

  // Crear reseña
  crearResenia: async (tipo, id_item, calificacion, comentario) =>
    pedir("/resenias", {
      method: "POST",
      body: { tipo, id_item, calificacion, comentario },
    }),

  // Obtener reseñas de un producto
  obtenerReseniasProducto: async (idProducto) =>
    (await pedir(`/resenias/producto/${idProducto}`)) ?? [],

  // Obtener reseñas de un servicio
  obtenerReseniasServicio: async (idServicio) =>
    (await pedir(`/resenias/servicio/${idServicio}`)) ?? [],
};
