// Mantención de categorías (CategoriasController). Solo administrador para crear, editar y eliminar.
// La lectura pública ya existe en catalogService.listarCategorias.
import { pedir } from './apiClient';

export const crearCategoria = ({ nombre, padreId = null }) =>
  pedir('/categorias', { method: 'POST', body: { nombre, id_categoria_padre: padreId } });

export const actualizarCategoria = (id, { nombre, padreId = null }) =>
  pedir(`/categorias/${id}`, { method: 'PUT', body: { nombre, id_categoria_padre: padreId } });

export const eliminarCategoria = (id) => pedir(`/categorias/${id}`, { method: 'DELETE' });
