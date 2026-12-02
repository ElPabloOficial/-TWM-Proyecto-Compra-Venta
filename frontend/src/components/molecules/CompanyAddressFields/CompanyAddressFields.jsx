import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ProfileField from "../ProfileField/ProfileField";
import { obtenerComunas } from "../../../services/addressService";
import { soloDigitos } from "../../../services/validaciones";

export const direccionLocalVacia = {
  calle: "",
  numero: "",
  pasaje: "",
  sector: "",
  descripcion: "",
  region: "",
  provincia: "",
  idComuna: "",
};

// Valida una dirección (opcional): si se escribe algún campo, exige calle, número, región, provincia y comuna.
export function validarYConstruirDireccionLocal(form, etiqueta = "del local") {
  const hayAlgo = Boolean(
    form.calle?.trim() ||
      form.numero ||
      form.pasaje?.trim() ||
      form.sector?.trim() ||
      form.descripcion?.trim() ||
      form.region ||
      form.provincia ||
      form.idComuna
  );

  if (!hayAlgo) return { error: "", direccion: undefined };

  if (!form.calle?.trim()) return { error: `Ingresa la calle ${etiqueta}.`, direccion: undefined };
  if (!form.numero || Number(form.numero) <= 0)
    return { error: `Ingresa un número ${etiqueta} mayor a 0.`, direccion: undefined };
  if (!form.region) return { error: `Selecciona la región ${etiqueta}.`, direccion: undefined };
  if (!form.provincia) return { error: `Selecciona la provincia ${etiqueta}.`, direccion: undefined };
  if (!form.idComuna) return { error: `Selecciona la comuna ${etiqueta}.`, direccion: undefined };

  return {
    error: "",
    direccion: {
      calle: form.calle.trim(),
      numero: Number(form.numero),
      pasaje: form.pasaje?.trim() || "",
      sector: form.sector?.trim() || "",
      descripcion: form.descripcion?.trim() || "",
      id_comuna: Number(form.idComuna),
    },
  };
}

const unicos = (valores) =>
  [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

const selectPildoraSx = {
  borderRadius: "999px",
  fontSize: "0.85rem",
  backgroundColor: "#fff",
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#333" },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#333" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#333", borderWidth: "1px" },
  "&.Mui-disabled": { backgroundColor: "#f4f4f4" },
  "& .MuiSelect-select": { py: 1.05, px: 2 },
};

const labelPildoraSx = { fontSize: "0.8rem", fontWeight: 600, color: "#000", mb: 0.5 };

// Campos reutilizables para ingresar la dirección del local de una empresa (Región -> Provincia -> Comuna).
// estilo="perfil" usa píldoras redondeadas iguales a ProfileField; estilo="dialog" usa TextField estándar.
const CompanyAddressFields = ({ form, onChange, estilo = "dialog", titulo = "Dirección del local (opcional)" }) => {
  const [todasLasComunas, setTodasLasComunas] = useState([]);

  useEffect(() => {
    let activo = true;
    obtenerComunas()
      .then((lista) => activo && setTodasLasComunas(lista))
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, []);

  const regiones = useMemo(
    () => unicos(todasLasComunas.map((c) => c.region)),
    [todasLasComunas]
  );

  const provincias = useMemo(
    () => unicos(todasLasComunas.filter((c) => c.region === form.region).map((c) => c.provincia)),
    [todasLasComunas, form.region]
  );

  const comunas = useMemo(
    () =>
      todasLasComunas.filter(
        (c) => c.region === form.region && c.provincia === form.provincia
      ),
    [todasLasComunas, form.region, form.provincia]
  );

  if (estilo === "perfil") {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 2, borderTop: "1px solid #E5E7EB" }}>
        <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: "#555", textTransform: "uppercase", letterSpacing: "0.5px" }}>
          Dirección del local (opcional)
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2, alignItems: "start" }}>
          <ProfileField
            label="Calle"
            placeholder="Ej: Av. Real"
            value={form.calle}
            onChange={(e) => onChange({ ...form, calle: e.target.value })}
            inputProps={{ maxLength: 100 }}
          />
          <ProfileField
            label="Número"
            placeholder="Ej: 1234"
            value={form.numero}
            onChange={(e) => onChange({ ...form, numero: soloDigitos(e.target.value, 6) })}
            inputProps={{ inputMode: "numeric", maxLength: 6 }}
          />
          <ProfileField
            label="Pasaje (opcional)"
            placeholder="Ej: Pasaje Los Aromos"
            value={form.pasaje}
            onChange={(e) => onChange({ ...form, pasaje: e.target.value })}
            inputProps={{ maxLength: 100 }}
          />
          <ProfileField
            label="Sector (opcional)"
            placeholder="Ej: Centro"
            value={form.sector}
            onChange={(e) => onChange({ ...form, sector: e.target.value })}
            inputProps={{ maxLength: 100 }}
          />
          <ProfileField
            label="Descripción o referencia (opcional)"
            placeholder="Ej: Local 12, galería central"
            value={form.descripcion}
            onChange={(e) => onChange({ ...form, descripcion: e.target.value })}
            inputProps={{ maxLength: 100 }}
            sx={{ gridColumn: { md: "1 / -1" } }}
          />

          <Box sx={{ display: "flex", flexDirection: "column" }}>
            <Typography sx={labelPildoraSx}>Región</Typography>
            <Select
              size="small"
              displayEmpty
              value={form.region}
              onChange={(e) => onChange({ ...form, region: e.target.value, provincia: "", idComuna: "" })}
              sx={selectPildoraSx}
            >
              <MenuItem value="">Seleccionar región</MenuItem>
              {regiones.map((r) => (
                <MenuItem key={r} value={r}>{r}</MenuItem>
              ))}
            </Select>
          </Box>

          <Box sx={{ display: "flex", flexDirection: "column" }}>
            <Typography sx={labelPildoraSx}>Provincia</Typography>
            <Select
              size="small"
              displayEmpty
              value={form.provincia}
              disabled={!form.region}
              onChange={(e) => onChange({ ...form, provincia: e.target.value, idComuna: "" })}
              sx={selectPildoraSx}
            >
              <MenuItem value="">{form.region ? "Seleccionar provincia" : "Primero elige la región"}</MenuItem>
              {provincias.map((p) => (
                <MenuItem key={p} value={p}>{p}</MenuItem>
              ))}
            </Select>
          </Box>

          <Box sx={{ display: "flex", flexDirection: "column", gridColumn: { md: "1 / -1" } }}>
            <Typography sx={labelPildoraSx}>Comuna</Typography>
            <Select
              size="small"
              displayEmpty
              value={form.idComuna}
              disabled={!form.provincia}
              onChange={(e) => onChange({ ...form, idComuna: e.target.value })}
              sx={selectPildoraSx}
            >
              <MenuItem value="">{form.provincia ? "Seleccionar comuna" : "Primero elige la provincia"}</MenuItem>
              {comunas.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>{c.nombre}</MenuItem>
              ))}
            </Select>
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, pt: 1, borderTop: "1px solid #E5E7EB" }}>
      <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#444" }}>
        {titulo}
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 1.5 }}>
        <TextField
          label="Calle"
          size="small"
          value={form.calle}
          onChange={(e) => onChange({ ...form, calle: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <TextField
          label="Número"
          size="small"
          value={form.numero}
          onChange={(e) => onChange({ ...form, numero: soloDigitos(e.target.value, 6) })}
          slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 6 } }}
        />
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
        <TextField
          label="Pasaje (opcional)"
          size="small"
          value={form.pasaje}
          onChange={(e) => onChange({ ...form, pasaje: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <TextField
          label="Sector (opcional)"
          size="small"
          value={form.sector}
          onChange={(e) => onChange({ ...form, sector: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
      </Box>
      <TextField
        label="Descripción o referencia (opcional)"
        placeholder="Ej: Local 12, galería central"
        size="small"
        value={form.descripcion}
        onChange={(e) => onChange({ ...form, descripcion: e.target.value })}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />
      <TextField
        select
        label="Región"
        size="small"
        value={form.region}
        onChange={(e) =>
          onChange({ ...form, region: e.target.value, provincia: "", idComuna: "" })
        }
      >
        <MenuItem value="">Seleccionar región</MenuItem>
        {regiones.map((r) => (
          <MenuItem key={r} value={r}>
            {r}
          </MenuItem>
        ))}
      </TextField>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
        <TextField
          select
          label="Provincia"
          size="small"
          value={form.provincia}
          disabled={!form.region}
          onChange={(e) =>
            onChange({ ...form, provincia: e.target.value, idComuna: "" })
          }
        >
          <MenuItem value="">
            {form.region ? "Seleccionar provincia" : "Elige región"}
          </MenuItem>
          {provincias.map((p) => (
            <MenuItem key={p} value={p}>
              {p}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Comuna"
          size="small"
          value={form.idComuna}
          disabled={!form.provincia}
          onChange={(e) => onChange({ ...form, idComuna: e.target.value })}
        >
          <MenuItem value="">
            {form.provincia ? "Seleccionar comuna" : "Elige provincia"}
          </MenuItem>
          {comunas.map((c) => (
            <MenuItem key={c.id} value={String(c.id)}>
              {c.nombre}
            </MenuItem>
          ))}
        </TextField>
      </Box>
    </Box>
  );
};

export default CompanyAddressFields;
