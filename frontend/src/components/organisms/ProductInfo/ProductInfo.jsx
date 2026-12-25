import DateField from "../../atoms/DateField/DateField";
import { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { useNavigate } from "react-router-dom";

import CustomButton from "../../atoms/Button/CustomButton";
import CustomIconButton from "../../atoms/IconButton/CustomIconButton";
import useCart from "../../../context/useCart";
import { urlImagen } from "../../../services/cartService";
import { useToast } from "../../../context/ToastContext";
import { obtenerMiWishlist } from "../../../services/wishlistService";
import AddToListDialog from "../AddToListDialog/AddToListDialog";

import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import "../../../styles/ProductVariants.css";

const normalizarColor = (nombre) =>
  String(nombre ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// Opciones de horario en formato 24 horas (00:00 a 23:30 cada 30 min)
const HORARIOS_24H = Array.from({ length: 48 }, (_, idx) => {
  const horas = String(Math.floor(idx / 2)).padStart(2, "0");
  const minutos = idx % 2 === 0 ? "00" : "30";
  return `${horas}:${minutos}`;
});

// "04:30:00" -> "4 h 30 min", "02:00:00" -> "2 h", "00:45:00" -> "45 min"
const formatearDuracion = (duracion) => {
  if (!duracion) return "";
  const match = String(duracion).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return String(duracion);
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 0 && m > 0) return `${h} h ${m} min`;
  if (h > 0) return `${h} h`;
  if (m > 0) return `${m} min`;
  return "";
};

const hoyISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function ProductInfo({
  type = "product",
  product,
  quantity,
  aumentarCantidad,
  disminuirCantidad,
  date,
  setDate,
  time,
  setTime,
  onSelectVariant,
}) {
  const isService = type === "service";
  const navigate = useNavigate();
  const { addItem, user } = useCart();
  const { mostrarToast } = useToast();

  const tipoItem = isService ? "servicio" : "producto";
  const haySesion = Boolean(user);

  // Corazón: lleno si el producto o servicio ya está en alguna lista de deseos del usuario
  const [enLista, setEnLista] = useState(false);
  const [dialogoListasAbierto, setDialogoListasAbierto] = useState(false);

  useEffect(() => {
    if (!haySesion) return;
    let activo = true; // evita actualizar el estado si la ficha se cerró antes de que llegue la respuesta

    const revisar = async () => {
      try {
        const lista = await obtenerMiWishlist();
        const guardados = isService ? lista.servicios : lista.productos;
        if (activo) setEnLista(guardados.some((g) => g.id === product.id));
      } catch {
        // Si no se puede consultar, el corazón queda vacío; al presionarlo la API dirá si ya estaba
      }
    };

    revisar();
    return () => {
      activo = false;
    };
  }, [haySesion, isService, tipoItem, product.id]);

  // Abre el diálogo "Agregar a una lista" (sin sesión, lleva al login)
  const abrirListasDeDeseos = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setDialogoListasAbierto(true);
  };

  const alGuardarEnListas = ({ enAlguna, cantidad }) => {
    setEnLista(enAlguna);
    const nombre = product.nombre ?? "El artículo";
    mostrarToast(
      cantidad === 0
        ? `${nombre} se quitó de tus listas de deseos`
        : `${nombre} se guardó en ${cantidad} ${cantidad === 1 ? "lista" : "listas"}`
    );
  };

  // Lleva a "Solicitar cotización" con este producto o servicio ya cargado, con la cantidad elegida
  const solicitarCotizacion = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    navigate("/cotizaciones/nueva", {
      state: {
        item: {
          clave: `${tipoItem}-${product.id}`,
          id: product.id,
          nombre: product.nombre,
          categoria: product.categoria,
          precio: Number(product.precio) || 0,
          tipo: isService ? "servicio" : "unidad",
          cantidad: quantity,
        },
      },
    });
  };

  const agregarAlCarrito = async () => {
    // La fecha y horario son solo referenciales (el carrito de la BD no agenda turnos todavía)
    if (isService && date && date < hoyISO()) {
      mostrarToast("La fecha preferida no puede ser anterior a hoy.", "error");
      return;
    }
    if (!user) {
      navigate("/login");
      return;
    }
    if (!isService && (product.stock ?? 0) <= 0) {
      mostrarToast("Este producto no tiene stock disponible.", "error");
      return;
    }
    console.log("[Carrito] Agregar desde la ficha:", {
      tipo: isService ? "servicio" : "producto",
      id: product.id,
      cantidad: quantity,
    });
    try {
      await addItem(
        { tipo: isService ? "servicio" : "producto", id: product.id },
        quantity
      );
      mostrarToast(`${product.nombre ?? "El artículo"} se agregó al carrito`);
    } catch (e) {
      mostrarToast(e.message, "error");
    }
  };

  const imagenUrl = urlImagen(product.imagen);
  const opcionesHorario =
    time && !HORARIOS_24H.includes(time) ? [time, ...HORARIOS_24H] : HORARIOS_24H;
  const duracionTexto = isService ? formatearDuracion(product.duracion) : "";
  const vendedorNombre =
    typeof product.vendedor === "object" && product.vendedor !== null
      ? product.vendedor.nombre || ""
      : String(product.vendedor ?? "");

  const inputSx = {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    fontFamily: "inherit",
    fontSize: 12,
    padding: "6px",
    border: "1px solid #ccc",
    borderRadius: "4px",
    backgroundColor: "white",
  };

  return (
    <Box
      sx={{
        backgroundColor: "white",
        p: 3,
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        gap: { xs: 2, md: 5 },
        minHeight: 280,
      }}
    >
      {/* IMAGEN */}
      <Box
        sx={{
          width: { xs: "100%", md: "45%" },
          minHeight: 220,
          height: { xs: 250, md: 320 },
          backgroundColor: "#d9d9d9",
          flexShrink: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
          borderRadius: 1,
        }}
      >
        {imagenUrl ? (
          <Box
            component="img"
            src={imagenUrl}
            alt={product.nombre}
            sx={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
            }}
          />
        ) : (
          <Box sx={{ color: "#777", fontSize: 13 }}>Imagen no disponible</Box>
        )}
      </Box>

      {/* INFORMACIÓN */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* VENDEDOR / TIPO */}
        {(vendedorNombre || isService) && (
          <Box sx={{ fontSize: 12, color: "#B42318", fontWeight: 600, mb: 0.5 }}>
            {vendedorNombre ? `${vendedorNombre} · ` : ""}
            {isService ? "Servicio" : "Producto"}
            {product.categoria ? ` · ${product.categoria}` : ""}
          </Box>
        )}

        {/* NOMBRE */}
        <Box
          component="h1"
          sx={{
            fontSize: 20,
            m: 0,
            fontWeight: "bold",
          }}
        >
          {product.nombre}
        </Box>

        {/* RATING */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            mt: 1,
            flexWrap: "wrap",
          }}
        >
          <Box sx={{ color: "#F5B400" }}>
            {"★".repeat(Math.round(product.rating || 0))}
            <Box component="span" sx={{ color: "#ccc" }}>
              {"★".repeat(5 - Math.round(product.rating || 0))}
            </Box>
          </Box>

          <Box>{Number(product.rating || 0).toFixed(1)}</Box>

          <Box sx={{ color: "#777", fontSize: 12 }}>
            ({product.cantidadResenas} reseñas de clientes)
          </Box>
        </Box>

        {/* RESUMEN RÁPIDO DEL SERVICIO (MODALIDAD Y DURACIÓN) */}
        {isService && (product.modalidad || duracionTexto) && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}>
            {product.modalidad && (
              <Box
                sx={{
                  fontSize: 12,
                  color: "#374151",
                  backgroundColor: "#F3F4F6",
                  border: "1px solid #E5E7EB",
                  borderRadius: "4px",
                  px: 1,
                  py: 0.35,
                }}
              >
                Modalidad: <strong>{product.modalidad}</strong>
              </Box>
            )}
            {duracionTexto && (
              <Box
                sx={{
                  fontSize: 12,
                  color: "#374151",
                  backgroundColor: "#F3F4F6",
                  border: "1px solid #E5E7EB",
                  borderRadius: "4px",
                  px: 1,
                  py: 0.35,
                }}
              >
                Duración estimada: <strong>{duracionTexto}</strong>
              </Box>
            )}
          </Box>
        )}

        {/* RESTRICCIÓN DE EDAD PARA SERVICIOS */}
        {isService && product.mayoresEdad && (
          <Box sx={{ fontSize: 13, color: "#B42318", mt: 1.5 }}>
            Servicio apto solo para mayores de 18 años
          </Box>
        )}

        {/* PRECIO */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            mt: 1,
            flexWrap: "wrap",
          }}
        >
          <Box
            sx={{
              color: "#16A34A",
              fontSize: 25,
              fontWeight: "bold",
            }}
          >
            ${Number(product.precio || 0).toLocaleString("es-CL")}
            {isService && (
              <Box component="span" sx={{ fontSize: 13, fontWeight: "normal", color: "#555" }}>
                {" "}
                por servicio
              </Box>
            )}
          </Box>

          {product.precioAnterior != null && (
            <Box
              sx={{
                color: "#777",
                fontSize: 12,
                textDecoration: "line-through",
              }}
            >
              ${product.precioAnterior.toLocaleString("es-CL")}
            </Box>
          )}
        </Box>

        {/* STOCK PARA PRODUCTOS */}
        {!isService && (
          <Box
            sx={{
              color: product.stock > 0 ? "#16A34A" : "#DC2626",
              fontSize: 13,
              mt: 1,
            }}
          >
            {product.stock > 0
              ? `Stock disponible (${product.stock} ${product.stock === 1 ? "unidad" : "unidades"})`
              : "Sin stock"}
          </Box>
        )}

        {/* VARIANTES DE COLOR Y TALLA (productos agrupados del mismo vendedor) */}
        {!isService &&
          (product.variantes?.length ?? 0) > 1 &&
          (() => {
            const variantes = product.variantes;
            const colorActual = product.caracteristicas?.color
              ? String(product.caracteristicas.color).trim()
              : "";
            const tallaActual =
              product.caracteristicas?.talla != null
                ? String(product.caracteristicas.talla).trim()
                : "";
            const colores = [
              ...new Set(variantes.map((v) => v.color).filter(Boolean)),
            ];
            const tallas = [
              ...new Set(variantes.map((v) => v.talla).filter(Boolean)),
            ];
            const cambiarA = (idVar) => {
              if (!idVar || idVar === product.id) return;
              if (onSelectVariant) onSelectVariant(idVar);
              else navigate(`/producto/${idVar}`);
            };

            return (
              <Box className="pv-group">
                {colores.length > 0 && (
                  <Box>
                    <Box className="pv-label">
                      Color: <strong>{colorActual || "Seleccionar"}</strong>
                    </Box>
                    <Box className="pv-list">
                      {colores.map((col) => {
                        const activa =
                          col.toLowerCase() === colorActual.toLowerCase();
                        const match =
                          variantes.find(
                            (v) => v.color === col && v.talla === tallaActual
                          ) || variantes.find((v) => v.color === col);
                        return (
                          <button
                            key={col}
                            type="button"
                            title={col}
                            aria-label={`Color ${col}`}
                            aria-pressed={activa}
                            data-color={normalizarColor(col)}
                            className={`pv-color-btn${activa ? " activa" : ""}`}
                            onClick={() => cambiarA(match?.id)}
                          />
                        );
                      })}
                    </Box>
                  </Box>
                )}

                {tallas.length > 0 && (
                  <Box>
                    <Box className="pv-label">
                      Talla: <strong>{tallaActual || "Seleccionar"}</strong>
                    </Box>
                    <Box className="pv-list">
                      {tallas.map((tal) => {
                        const activa =
                          tal.toLowerCase() === tallaActual.toLowerCase();
                        const match =
                          variantes.find(
                            (v) => v.talla === tal && v.color === colorActual
                          ) || variantes.find((v) => v.talla === tal);
                        const sinStock = (match?.stock ?? 0) <= 0;
                        return (
                          <button
                            key={tal}
                            type="button"
                            aria-pressed={activa}
                            className={`pv-talla-btn${activa ? " activa" : ""}${sinStock ? " sin-stock" : ""}`}
                            onClick={() => cambiarA(match?.id)}
                          >
                            {tal}
                          </button>
                        );
                      })}
                    </Box>
                  </Box>
                )}
              </Box>
            );
          })()}

        {/* CONTROLES: DEBAJO DEL PRECIO */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 1, sm: 2 },
            mt: 3,
            flexWrap: "wrap",
          }}
        >
          {/* CANTIDAD DE UNIDADES O SERVICIOS */}
          <Box sx={{ minWidth: 85 }}>
            <Box sx={{ fontSize: 12, mb: 0.5 }}>
              Cantidad
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <CustomIconButton
                onClick={disminuirCantidad}
                ariaLabel="Disminuir cantidad"
              >
                <RemoveIcon />
              </CustomIconButton>

              <Box sx={{ minWidth: 12, textAlign: "center" }}>{quantity}</Box>

              <CustomIconButton
                onClick={aumentarCantidad}
                ariaLabel="Aumentar cantidad"
                disabled={!isService && quantity >= (product.stock ?? 0)}
              >
                <AddIcon />
              </CustomIconButton>
            </Box>
          </Box>

          {/* FECHA Y HORARIO PREFERIDOS (OPCIONALES, REFERENCIALES) */}
          {isService && (
            <>
              <Box sx={{ flex: 1, minWidth: 125 }}>
                <Box sx={{ fontSize: 12, mb: 0.5 }}>Fecha preferida (opcional)</Box>

                <DateField
                  value={date}
                  onChange={setDate}
                  min={hoyISO()}
                  inputStyle={inputSx}
                  ariaLabel="Fecha preferida del servicio"
                />
              </Box>

              <Box sx={{ flex: 1, minWidth: 110 }}>
                <Box sx={{ fontSize: 12, mb: 0.5 }}>Horario (opcional)</Box>

                <Box
                  component="select"
                  value={time ?? ""}
                  onChange={(event) => setTime(event.target.value)}
                  sx={inputSx}
                  aria-label="Horario preferido del servicio"
                >
                  <option value="">Por coordinar</option>
                  {opcionesHorario.map((hora) => (
                    <option key={hora} value={hora}>
                      {hora} hrs
                    </option>
                  ))}
                </Box>
              </Box>
            </>
          )}
        </Box>

        {isService && (
          <Box sx={{ fontSize: 12, color: "#6B7280", mt: 1 }}>
            La fecha y hora definitivas se coordinan con el proveedor después de la compra o mediante cotización.
          </Box>
        )}

        {/* BOTONES DEBAJO DE LOS CONTROLES */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            mt: 2,
            flexWrap: "wrap",
          }}
        >
          <CustomButton sx={{ flex: "1 1 130px" }} onClick={agregarAlCarrito}>
            Agregar al Carrito
          </CustomButton>

          <CustomButton
            variant="tertiary"
            sx={{ flex: "1 1 145px" }}
            onClick={solicitarCotizacion}
          >
            Solicitar Cotización
          </CustomButton>

          <CustomIconButton
            ariaLabel={
              enLista
                ? "Editar mis listas de deseos"
                : "Agregar a una lista de deseos"
            }
            onClick={abrirListasDeDeseos}
          >
            {enLista ? (
              <FavoriteIcon sx={{ color: "#EC3333" }} />
            ) : (
              <FavoriteBorderIcon />
            )}
          </CustomIconButton>
        </Box>
      </Box>

      <AddToListDialog
        open={dialogoListasAbierto}
        onClose={() => setDialogoListasAbierto(false)}
        tipo={tipoItem}
        itemId={product.id}
        onGuardado={alGuardarEnListas}
      />
    </Box>
  );
}