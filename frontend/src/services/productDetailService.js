import { pedir } from "./apiClient";

export const productoService = {
  obtenerProductos: async () => (await pedir("/productos")) ?? [],

  obtenerProductoPorId: async (id) => pedir(`/productos/${id}`),
};
