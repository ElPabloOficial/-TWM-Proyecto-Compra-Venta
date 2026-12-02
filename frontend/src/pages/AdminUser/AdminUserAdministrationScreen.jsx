import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import Alert from "@mui/material/Alert";
import AdminTemplate from "../../components/templates/SellerTemplate/SellerTemplate";
import AdminUserTools from "../../components/molecules/AdminUserTools/AdminUserTools";
import AdminUserTable from "../../components/organisms/AdminUserTable/AdminUserTable";
import UserFormDialog from "../../components/organisms/UserFormDialog/UserFormDialog";
import CustomButton from "../../components/atoms/Button/CustomButton";
import ErrorState from "../../components/molecules/ErrorState/ErrorState";
import ConfirmDialog from "../../components/molecules/ConfirmDialog/ConfirmDialog";
import {
  listarUsuarios,
  crearUsuario as crearUsuarioApi,
  actualizarUsuario as actualizarUsuarioApi,
  eliminarUsuario as eliminarUsuarioApi,
} from "../../services/adminService";
import { authService } from "../../services/authService";
import { useToast } from "../../context/ToastContext";

const POR_PAGINA = 5; // usuarios mostrados por pagina

const normalizar = (texto) =>  // texto en minusculas y sin tildes
  texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const limpiarRut = (rut) => rut.replace(/[.-]/g, ""); //rut sin puntos ni guion

// deja solo letras, numeros y espacios(elimina cualquier símbolos)
const soloLetrasNumeros = (texto) => texto.replace(/[^\p{L}\p{N} ]/gu, "");

const AdminUserAdministrationScreen = () => {
  const { mostrarToast } = useToast();
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [errorAccion, setErrorAccion] = useState("");
  //Filtros y pagina
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("");
  const [estado, setEstado] = useState("");
  const [pagina, setPagina] = useState(1);

  const [dialogoAbierto, setDialogoAbierto] = useState(false); // crear / editar usuario
  const [usuarioAEditar, setUsuarioAEditar] = useState(null);
  const [usuarioAEliminar, setUsuarioAEliminar] = useState(null); // usuario pendiente de confirmar

  const cambiarFiltro = (setter) => (valor) => {
    setter(valor);
    setPagina(1);
  };

  const cargar = () => {
    setCargando(true);
    setErrorCarga("");
    listarUsuarios()
      .then(setUsuarios)
      .catch((e) => setErrorCarga(e.message))
      .finally(() => setCargando(false));
  };

  useEffect(cargar, []);

  const abrirNuevo = () => {
    setUsuarioAEditar(null);
    setDialogoAbierto(true);
  };

  const abrirEditar = (usuario) => {
    setUsuarioAEditar(usuario);
    setDialogoAbierto(true);
  };

  const cerrarDialogo = () => {
    setDialogoAbierto(false);
    setUsuarioAEditar(null);
  };

  const guardarUsuario = async (datos) => {
    if (usuarioAEditar) {
      const actualizado = await actualizarUsuarioApi(usuarioAEditar.rut, datos); // si falla, el formulario muestra el error
      setUsuarios((actuales) => actuales.map((u) => (u.id === actualizado.id ? actualizado : u)));
      if (authService.getCurrentUser()?.rut === actualizado.rut) {
        authService.actualizarUsuario({
          name: actualizado.nombre,
          fechanacimiento: actualizado.fechaNacimiento,
          tipousuario: actualizado.tipo,
        });
      }
      cerrarDialogo();
      mostrarToast("Usuario actualizado correctamente");
      return;
    }

    const nuevo = await crearUsuarioApi(datos); // si falla, el formulario muestra el error
    setUsuarios((actuales) => [...actuales, nuevo]);
    // Se limpian los filtros y se va a la última página para que se vea el usuario nuevo
    setBusqueda("");
    setTipo("");
    setEstado("");
    setPagina(Math.ceil((usuarios.length + 1) / POR_PAGINA));
    cerrarDialogo();
    mostrarToast("Usuario creado correctamente");
  };

  // El ojo abre la ficha completa del usuario
  const verUsuario = (usuario) => {
    navigate(`/usuarios/${encodeURIComponent(usuario.rut)}`);
  };

  //abre el diálogo para confirmar la eliminación, solo si el usuario no tiene regustros asociados
  const eliminarUsuario = (usuario) => {
    if (usuario.tieneRegistros) {
      setErrorAccion(`No se puede eliminar a "${usuario.nombre}": tiene ventas, productos u otros registros asociados.`);
      return;
    }
    setUsuarioAEliminar(usuario);
  };

  const confirmarEliminar = async () => {
    const usuario = usuarioAEliminar;
    if (!usuario) return;
    setUsuarioAEliminar(null);
    console.log("[Usuarios] Eliminar usuario:", { rut: usuario.rut, nombre: usuario.nombre });
    setErrorAccion("");
    try {
      await eliminarUsuarioApi(usuario.rut);
      setUsuarios((actuales) => actuales.filter((u) => u.id !== usuario.id));
      mostrarToast("Usuario eliminado correctamente");
    } catch (e) {
      setErrorAccion(e.message);
    }
  };

  const texto = normalizar(busqueda.trim()); //filtros nombre, rut, tipo o estado
  const textoRut = limpiarRut(texto);
  
  // usuarios de busqueda nombre o RUT
  const filtrados = usuarios.filter((u) => {
    const coincideBusqueda =
      texto === "" ||
      normalizar(u.nombre).includes(texto) ||
      (textoRut !== "" && limpiarRut(u.rut).includes(textoRut));
    const coincideTipo = tipo === "" || u.tipo === tipo;
    const coincideEstado = estado === "" || u.estado === estado;
    return coincideBusqueda && coincideTipo && coincideEstado;
  });
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));  //paginas
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * POR_PAGINA;
  const visibles = filtrados.slice(inicio, inicio + POR_PAGINA);

  return (
    <AdminTemplate>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 2, flexWrap: "wrap", marginBottom: 3 }}>
        <Box>
          <Box component="h1" sx={{ margin: 0, fontSize: 24 }}>
            Gestión de Usuarios
          </Box>
          <Box sx={{ fontSize: 13, marginTop: 0.5, color: "#666" }}>
            Administra los roles, estados y credenciales de los usuarios.
          </Box>
        </Box>

        <CustomButton variant="primary" onClick={abrirNuevo} sx={{ border: "2px solid #EC3333" }}>
          + Nuevo
        </CustomButton>
      </Box>

      <Box sx={{ backgroundColor: "#fff", borderRadius: 1, padding: 2 }}>
        <AdminUserTools
          busqueda={busqueda}
          onBusqueda={(valor) => cambiarFiltro(setBusqueda)(soloLetrasNumeros(valor))}
          tipo={tipo}
          onTipo={cambiarFiltro(setTipo)}
          estado={estado}
          onEstado={cambiarFiltro(setEstado)}
        />

        {errorAccion && (
          <Alert severity="error" onClose={() => setErrorAccion("")} sx={{ marginBottom: 2 }}>
            {errorAccion}
          </Alert>
        )}

        {errorCarga ? (
          <ErrorState detalle={errorCarga} onReintentar={cargar} />
        ) : cargando ? (
          <Box sx={{ padding: 3, textAlign: "center", color: "#666", fontSize: 13 }}>Cargando usuarios...</Box>
        ) : (
          <AdminUserTable usuarios={visibles} onVer={verUsuario} onEditar={abrirEditar} onEliminar={eliminarUsuario} />
        )}

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2, fontSize: 12 }}>
          <Box>Total: {filtrados.length} usuario{filtrados.length !== 1 ? "s" : ""}</Box>
          <Pagination
            count={totalPaginas}
            page={paginaActual}
            onChange={(_, valor) => setPagina(valor)}
            size="small"
            shape="rounded"
            sx={{ "& .Mui-selected": { backgroundColor: "#EC3333 !important", color: "#fff" } }}
          />
        </Box>
      </Box>

      <UserFormDialog
        open={dialogoAbierto}
        usuario={usuarioAEditar}
        ruts={usuarios.map((u) => u.rut)}
        onClose={cerrarDialogo}
        onGuardar={guardarUsuario}
      />

      <ConfirmDialog
        open={Boolean(usuarioAEliminar)}
        titulo="Eliminar usuario"
        mensaje={`¿Seguro que quieres eliminar a "${usuarioAEliminar?.nombre ?? ""}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setUsuarioAEliminar(null)}
      />
    </AdminTemplate>
  );
};

export default AdminUserAdministrationScreen;