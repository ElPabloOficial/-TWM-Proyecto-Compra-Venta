import { useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";

const LIMITE_EMPRESAS = 3;

const ROJO = "#EC3333";
const ROJO_SUAVE = "#FDE7E7";
const tarjeta = { border: "1px solid #E0E0E0", borderRadius: 2, padding: 2, backgroundColor: "#fff" };

const formatearPrecio = (numero) => `$${Number(numero).toLocaleString("es-CL")}`;

// Dónde se entrega el pedido y con qué empresa de despacho. Los servicios no necesitan dirección.
//   requiereDespacho -> si el carrito tiene al menos un producto
//   direcciones      -> [{ id, texto, detalle }] las direcciones del usuario
//   opciones         -> [{ id, nombre, costo, dias }] empresas que pueden llevar el pedido (la API ya las filtra)
const ConfirmPurchaseTools = ({
  requiereDespacho,
  direcciones,
  direccionId,
  onElegirDireccion,
  cargando,
  opciones = [],
  cantidadEnvios = 1,
  empresaId = "",
  onElegirEmpresa = () => {},
  cargandoOpciones = false,
  errorOpciones = "",
}) => {
  const [verTodasEmpresas, setVerTodasEmpresas] = useState(false);

  // Si está colapsado, muestra las primeras 3 (y conserva la elegida si quedó más abajo)
  const opcionesVisibles = (() => {
    if (verTodasEmpresas || opciones.length <= LIMITE_EMPRESAS) return opciones;
    const primeras = opciones.slice(0, LIMITE_EMPRESAS);
    const elegida = opciones.find((o) => String(o.id) === String(empresaId));
    if (elegida && !primeras.some((o) => String(o.id) === String(elegida.id))) {
      return [...primeras, elegida];
    }
    return primeras;
  })();

  if (!requiereDespacho) {
    return (
      <Box sx={tarjeta}>
        <Box sx={{ fontSize: 13 }}>Sin despacho</Box>
        <Box sx={{ fontSize: 12, color: "#666", marginTop: 1 }}>
          Tu compra solo tiene servicios, así que no necesitas una dirección de entrega.
        </Box>
      </Box>
    );
  }

  return (
    <>
    <Box sx={tarjeta}>
      <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <Box component="span">Enviar a</Box>
        <Box component={Link} to="/direcciones" sx={{ color: ROJO, textDecoration: "none" }}>
          Administrar direcciones
        </Box>
      </Box>

      {cargando ? (
        <Box sx={{ fontSize: 12, color: "#666", marginTop: 1 }}>Cargando tus direcciones...</Box>
      ) : direcciones.length === 0 ? (
        <Box sx={{ fontSize: 12, color: ROJO, marginTop: 1 }}>
          No tienes direcciones guardadas. Agrega una en “Administrar direcciones” para poder recibir tu pedido.
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, marginTop: 1.5 }}>
          {direcciones.map((d) => {
            const activa = String(d.id) === String(direccionId);
            return (
              <Box
                key={d.id}
                component="button"
                type="button"
                aria-pressed={activa}
                onClick={() => onElegirDireccion(String(d.id))}
                sx={{
                  textAlign: "left",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  padding: 1.5,
                  borderRadius: 1,
                  border: `1px solid ${activa ? ROJO : "#E0E0E0"}`,
                  backgroundColor: activa ? ROJO_SUAVE : "#fff",
                }}
              >
                <Box sx={{ fontSize: 14 }}>{d.texto}</Box>
                {d.detalle && <Box sx={{ fontSize: 12, color: "#666" }}>{d.detalle}</Box>}
              </Box>
            );
          })}
        </Box>
      )}

    </Box>

    <Box sx={tarjeta}>
      <Box sx={{ fontSize: 13 }}>Empresa de despacho</Box>

      {cantidadEnvios > 1 && (
        <Box
          sx={{
            marginTop: 1,
            padding: 1.25,
            borderRadius: 1,
            border: "1px solid #F3D1CE",
            backgroundColor: "#FEF5F4",
            fontSize: 12,
            color: "#7A271A",
          }}
        >
          Tu compra incluye productos de <strong>{cantidadEnvios} vendedores</strong>. Se generará una orden y un envío por
          cada vendedor; los precios mostrados ya corresponden a la suma total.
        </Box>
      )}

      {cargandoOpciones ? (
        <Box sx={{ fontSize: 12, color: "#666", marginTop: 1 }}>Buscando empresas que puedan llevar tu pedido...</Box>
      ) : errorOpciones ? (
        <Box role="alert" sx={{ fontSize: 12, color: ROJO, marginTop: 1 }}>{errorOpciones}</Box>
      ) : opciones.length === 0 ? (
        <Box role="alert" sx={{ fontSize: 12, color: ROJO, marginTop: 1 }}>
          Ninguna empresa de despacho puede transportar este pedido por su peso o tamaño. Prueba con menos unidades o
          compra los productos por separado.
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, marginTop: 1.5 }}>
          {opcionesVisibles.map((o) => {
            const activa = String(o.id) === String(empresaId);
            return (
              <Box
                key={o.id}
                component="button"
                type="button"
                aria-pressed={activa}
                onClick={() => onElegirEmpresa(String(o.id))}
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 2,
                  textAlign: "left",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  padding: 1.5,
                  borderRadius: 1,
                  border: `1px solid ${activa ? ROJO : "#E0E0E0"}`,
                  backgroundColor: activa ? ROJO_SUAVE : "#fff",
                }}
              >
                <Box>
                  <Box sx={{ fontSize: 14 }}>{o.nombre}</Box>
                  {o.dias != null && (
                    <Box sx={{ fontSize: 12, color: "#666" }}>
                      Llega en {o.dias} {o.dias === 1 ? "día" : "días"} aprox.
                    </Box>
                  )}
                  {o.detalleVendedores?.length > 1 && (
                    <Box sx={{ fontSize: 11.5, color: "#666", marginTop: 0.5 }}>
                      {o.detalleVendedores
                        .map((d) => `${d.nombre}: ${formatearPrecio(d.costo)}`)
                        .join(" · ")}
                    </Box>
                  )}
                </Box>
                <Box sx={{ fontSize: 14, fontWeight: 700 }}>{formatearPrecio(o.costo)}</Box>
              </Box>
            );
          })}

          {opciones.length > LIMITE_EMPRESAS && (
            <Box
              component="button"
              type="button"
              onClick={() => setVerTodasEmpresas((v) => !v)}
              sx={{
                alignSelf: "flex-start",
                marginTop: 0.5,
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "inherit",
                color: ROJO,
                backgroundColor: "#fff",
                border: `1px solid ${ROJO}`,
                borderRadius: 1,
                cursor: "pointer",
                "&:hover": { backgroundColor: ROJO_SUAVE },
              }}
            >
              {verTodasEmpresas
                ? "Ver menos"
                : `Ver todas (${opciones.length})`}
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ fontSize: 11, color: "#888", marginTop: 1.5 }}>
        El precio del envío depende del peso y el tamaño de tu pedido y de la empresa que elijas. Se paga junto con la compra.
      </Box>
    </Box>
    </>
  );
};

export default ConfirmPurchaseTools;
