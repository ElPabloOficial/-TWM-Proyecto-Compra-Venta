import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Chip from "@mui/material/Chip";
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";

// invierte el orden en que se muestra la fecha, de anio-mes-dia a dia-mes-anio
const formatearFecha = (fechaISO) => {
  const [anio, mes, dia] = fechaISO.split("-");
  return `${dia}/${mes}/${anio}`;
};

//Pone la primera letra en mayuscula
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const etiquetasTipo = {
  cliente: "Cliente",
  vendedor: "Vendedor",
  ambos: "Cliente y vendedor",
  administrador: "Administrador",
};

//color indicativo de la etiqueta del estado del usuario activo/inactivo
const coloresEstado = {
  activo: { backgroundColor: "#1B8A5A", color: "#FFFFFF" },
  inactivo: { backgroundColor: "#EC3333", color: "#FFFFFF" },
};

const AdminUserTable = ({ usuarios, onVer, onEditar, onEliminar }) => {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Rut</TableCell>
          <TableCell>Nombre</TableCell>
          <TableCell>Correo Electrónico</TableCell>
          <TableCell>Tipo</TableCell>
          <TableCell>Estado</TableCell>
          <TableCell>Registro</TableCell>
          <TableCell align="center">Acciones</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {usuarios.map((u) => (
          <TableRow key={u.id} hover>
            <TableCell>{u.rut}</TableCell>
            <TableCell>{u.nombre}</TableCell>
            <TableCell>{u.correo}</TableCell>
            <TableCell>{etiquetasTipo[u.tipo] ?? capitalizar(u.tipo)}</TableCell>
            <TableCell>
              <Chip label={capitalizar(u.estado)} size="small" sx={coloresEstado[u.estado]} />
            </TableCell>
            <TableCell>{formatearFecha(u.registro)}</TableCell>
            <TableCell align="center">
              <IconButton size="small" onClick={() => onVer(u)} title="Ver">
                <VisibilityIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" onClick={() => onEditar(u)} title="Editar">
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" onClick={() => onEliminar(u)} title={u.tieneRegistros ?
               "Tiene registros asociados" : "Eliminar"} sx={{ color: u.tieneRegistros ? "#EC3333" : "inherit" }}>
               <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};

export default AdminUserTable;