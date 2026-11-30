import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Box } from "@mui/material";

import Header from "../../components/organisms/Header/Header";
import Footer from "../../components/organisms/Footer/Footer";
import CustomButton from "../../components/atoms/Button/CustomButton";
import CustomDialog from "../../components/atoms/CustomDialog/CustomDialog";

import { returnService } from "../../services/returnService";
import { ventaService } from "../../services/saleService";
import "../../styles/RefundRequest.css";

const RefundRequest = () => {
  const [reason, setReason] = useState("");
  const [preference, setPreference] = useState("refund");
  const [details, setDetails] = useState("");
  const [evidence, setEvidence] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogTitle, setDialogTitle] = useState("Solicitud incompleta");

  const location = useLocation();
  const navigate = useNavigate();
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);

  const {
    id_venta,
    id_producto,
    cantidad: cantidadMaxima,
  } = location.state || {};

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cantidadElegida, setCantidadElegida] = useState(cantidadMaxima ?? 1);

  const reasons = [
    "Producto defectuoso",
    "No es lo que esperaba",
    "Llegó incompleto",
    "Producto equivocado",
    "Otro",
  ];

  const handleImageChange = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    const formatosPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!formatosPermitidos.includes(file.type)) {
      setDialogTitle("Formato no permitido");
      setDialogMessage("Selecciona una imagen JPG, PNG o WEBP.");
      setOpenDialog(true);
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setDialogTitle("Imagen demasiado grande");
      setDialogMessage("La imagen no puede superar los 5 MB.");
      setOpenDialog(true);
      event.target.value = "";
      return;
    }

    setEvidence(file);
    setPreviewImage(URL.createObjectURL(file));
  };

  useEffect(() => {
    return () => {
      if (previewImage) {
        URL.revokeObjectURL(previewImage);
      }
    };
  }, [previewImage]);

  useEffect(() => {
    const cargarProducto = async () => {
      try {
        const compras = await ventaService.getMisCompras();

        const venta = compras.find(
          (item) => item.id_venta === id_venta
        );

        if (!venta) {
          throw new Error("No se encontró la compra.");
        }

        const producto = venta.productos.find(
          (item) => item.id === id_producto
        );

        if (!producto) {
          throw new Error("No se encontró el producto en la compra.");
        }

        setProduct({
          order: venta.id_venta,
          purchaseDate: new Date(venta.fecha).toLocaleDateString("es-CL"),
          seller: venta.vendedor,
          customer: venta.cliente,
          paymentMethod: venta.medio_pago,
          name: producto.nombre,
          unitPrice: producto.cantidad > 0
            ? producto.total / producto.cantidad
            : 0,
          image: producto.imagen,
        });
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    if (!id_venta || !id_producto || !cantidadMaxima) {
      setError("No se recibieron los datos de la compra.");
      setLoading(false);
      return;
    }

    cargarProducto();
  }, [id_venta, id_producto, cantidadMaxima]);

  const money = (value) =>
    new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    }).format(value);

  const cerrarDialogo = () => {
    setOpenDialog(false);
    if (solicitudEnviada) navigate("/seguimiento-devoluciones");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!reason) {
      setDialogTitle("Solicitud incompleta");
      setDialogMessage("Selecciona un motivo para la devolución.");
      setOpenDialog(true);
      return;
    }

    try {
      const resultado = await returnService.crearDevolucion(
        id_venta,
        id_producto,
        cantidadElegida,
        reason,
        preference === "refund" ? "Reembolso" : "Cambio",
        evidence
      );

      setDialogTitle("¡Solicitud enviada!");
      setSolicitudEnviada(true);
      setDialogMessage(
        resultado?.message || "Devolución solicitada correctamente."
      );
      setOpenDialog(true);
    } catch (error) {
      setDialogTitle("Error en la solicitud");
      setDialogMessage(
        error.message || "No se pudo solicitar la devolución."
      );
      setOpenDialog(true);
    }
  };

  if (loading) {
    return <div className="rr-form">Cargando producto...</div>;
  }

  if (error || !product) {
    return <div className="rr-form">{error || "No se encontró el producto."}</div>;
  }

  return (
    <div className="rr-page">
      <Header />

      <form className="rr-form" onSubmit={handleSubmit}>
        <h1 className="rr-title">Solicitar devolución</h1>

        <p className="rr-subtitle">
          Pedido {product.order} · Comprado el {product.purchaseDate} a{" "}
          {product.seller}
        </p>

        <div className="rr-product-card">
          <div className="rr-product-thumb" />

          <div>
            <h2 className="rr-product-title">{product.name}</h2>

            <p className="rr-product-meta">
              Pedido {product.order} · {product.customer} ·{" "}
              {cantidadElegida} {cantidadElegida === 1 ? "unidad" : "unidades"} ·{" "}
              {money(product.unitPrice * cantidadElegida)}
            </p>
          </div>
        </div>

        {cantidadMaxima > 1 && (
          <div className="rr-section">
            <h3 className="rr-section-title">
              Unidades a devolver (máximo {cantidadMaxima})
            </h3>

            <select
              className="rr-select"
              value={cantidadElegida}
              onChange={(e) => setCantidadElegida(Number(e.target.value))}
            >
              {Array.from({ length: cantidadMaxima }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="rr-section">
          <h3 className="rr-section-title">Motivo de la devolución</h3>

          <div className="rr-reasons">
            {reasons.map((item) => {
              const selected = reason === item;

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  className={`rr-reason-btn ${selected ? "selected" : ""}`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rr-section rr-section-preference">
          <h3 className="rr-section-title">¿Qué prefieres?</h3>

          <div className="rr-preferences-grid">
            <button
              type="button"
              onClick={() => setPreference("refund")}
              className={`rr-preference-card ${
                preference === "refund" ? "selected" : ""
              }`}
            >
              <strong className="rr-preference-title">
                Reembolso de dinero
              </strong>

              <span className="rr-preference-desc">
                Se devuelve al mismo medio de pago utilizado en la compra.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPreference("exchange")}
              className={`rr-preference-card ${
                preference === "exchange" ? "selected" : ""
              }`}
            >
              <strong className="rr-preference-title">
                Cambio de producto
              </strong>

              <span className="rr-preference-desc">
                Cambia por otro producto del mismo emprendedor.
              </span>
            </button>
          </div>
        </div>

        <div className="rr-summary-box">
          <strong className="rr-summary-title">
            {preference === "refund"
              ? "Resumen del reembolso"
              : "Resumen del cambio"}
          </strong>

          <div className="rr-summary-row">
            <span>
              {preference === "refund"
                ? "Monto a reembolsar"
                : "Valor del producto actual"}
            </span>

            <strong>{money(product.unitPrice * cantidadElegida)}</strong>
          </div>

          {preference === "refund" && (
            <div className="rr-summary-row">
              <span>Medio de pago original</span>
              <strong>{product.paymentMethod}</strong>
            </div>
          )}
        </div>

        <div className="rr-details-section">
          <label htmlFor="return-details" className="rr-label">
            Detalle (opcional)
          </label>

          <textarea
            id="return-details"
            className="rr-textarea"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Cuéntanos qué ocurrió con el producto..."
            rows={3}
          />
        </div>

        <div className="rr-evidence-section">
          <label htmlFor="return-evidence" className="rr-label">
            Adjuntar evidencia (opcional)
          </label>

          <input
            id="return-evidence"
            className="rr-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
          />

          {previewImage && (
            <div className="rr-preview">
              <p className="rr-preview-label">Imagen seleccionada:</p>

              <img
                src={previewImage}
                alt="Evidencia de devolución"
                className="rr-preview-img"
              />

              <p className="rr-preview-name">{evidence.name}</p>
            </div>
          )}
        </div>

        <div className="rr-actions">
          <CustomButton
            variant="secondary"
            type="button"
            onClick={() => window.history.back()}
            sx={{
              minWidth: "110px",
              fontSize: "11px",
              borderWidth: "1px",
            }}
          >
            Cancelar
          </CustomButton>

          <CustomButton
            variant="primary"
            type="submit"
            sx={{
              minWidth: "140px",
              fontSize: "11px",
            }}
          >
            Enviar solicitud
          </CustomButton>
        </div>
      </form>

      <CustomDialog
        open={openDialog}
        onClose={cerrarDialogo}
        title={dialogTitle}
        maxWidth="xs"
        actions={
          <CustomButton variant="primary" onClick={cerrarDialogo}>
            Entendido
          </CustomButton>
        }
      >
        <Box className="rr-dialog-text">{dialogMessage}</Box>
      </CustomDialog>

      <Footer />
    </div>
  );
};

export default RefundRequest;