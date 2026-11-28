import { pedir } from "./apiClient";

export const returnService = {
  crearDevolucion: async (
    id_venta,
    id_producto,
    cantidad,
    motivo,
    tipodevolucion,
    imagen
  ) => {
    const formData = new FormData();

    formData.append("id_venta", id_venta);
    formData.append("id_producto", id_producto);
    formData.append("cantidad", cantidad);
    formData.append("motivo", motivo);
    formData.append("tipodevolucion", tipodevolucion);

    // Adjuntar imagen si existe
    if (imagen) {
      formData.append("imagen", imagen);
    }

    return pedir("/devoluciones", {
      method: "POST",
      body: formData,
    });
  },
};