import { useState } from "react";
import CustomButton from "../../atoms/Button/CustomButton";
import ImageUpload from "../../molecules/ImageUpload/ImageUpload";
import DateField from "../../atoms/DateField/DateField";
import CaracteristicasEditor, {
  caracteristicasAFilas,
  filasACaracteristicas,
} from "../../molecules/CaracteristicasEditor/CaracteristicasEditor";
import { soloDigitos, soloPorcentaje, soloCodigo, formatoMiles } from "../../../services/validaciones";

const inicial = {
  nombre: "",
  sku: "",
  descripcion: "",
  categoriaId: "",
  precio: "",
  stock: "",
  imagen: null,
  restriccionEdad: false,
  visible: true,
  peso: "",
  alto: "",
  ancho: "",
  oferta: 0,
  ofertaInicio: "",
  ofertaFin: "",
};

// Si recibe "producto", el formulario se abre con sus datos (modo edición).
const ProductForm = ({ producto = null, categorias = [], onGuardar, onCancelar }) => {
  const editando = Boolean(producto);
  // Peso (g), alto y ancho (cm) viven en el JSON de características y son obligatorios (cálculo del envío)
  const [form, setForm] = useState(() => {
    if (!producto) return inicial;
    const c = producto._caracteristicas ?? {};
    return {
      ...inicial,
      ...producto,
      peso: c.peso != null ? String(c.peso) : "",
      alto: c.alto_cm != null ? String(c.alto_cm) : "",
      ancho: c.ancho_cm != null ? String(c.ancho_cm) : "",
    };
  });
  // Las características cambian de un producto a otro: se editan como filas "nombre / valor / unidad"
  const [filasCarac, setFilasCarac] = useState(() =>
    caracteristicasAFilas(producto?._caracteristicas)
  );
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
  };

  // Aplica un filtro de validaciones.js a lo que se escribe (por ejemplo, solo dígitos en el precio)
  const cambiarFiltrado = (campo, filtro) => (e) => {
    setForm({ ...form, [campo]: filtro(e.target.value) });
  };

  const cambiarCategoria = (e) => {
    const valor = e.target.value;
    setForm({ ...form, categoriaId: valor === "" ? "" : Number(valor) });
  };

  const handleGuardar = async () => {
    const precio = Number(form.precio);
    const stock = Number(form.stock);

    if (!form.nombre.trim() || !form.sku.trim() || form.categoriaId === "") {
      setError("Nombre, SKU y categoría son obligatorios.");
      return;
    }
    if (form.precio === "" || form.stock === "" || precio < 0 || stock < 0) {
      setError("El precio y la cantidad deben ser números mayores o iguales a 0.");
      return;
    }
    if (!Number.isInteger(stock)) {
      setError("La cantidad en stock debe ser un número entero.");
      return;
    }

    if (!(Number(form.peso) > 0) || !(Number(form.alto) > 0) || !(Number(form.ancho) > 0)) {
      setError("El peso, el alto y el ancho son obligatorios y deben ser mayores a 0 (se usan para calcular el envío).");
      return;
    }

    const oferta = editando ? Number(form.oferta || 0) : 0;
    if (oferta < 0 || oferta > 100) {
      setError("La oferta debe estar entre 0 y 100.");
      return;
    }
    if (oferta > 0) {
      if (!form.ofertaInicio || !form.ofertaFin) {
        setError("Si hay oferta, indica una fecha de inicio y una de término válidas (dd/mm/aaaa).");
        return;
      }
      if (form.ofertaFin < form.ofertaInicio) {
        setError("La fecha de término no puede ser anterior a la de inicio.");
        return;
      }
    }

    setError("");
    const datos = {
      ...form,
      nombre: form.nombre.trim(),
      sku: form.sku.trim(),
      descripcion: (form.descripcion || "").trim(),
      precio,
      stock,
      oferta,
      ofertaInicio: oferta > 0 ? form.ofertaInicio : "",
      ofertaFin: oferta > 0 ? form.ofertaFin : "",
      _caracteristicas: {
        ...filasACaracteristicas(filasCarac, producto?._caracteristicas),
        peso: Number(form.peso),
        alto_cm: Number(form.alto),
        ancho_cm: Number(form.ancho),
      },
    };
    console.log(
      `[ProductForm] handleGuardar() - ${editando ? "ACTUALIZAR" : "CREAR"} producto:`,
      datos
    );
    if (guardando) return;
    setGuardando(true);
    try {
      await onGuardar(datos);
    } catch (e) {
      // Si la API rechaza el guardado, el mensaje se muestra bajo el formulario
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="addp-card">
      <div className="addp-section-title primero">Información General</div>
      <div className="addp-section-desc">
        Detalles primarios que identifican de forma única el producto en el sistema.
      </div>

      <div className="addp-row">
        <div className="addp-field">
          <label className="addp-label" htmlFor="nombre">Nombre del producto</label>
          <input
            id="nombre"
            className="addp-input"
            type="text"
            placeholder="Ej. Laptop Industrial Pro X"
            value={form.nombre}
            maxLength={100}
            onChange={cambiar("nombre")}
          />
        </div>
        <div className="addp-field">
          <label className="addp-label" htmlFor="sku">SKU / Código</label>
          <input
            id="sku"
            className="addp-input"
            type="text"
            placeholder="LAP-IND-PROX"
            value={form.sku}
            onChange={cambiarFiltrado("sku", soloCodigo)}
          />
        </div>
      </div>

      <div className="addp-row">
        <div className="addp-field">
          <label className="addp-label" htmlFor="descripcion">Descripción del producto</label>
          <input
            id="descripcion"
            className="addp-input"
            type="text"
            placeholder="Escribe aquí los detalles técnicos, componentes y características primarias..."
            value={form.descripcion}
            onChange={cambiar("descripcion")}
          />
        </div>
      </div>

      <div className="addp-row">
        <div className="addp-field mitad">
          <label className="addp-label" htmlFor="categoria">Categoría</label>
          <select
            id="categoria"
            className={`addp-input ${form.categoriaId === "" ? "vacio" : ""}`}
            value={form.categoriaId}
            onChange={cambiarCategoria}
          >
            <option value="" disabled>Selecciona las categorías</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.etiqueta ?? c.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="addp-section-title">Precios e Inventario</div>
      <div className="addp-section-desc">
        Configuración de valores comerciales y niveles de almacenamiento de stock.
      </div>

      <div className="addp-row">
        <div className="addp-field">
          <label className="addp-label" htmlFor="precio">Precio unitario</label>
          <div className="addp-money">
            <span>$</span>
            <input
              id="precio"
              className="addp-input"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={formatoMiles(form.precio)}
              onChange={cambiarFiltrado("precio", (t) => soloDigitos(t, 9))}
            />
          </div>
        </div>
        <div className="addp-field">
          <label className="addp-label" htmlFor="stock">Cantidad en stock</label>
          <input
            id="stock"
            className="addp-input"
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={form.stock}
            onChange={cambiarFiltrado("stock", (t) => soloDigitos(t, 6))}
          />
        </div>
      </div>

      <div className="addp-section-title">Peso y medidas</div>
      <div className="addp-section-desc">
        Obligatorios: se usan para calcular el costo de envío.
      </div>
      <div className="addp-row">
        {[
          ["peso", "Peso (g)", 7],
          ["alto", "Alto (cm)", 4],
          ["ancho", "Ancho (cm)", 4],
        ].map(([campo, etiqueta, max]) => (
          <div className="addp-field" key={campo}>
            <label className="addp-label" htmlFor={campo}>{etiqueta}</label>
            <input
              id={campo}
              className="addp-input"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={form[campo]}
              onChange={cambiarFiltrado(campo, (t) => soloDigitos(t, max))}
            />
          </div>
        ))}
      </div>

      <div className="addp-section-title">Otras características</div>
      <div className="addp-section-desc">
        Detalles propios de este producto (color, material, garantía, etc.). Agrega o quita las que correspondan.
      </div>
      <CaracteristicasEditor filas={filasCarac} onChange={setFilasCarac} />

      <div className="addp-subtitle">Imagen del Producto</div>
      <ImageUpload
        value={form.imagen}
        onChange={(archivo) => setForm({ ...form, imagen: archivo })}
      />

      <div className="addp-section-title">Requiere restricción de edad</div>
      <div className="addp-section-desc">
        Activa o desactiva la venta para usuarios menores de 18 años.
      </div>
      <div className="addp-switch-row">
        <input
          className="addp-switch"
          type="checkbox"
          checked={form.restriccionEdad}
          onChange={(e) => setForm({ ...form, restriccionEdad: e.target.checked })}
        />
        <div>
          <div className="addp-switch-estado">
            {form.restriccionEdad ? "Sí" : "No"}
          </div>
          <div className="addp-switch-texto">
            {form.restriccionEdad
              ? "Este producto o servicio es solo para mayores de 18 años."
              : "Este producto o servicio es para todas las edades."}
          </div>
        </div>
      </div>

      {editando && (
        <>
          <div className="addp-section-title">Visibilidad en la tienda</div>
          <div className="addp-section-desc">
            Un producto oculto no aparece en el catálogo ni se puede comprar, pero lo sigues viendo aquí.
          </div>
          <div className="addp-switch-row">
            <input
              className="addp-switch"
              type="checkbox"
              checked={form.visible && Number(form.stock) > 0}
              disabled={!(Number(form.stock) > 0)}
              onChange={(e) => setForm({ ...form, visible: e.target.checked })}
            />
            <div>
              <div className="addp-switch-estado">
                {form.visible && Number(form.stock) > 0 ? "Visible" : "Oculto"}
              </div>
              <div className="addp-switch-texto">
                {Number(form.stock) > 0
                  ? form.visible
                    ? "Los clientes pueden ver y comprar este producto."
                    : "Los clientes no verán este producto en la tienda."
                  : "Sin stock el producto se oculta automáticamente. Súbelo para poder mostrarlo."}
              </div>
            </div>
          </div>

          <div className="addp-section-title">Oferta</div>
          <div className="addp-section-desc">
            Porcentaje de descuento y fechas en que estará vigente (0 = sin oferta).
          </div>
          <div className="addp-row">
            <div className="addp-field">
              <label className="addp-label" htmlFor="oferta">Oferta (%)</label>
              <input
                id="oferta"
                className="addp-input"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={form.oferta}
                onChange={cambiarFiltrado("oferta", soloPorcentaje)}
              />
            </div>
          </div>
          {Number(form.oferta) > 0 && (
            <div className="addp-row">
              <div className="addp-field">
                <label className="addp-label" htmlFor="ofertaInicio">Inicio de la oferta</label>
                <DateField
                  id="ofertaInicio"
                  className="addp-input"
                  value={form.ofertaInicio}
                  onChange={(iso) => setForm((f) => ({ ...f, ofertaInicio: iso }))}
                />
              </div>
              <div className="addp-field">
                <label className="addp-label" htmlFor="ofertaFin">Término de la oferta</label>
                <DateField
                  id="ofertaFin"
                  className="addp-input"
                  value={form.ofertaFin}
                  onChange={(iso) => setForm((f) => ({ ...f, ofertaFin: iso }))}
                />
              </div>
            </div>
          )}
        </>
      )}

      {error && <div className="addp-error">{error}</div>}

      <div className="addp-actions">
        <CustomButton
          variant="secondary"
          size="small"
          onClick={onCancelar}
          sx={{ borderRadius: "999px", textTransform: "none" }}
        >
          Cancelar
        </CustomButton>
        <CustomButton
          variant="primary"
          size="small"
          onClick={handleGuardar}
          sx={{
            border: "2px solid #EC3333",
            borderRadius: "999px",
            textTransform: "none",
            fontWeight: 700,
          }}
        >
          {editando ? "Guardar Cambios" : "Guardar Producto"}
        </CustomButton>
      </div>
    </div>
  );
};

export default ProductForm;