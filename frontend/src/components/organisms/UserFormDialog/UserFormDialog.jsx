import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import AddIcon from "@mui/icons-material/Add";
import CustomButton from "../../atoms/Button/CustomButton";
import CompanyAddressFields, {
  direccionLocalVacia,
  validarYConstruirDireccionLocal,
} from "../../molecules/CompanyAddressFields/CompanyAddressFields";
import formatRut, { isValidRut } from "../../../services/format";
import { authService, limpiarRut } from "../../../services/authService";
import { obtenerUsuarioDetalle } from "../../../services/adminService";
import {
  soloLetras,
  soloDigitos,
  soloCorreo,
  esNombreValido,
  esCorreoValido,
  esTelefonoValido,
  esUrlValida,
  telefonoADigitos,
} from "../../../services/validaciones";

const MAX_TELEFONOS = 5;

const empresaVacia = {
  rut: "",
  nombre: "",
  giro: "",
  paginaWeb: "",
  telefonos: [""],
  direccion: { ...direccionLocalVacia },
};

const vacio = {
  rut: "",
  nombre: "",
  correo: "",
  clave: "",
  fechaNacimiento: "",
  tipo: "cliente",
  telefonos: [""],
  direccion: { ...direccionLocalVacia },
  empresa: { ...empresaVacia, direccion: { ...direccionLocalVacia } },
};

const hoyISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Escribe la fecha como dd/mm/aaaa: agrega las barras solas mientras se teclean los números
const aplicarMascaraFecha = (texto) => {
  const d = texto.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

// "25/12/1999" -> "1999-12-25". Devuelve null si no es una fecha real.
const fechaAISO = (texto) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const [, dd, mm, aaaa] = m;
  const fecha = new Date(Number(aaaa), Number(mm) - 1, Number(dd));
  const esReal =
    fecha.getFullYear() === Number(aaaa) &&
    fecha.getMonth() === Number(mm) - 1 &&
    fecha.getDate() === Number(dd);
  return esReal && Number(aaaa) >= 1940 ? `${aaaa}-${mm}-${dd}` : null;
};

// "1999-12-25" -> "25/12/1999". Devuelve "" si no viene fecha válida.
const isoAFecha = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

const normalizarRut = (rut) => rut.trim().replace(/\./g, "").toLowerCase();

const aDireccionForm = (d) =>
  d
    ? {
        calle: d.calle ?? "",
        numero: d.numero ?? "",
        pasaje: d.pasaje ?? "",
        sector: d.sector ?? "",
        descripcion: d.descripcion ?? "",
        region: d.region ?? "",
        provincia: d.provincia ?? "",
        idComuna: d.idComuna ?? "",
      }
    : { ...direccionLocalVacia };

// Editor reutilizable para listas de teléfonos (usuario o empresa), hasta 5 números de 9 dígitos.
const PhoneListEditor = ({ titulo, telefonos, onChange }) => {
  const actualizar = (indice, valor) => {
    onChange(telefonos.map((t, i) => (i === indice ? soloDigitos(valor, 9) : t)));
  };

  const agregar = () => {
    if (telefonos.length < MAX_TELEFONOS) onChange([...telefonos, ""]);
  };

  const quitar = (indice) => {
    if (telefonos.length <= 1) onChange([""]);
    else onChange(telefonos.filter((_, i) => i !== indice));
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#444" }}>
        {titulo}
      </Typography>
      {telefonos.map((tel, idx) => (
        <Box key={idx} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            label={`Teléfono ${idx + 1}`}
            placeholder="912345678"
            value={tel}
            onChange={(e) => actualizar(idx, e.target.value)}
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start">+56</InputAdornment>,
              },
              htmlInput: { inputMode: "numeric", maxLength: 9 },
            }}
          />
          <IconButton
            size="small"
            onClick={() => quitar(idx)}
            title={telefonos.length <= 1 ? "Limpiar teléfono" : "Quitar teléfono"}
            aria-label={`Quitar teléfono ${idx + 1}`}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      {telefonos.length < MAX_TELEFONOS && (
        <Box>
          <CustomButton
            variant="secondary"
            size="small"
            startIcon={<AddIcon />}
            onClick={agregar}
            sx={{ textTransform: "none" }}
          >
            Agregar teléfono
          </CustomButton>
        </Box>
      )}
    </Box>
  );
};

/*
 * Formulario para crear o editar un usuario desde el panel de administración.
 * `usuario` -> null para crear uno nuevo, o el objeto del usuario para editar (con pestañas de Cuenta, Teléfonos, Dirección y Empresa).
 * `ruts` es la lista de RUT ya registrados, para avisar si se repite al crear.
 * `onGuardar` debe devolver una promesa; si se rechaza, el mensaje se muestra en el formulario.
 * No tiene campo "Estado": la API lo calcula (Activo = tiene la sesión iniciada).
 */
const UserFormDialog = ({ open, usuario = null, ruts = [], onClose, onGuardar }) => {
  const editando = Boolean(usuario);
  const rutSesion = authService.getCurrentUser()?.rut ?? "";
  const editandoCuentaPropia =
    editando && Boolean(rutSesion) && normalizarRut(rutSesion) === normalizarRut(usuario?.rut ?? "");

  const [tab, setTab] = useState(0);
  const [form, setForm] = useState(vacio);
  const [tieneEmpresaExistente, setTieneEmpresaExistente] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setTab(0);
    setError("");
    setGuardando(false);
    setTieneEmpresaExistente(false);

    if (!open) {
      setForm(vacio);
      setCargandoDetalle(false);
      return;
    }

    if (!usuario) {
      setForm(vacio);
      setCargandoDetalle(false);
      return;
    }

    const tipoNormalizado = String(usuario.tipo ?? "").trim().toLowerCase();
    setForm({
      ...vacio,
      rut: formatRut(usuario.rut ?? ""),
      nombre: usuario.nombre ?? "",
      correo: usuario.correo && usuario.correo !== "Sin correo" ? usuario.correo : "",
      clave: "",
      fechaNacimiento: isoAFecha(usuario.fechaNacimiento),
      tipo: tipoNormalizado === "admin" ? "administrador" : tipoNormalizado || "cliente",
      telefonos: [""],
      direccion: { ...direccionLocalVacia },
      empresa: { ...empresaVacia, direccion: { ...direccionLocalVacia } },
    });

    let activo = true;
    setCargandoDetalle(true);

    obtenerUsuarioDetalle(usuario.rut)
      .then((detalle) => {
        if (!activo) return;
        const emp = detalle.empresas?.[0] ?? null;
        setTieneEmpresaExistente(Boolean(emp));
        setForm((prev) => ({
          ...prev,
          fechaNacimiento: prev.fechaNacimiento || isoAFecha(detalle.fechaNacimiento),
          telefonos: detalle.telefonos?.length ? detalle.telefonos.map(telefonoADigitos) : [""],
          direccion: aDireccionForm(detalle.direcciones?.[0]),
          empresa: emp
            ? {
                rut: formatRut(emp.rut ?? ""),
                nombre: emp.nombre ?? "",
                giro: emp.giro ?? "",
                paginaWeb: emp.paginaWeb ?? "",
                telefonos: emp.telefonos?.length ? emp.telefonos.map(telefonoADigitos) : [""],
                direccion: aDireccionForm(emp.direccion),
              }
            : { ...empresaVacia, direccion: { ...direccionLocalVacia } },
        }));
      })
      .catch((e) => {
        if (activo) setError(`No se pudieron cargar teléfonos, dirección o empresa (${e.message}).`);
      })
      .finally(() => {
        if (activo) setCargandoDetalle(false);
      });

    return () => {
      activo = false;
    };
  }, [open, usuario]);

  const esVendedor = form.tipo === "vendedor" || form.tipo === "ambos";
  const tabActiva = !esVendedor && tab === 3 ? 0 : tab;

  const handleChange = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
  };

  const fallarEnTab = (indiceTab, mensaje) => {
    if (editando) setTab(indiceTab);
    setError(mensaje);
  };

  const handleGuardar = async () => {
    const rut = form.rut.trim();

    if ((!editando && (!rut || !form.clave)) || !form.nombre.trim() || !form.correo.trim() || !form.fechaNacimiento) {
      fallarEnTab(
        0,
        editando
          ? "Nombre, correo y fecha de nacimiento son obligatorios."
          : "Rut, nombre, correo, contraseña y fecha de nacimiento son obligatorios."
      );
      return;
    }
    if (!editando && !isValidRut(rut)) {
      fallarEnTab(0, "Ingresa un RUT válido, por ejemplo 12.345.678-5.");
      return;
    }
    if (!esNombreValido(form.nombre)) {
      fallarEnTab(0, "El nombre solo puede tener letras y debe tener al menos 3 caracteres.");
      return;
    }
    if (!editando && ruts.some((r) => normalizarRut(r) === normalizarRut(rut))) {
      fallarEnTab(0, "Ya existe un usuario con ese RUT.");
      return;
    }
    if (!esCorreoValido(form.correo)) {
      fallarEnTab(0, "El correo electrónico no es válido.");
      return;
    }
    if ((!editando || form.clave) && (form.clave.length < 8 || form.clave.length > 72)) {
      fallarEnTab(0, "La contraseña debe tener entre 8 y 72 caracteres.");
      return;
    }
    if ((!editando || form.clave) && /\s/.test(form.clave)) {
      fallarEnTab(0, "La contraseña no puede contener espacios.");
      return;
    }
    const fechaISO = fechaAISO(form.fechaNacimiento);
    if (!fechaISO) {
      fallarEnTab(0, "La fecha de nacimiento debe ser real, desde 1940, y tener el formato dd/mm/aaaa.");
      return;
    }
    if (fechaISO > hoyISO()) {
      fallarEnTab(0, "La fecha de nacimiento no puede ser futura.");
      return;
    }

    let telefonosLimpiados;
    let direccionDto;
    let empresaDto;

    if (editando) {
      telefonosLimpiados = form.telefonos.filter(Boolean);
      if (telefonosLimpiados.some((t) => !esTelefonoValido(t))) {
        fallarEnTab(1, "Cada teléfono del usuario debe tener 9 dígitos, por ejemplo 912345678.");
        return;
      }

      const resDir = validarYConstruirDireccionLocal(form.direccion, "de la dirección");
      if (resDir.error) {
        fallarEnTab(2, resDir.error);
        return;
      }
      direccionDto = resDir.direccion ?? null;

      if (esVendedor) {
        const emp = form.empresa;
        const telefonosEmp = emp.telefonos.filter(Boolean);
        const resDirEmp = validarYConstruirDireccionLocal(emp.direccion, "del local");
        const hayDatosEmpresa = Boolean(
          tieneEmpresaExistente ||
            emp.rut.trim() ||
            emp.nombre.trim() ||
            emp.giro.trim() ||
            emp.paginaWeb.trim() ||
            telefonosEmp.length > 0 ||
            resDirEmp.direccion ||
            resDirEmp.error
        );

        if (hayDatosEmpresa) {
          if (!emp.rut.trim() || !emp.nombre.trim()) {
            fallarEnTab(3, "Para guardar una empresa debes indicar su RUT y nombre.");
            return;
          }
          if (!tieneEmpresaExistente && !isValidRut(emp.rut)) {
            fallarEnTab(3, "El RUT de la empresa no es válido, por ejemplo 76.123.456-7.");
            return;
          }
          if (emp.paginaWeb.trim() && !esUrlValida(emp.paginaWeb)) {
            fallarEnTab(3, "La página web debe empezar con http:// o https://, por ejemplo https://mitienda.cl");
            return;
          }
          if (telefonosEmp.some((t) => !esTelefonoValido(t))) {
            fallarEnTab(3, "Cada teléfono de la empresa debe tener 9 dígitos, por ejemplo 912345678.");
            return;
          }
          if (resDirEmp.error) {
            fallarEnTab(3, resDirEmp.error);
            return;
          }

          empresaDto = {
            rut: limpiarRut(emp.rut),
            nombre: emp.nombre.trim(),
            giro: emp.giro.trim(),
            paginaweb: emp.paginaWeb.trim(),
            telefonos: telefonosEmp,
            direccion: resDirEmp.direccion ?? null,
          };
        }
      }
    }

    const datos = editando
      ? {
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          ...(form.clave ? { clave: form.clave } : {}),
          fechaNacimiento: fechaISO, // formato aaaa-mm-dd, el que recibe la API
          tipo: form.tipo,
          telefonos: telefonosLimpiados,
          direccion: direccionDto,
          ...(empresaDto ? { empresa: empresaDto } : {}),
        }
      : {
          rut: limpiarRut(rut), // sin puntos y con guion, el formato que recibe la API
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          clave: form.clave,
          fechaNacimiento: fechaISO, // formato aaaa-mm-dd, el que recibe la API
          tipo: form.tipo,
        };

    setError("");
    setGuardando(true);
    // La contraseña nunca se imprime: solo se confirma si se capturó
    console.log(
      editando ? "[Usuarios] Editar usuario:" : "[Usuarios] Crear usuario:",
      { ...datos, rut: editando ? usuario.rut : datos.rut, ...(datos.clave ? { clave: "[oculta]" } : {}) }
    );

    try {
      await onGuardar(datos); // la pantalla llama a la API; si falla, el mensaje se muestra aquí
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onClose={guardando ? undefined : onClose} fullWidth maxWidth={editando ? "sm" : "xs"}>
      <DialogTitle sx={{ pb: editando ? 1 : 2 }}>
        {editando ? `Editar usuario — ${usuario?.nombre ?? ""}` : "Nuevo usuario"}
      </DialogTitle>

      {editando && (
        <Box sx={{ borderBottom: 1, borderColor: "divider", px: 3 }}>
          <Tabs
            value={tabActiva}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 40,
              "& .MuiTab-root": { textTransform: "none", fontSize: 13, minHeight: 40, py: 0.5 },
              "& .Mui-selected": { color: "#EC3333 !important", fontWeight: 600 },
              "& .MuiTabs-indicator": { backgroundColor: "#EC3333" },
            }}
          >
            <Tab label="Cuenta" value={0} />
            <Tab label="Teléfonos" value={1} />
            <Tab label="Dirección" value={2} />
            {esVendedor && <Tab label="Empresa" value={3} />}
          </Tabs>
        </Box>
      )}

      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, paddingTop: "16px !important" }}>
        {editando && cargandoDetalle && tabActiva > 0 ? (
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1.5, py: 4, color: "#666" }}>
            <CircularProgress size={18} sx={{ color: "#EC3333" }} />
            <Typography sx={{ fontSize: 13 }}>Cargando datos del usuario...</Typography>
          </Box>
        ) : (
          <>
            {(!editando || tabActiva === 0) && (
              <>
                <TextField
                  label="RUT"
                  placeholder="12.345.678-5"
                  size="small"
                  disabled={editando}
                  helperText={editando ? "El RUT no se puede modificar." : undefined}
                  value={form.rut}
                  onChange={(e) => setForm({ ...form, rut: formatRut(e.target.value) })}
                  slotProps={{ htmlInput: { maxLength: 12 } }}
                />
                <TextField
                  label="Nombre completo"
                  size="small"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: soloLetras(e.target.value) })}
                />
                <TextField
                  label="Correo electrónico"
                  type="email"
                  size="small"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: soloCorreo(e.target.value) })}
                  slotProps={{ htmlInput: { maxLength: 100 } }}
                />
                <TextField
                  label={editando ? "Nueva contraseña (opcional)" : "Contraseña"}
                  type="password"
                  size="small"
                  autoComplete="new-password"
                  helperText={editando ? "Déjala vacía para mantener la contraseña actual." : "Entre 8 y 72 caracteres."}
                  value={form.clave}
                  onChange={handleChange("clave")}
                  slotProps={{ htmlInput: { maxLength: 72 } }}
                />
                <TextField
                  label="Fecha de nacimiento"
                  placeholder="dd/mm/aaaa"
                  size="small"
                  value={form.fechaNacimiento}
                  onChange={(e) => setForm({ ...form, fechaNacimiento: aplicarMascaraFecha(e.target.value) })}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { inputMode: "numeric", maxLength: 10 },
                  }}
                />

                <TextField
                  select
                  label="Tipo de usuario"
                  size="small"
                  disabled={editandoCuentaPropia}
                  helperText={editandoCuentaPropia ? "No puedes cambiar tu propio rol de administrador." : undefined}
                  value={form.tipo}
                  onChange={handleChange("tipo")}
                >
                  <MenuItem value="cliente">Cliente</MenuItem>
                  <MenuItem value="vendedor">Vendedor</MenuItem>
                  <MenuItem value="ambos">Cliente y vendedor</MenuItem>
                  <MenuItem value="administrador">Administrador</MenuItem>
                </TextField>
              </>
            )}

            {editando && tabActiva === 1 && (
              <PhoneListEditor
                titulo="Teléfonos de contacto (opcional, máx. 5)"
                telefonos={form.telefonos}
                onChange={(telefonos) => setForm({ ...form, telefonos })}
              />
            )}

            {editando && tabActiva === 2 && (
              <CompanyAddressFields
                titulo="Dirección principal (opcional)"
                form={form.direccion}
                onChange={(direccion) => setForm({ ...form, direccion })}
              />
            )}

            {editando && esVendedor && tabActiva === 3 && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
                  <TextField
                    label="RUT empresa"
                    placeholder="76.123.456-7"
                    size="small"
                    disabled={tieneEmpresaExistente}
                    helperText={tieneEmpresaExistente ? "El RUT de empresa no se puede modificar." : undefined}
                    value={form.empresa.rut}
                    onChange={(e) =>
                      setForm({ ...form, empresa: { ...form.empresa, rut: formatRut(e.target.value) } })
                    }
                    slotProps={{ htmlInput: { maxLength: 12 } }}
                  />
                  <TextField
                    label="Nombre de empresa"
                    size="small"
                    value={form.empresa.nombre}
                    onChange={(e) =>
                      setForm({ ...form, empresa: { ...form.empresa, nombre: e.target.value } })
                    }
                    slotProps={{ htmlInput: { maxLength: 100 } }}
                  />
                  <TextField
                    label="Giro comercial (opcional)"
                    size="small"
                    value={form.empresa.giro}
                    onChange={(e) =>
                      setForm({ ...form, empresa: { ...form.empresa, giro: e.target.value } })
                    }
                    slotProps={{ htmlInput: { maxLength: 100 } }}
                  />
                  <TextField
                    label="Página web (opcional)"
                    placeholder="https://mitienda.cl"
                    size="small"
                    value={form.empresa.paginaWeb}
                    onChange={(e) =>
                      setForm({ ...form, empresa: { ...form.empresa, paginaWeb: e.target.value } })
                    }
                    slotProps={{ htmlInput: { maxLength: 100 } }}
                  />
                </Box>

                <PhoneListEditor
                  titulo="Teléfonos de la empresa (opcional, máx. 5)"
                  telefonos={form.empresa.telefonos}
                  onChange={(telefonos) => setForm({ ...form, empresa: { ...form.empresa, telefonos } })}
                />

                <CompanyAddressFields
                  titulo="Dirección del local (opcional)"
                  form={form.empresa.direccion}
                  onChange={(direccion) => setForm({ ...form, empresa: { ...form.empresa, direccion } })}
                />
              </Box>
            )}
          </>
        )}

        {error && <span style={{ color: "#EF4444", fontSize: 13 }}>{error}</span>}
      </DialogContent>
      <DialogActions sx={{ padding: "0 24px 16px" }}>
        <CustomButton variant="secondary" size="small" onClick={onClose} disabled={guardando}>
          Cancelar
        </CustomButton>
        <CustomButton
          variant="primary"
          size="small"
          onClick={handleGuardar}
          disabled={guardando || cargandoDetalle}
          sx={{ border: "2px solid #EC3333" }}
        >
          {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Guardar"}
        </CustomButton>
      </DialogActions>
    </Dialog>
  );
};

export default UserFormDialog;
