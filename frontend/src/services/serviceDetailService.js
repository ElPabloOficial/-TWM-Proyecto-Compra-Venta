import { pedir } from "./apiClient";

export const servicioService = {
  obtenerServicios: async () => (await pedir("/servicios")) ?? [],

  obtenerServicioPorId: async (id) => pedir(`/servicios/${id}`),
};
