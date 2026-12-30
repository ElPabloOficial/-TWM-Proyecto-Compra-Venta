import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DateTextField from '../../components/molecules/DateTextField/DateTextField';
import ProfileSwitch from '../../components/molecules/ProfileSwitch/ProfileSwitch';
import { hoyISO } from '../../components/atoms/DateField/fechaUtils';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import formatRut, { isValidRut } from '../../services/format';
import {
  soloLetras,
  soloDigitos,
  soloCorreo,
  telefonoADigitos,
  esNombreValido,
  esCorreoValido as isValidEmail,
  esTelefonoValido,
  esUrlValida,
} from '../../services/validaciones';
import { pedir } from '../../services/apiClient';
import { authService, limpiarRut } from '../../services/authService';
import { obtenerComunas } from '../../services/addressService';
import logo from '../../assets/logo.png';
import '../../styles/Register.css';

const initialFormData = {
  // Usuario
  nombre: '',
  rut: '',
  telefono: '',
  fechaNacimiento: '',
  email: '',
  // Empresa (solo vendedor)
  conEmpresa: false,
  nombreEmpresa: '',
  rutEmpresa: '',
  giro: '',
  paginaWeb: '',
  telefonoEmpresa: '',
  mismaDireccionEmpresa: false,
  calleEmpresa: '',
  numeroEmpresa: '',
  pasajeEmpresa: '',
  sectorEmpresa: '',
  descripcionEmpresa: '',
  regionEmpresa: '',
  provinciaEmpresa: '',
  comunaEmpresa: '',
  // Dirección
  calle: '',
  numero: '',
  pasaje: '',
  sector: '',
  descripcion: '',
  region: '', // nombre de la región (solo sirve para filtrar)
  provincia: '', // nombre de la provincia (solo sirve para filtrar)
  comuna: '', // id de la comuna: es lo único que guarda la base de datos
  // Seguridad
  contrasena: '',
  confirmaContrasena: '',
  terminosAceptados: false,
};

// Lista de nombres sin repetir, ordenada, en el formato { id, nombre } que usa el <Select>
const unicos = (nombres) =>
  [...new Set(nombres)]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((nombre) => ({ id: nombre, nombre }));

export default function RegisterScreen() {
  const navigate = useNavigate();
  const [userType, setUserType] = useState(0); // 0 = cliente, 1 = vendedor
  const [formData, setFormData] = useState(initialFormData);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [apiError, setApiError] = useState('');
  const [apiWarning, setApiWarning] = useState('');

  const [todasLasComunas, setTodasLasComunas] = useState([]);
  const [ubicacionError, setUbicacionError] = useState(false);

  const isVendor = userType === 1;

  /* ---------- Región → Provincia → Comuna ----------
     La API solo tiene GET /comunas, que devuelve [{ id, nombre, provincia, region }].
     De esa lista única se arman los tres selectores dependientes. */
  useEffect(() => {
    let activo = true;
    obtenerComunas()
      .then((lista) => activo && setTodasLasComunas(lista))
      .catch(() => activo && setUbicacionError(true));
    return () => {
      activo = false;
    };
  }, []);

  const regiones = useMemo(
    () => unicos(todasLasComunas.map((c) => c.region)),
    [todasLasComunas],
  );

  const provincias = useMemo(
    () =>
      unicos(
        todasLasComunas.filter((c) => c.region === formData.region).map((c) => c.provincia),
      ),
    [todasLasComunas, formData.region],
  );

  const comunas = useMemo(
    () =>
      todasLasComunas.filter(
        (c) => c.region === formData.region && c.provincia === formData.provincia,
      ),
    [todasLasComunas, formData.region, formData.provincia],
  );

  const provinciasEmpresa = useMemo(
    () =>
      unicos(
        todasLasComunas
          .filter((c) => c.region === formData.regionEmpresa)
          .map((c) => c.provincia),
      ),
    [todasLasComunas, formData.regionEmpresa],
  );

  const comunasEmpresa = useMemo(
    () =>
      todasLasComunas.filter(
        (c) =>
          c.region === formData.regionEmpresa &&
          c.provincia === formData.provinciaEmpresa,
      ),
    [todasLasComunas, formData.regionEmpresa, formData.provinciaEmpresa],
  );

  /* ---------- Handlers ---------- */
  const update = (name, value) => {
    setFormData((previous) => ({ ...previous, [name]: value }));
    setSuccess(false);
    setApiError('');
  };

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target;
    update(name, type === 'checkbox' ? checked : value);
  };

  const handleRutChange = (event) => update(event.target.name, formatRut(event.target.value));

  const handleDigitsChange = (maxLength) => (event) =>
    update(event.target.name, soloDigitos(event.target.value, maxLength));

  const handleLettersChange = (event) =>
    update(event.target.name, soloLetras(event.target.value));

  const handleRegionChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      region: event.target.value,
      provincia: '',
      comuna: '',
    }));
    setApiError('');
  };

  const handleProvinciaChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      provincia: event.target.value,
      comuna: '',
    }));
    setApiError('');
  };

  const handleRegionEmpresaChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      regionEmpresa: event.target.value,
      provinciaEmpresa: '',
      comunaEmpresa: '',
    }));
    setApiError('');
  };

  const handleProvinciaEmpresaChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      provinciaEmpresa: event.target.value,
      comunaEmpresa: '',
    }));
    setApiError('');
  };

  const handleTabChange = (_event, newValue) => {
    setUserType(newValue);
    setSubmitted(false);
    setSuccess(false);
    setApiError('');
  };

  /* ---------- Validación (mismos límites que la base de datos) ---------- */
  const errors = useMemo(() => {
    const f = formData;
    const e = {};

    if (!esNombreValido(f.nombre)) e.nombre = 'Ingresa tu nombre completo, solo con letras.';
    if (!isValidRut(f.rut)) e.rut = 'Ingresa un RUT válido, ej: 12.345.678-5.';
    if (!esTelefonoValido(f.telefono)) e.telefono = 'Ingresa 9 dígitos, ej: 912345678.';
    if (!f.fechaNacimiento) e.fechaNacimiento = 'Selecciona tu fecha de nacimiento.';
    else if (f.fechaNacimiento < '1940-01-01' || f.fechaNacimiento > hoyISO())
      e.fechaNacimiento = 'La fecha no es válida.';
    if (!isValidEmail(f.email)) e.email = 'Ingresa un correo válido, ej: nombre@dominio.cl.';

    if (isVendor && f.conEmpresa) {
      if (!f.nombreEmpresa.trim()) e.nombreEmpresa = 'Ingresa el nombre de la empresa.';
      if (!isValidRut(f.rutEmpresa)) e.rutEmpresa = 'Ingresa un RUT válido, ej: 76.123.456-7.';
      if (f.paginaWeb && !esUrlValida(f.paginaWeb))
        e.paginaWeb = 'Incluye http:// o https://, ej: https://mitienda.cl';
      if (f.telefonoEmpresa && !esTelefonoValido(f.telefonoEmpresa))
        e.telefonoEmpresa = 'Ingresa 9 dígitos, ej: 912345678.';

      const hayDirEmpresa =
        !f.mismaDireccionEmpresa &&
        Boolean(
          f.calleEmpresa.trim() ||
            f.numeroEmpresa ||
            f.pasajeEmpresa.trim() ||
            f.sectorEmpresa.trim() ||
            f.descripcionEmpresa.trim() ||
            f.regionEmpresa ||
            f.provinciaEmpresa ||
            f.comunaEmpresa,
        );
      if (hayDirEmpresa) {
        if (!f.calleEmpresa.trim()) e.calleEmpresa = 'Ingresa la calle del local.';
        if (!f.numeroEmpresa || Number(f.numeroEmpresa) <= 0)
          e.numeroEmpresa = 'Ingresa un número mayor a 0.';
        if (!f.regionEmpresa) e.regionEmpresa = 'Selecciona una región.';
        if (!f.provinciaEmpresa) e.provinciaEmpresa = 'Selecciona una provincia.';
        if (!f.comunaEmpresa) e.comunaEmpresa = 'Selecciona una comuna.';
      }
    }

    if (!f.calle.trim()) e.calle = 'Ingresa la calle.';
    if (!f.numero || Number(f.numero) <= 0) e.numero = 'Ingresa un número mayor a 0.';
    if (!f.region) e.region = 'Selecciona una región.';
    if (!f.provincia) e.provincia = 'Selecciona una provincia.';
    if (!f.comuna) e.comuna = 'Selecciona una comuna.';

    if (/\s/.test(f.contrasena)) e.contrasena = 'La contraseña no puede contener espacios.';
    else if (f.contrasena.length < 8 || f.contrasena.length > 72)
      e.contrasena = 'Usa entre 8 y 72 caracteres.';
    if (f.contrasena !== f.confirmaContrasena)
      e.confirmaContrasena = 'Las contraseñas no coinciden.';
    if (!f.terminosAceptados) e.terminosAceptados = 'Debes aceptar los términos para continuar.';

    return e;
  }, [formData, isVendor]);

  const hasError = (name) => submitted && Boolean(errors[name]);
  // ' ' reserva el espacio del mensaje para que todas las filas queden alineadas
  const help = (name) => (submitted && errors[name]) || ' ';

  /* ---------- Envío ----------
     1) POST /usuarios      -> crea el usuario (Usuario)
     2) POST /usuarios/login -> la API necesita un token para el paso siguiente
     3) PUT  /perfil         -> guarda correo, teléfono, dirección y (vendedor) empresa */
  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    setSuccess(false);
    setApiError('');
    setApiWarning('');

    if (Object.keys(errors).length > 0 || submitting) return;

    const f = formData;
    const rut = limpiarRut(f.rut);
    setSubmitting(true);

    // La contraseña nunca se imprime: solo se confirma que se capturó
    console.log('[Registro] Registrar usuario:', {
      rut,
      nombre: f.nombre.trim(),
      fechanacimiento: f.fechaNacimiento,
      tipousuario: isVendor ? 'vendedor' : 'cliente',
      contrasena: '[oculta]',
    });

    // ---- Paso 1: crear el usuario ----
    try {
      await pedir('/usuarios', {
        method: 'POST',
        body: {
          rut,
          nombre: f.nombre.trim(),
          clave: f.contrasena,
          fechanacimiento: f.fechaNacimiento, // "YYYY-MM-DD"
          tipousuario: isVendor ? 'vendedor' : 'cliente',
        },
      });
    } catch (error) {
      setApiError(error.message);
      setSubmitting(false);
      return;
    }

    // ---- Pasos 2 y 3: iniciar sesión y completar el perfil ----
    try {
      await authService.login(rut, f.contrasena);

      await pedir('/perfil', {
        method: 'PUT',
        body: {
          correo: f.email.trim().toLowerCase(),
          telefonos: [f.telefono],
          direccion: {
            calle: f.calle.trim(),
            numero: Number(f.numero),
            pasaje: f.pasaje.trim(),
            descripcion: f.descripcion.trim(),
            sector: f.sector.trim(),
            id_comuna: Number(f.comuna),
          },
          empresa: isVendor && f.conEmpresa
            ? {
                rut: limpiarRut(f.rutEmpresa),
                nombre: f.nombreEmpresa.trim(),
                giro: f.giro.trim(),
                paginaweb: f.paginaWeb.trim(),
                telefonos: f.telefonoEmpresa.trim() ? [f.telefonoEmpresa.trim()] : [],
                direccion: f.mismaDireccionEmpresa
                  ? {
                      calle: f.calle.trim(),
                      numero: Number(f.numero),
                      pasaje: f.pasaje.trim(),
                      descripcion: f.descripcion.trim(),
                      sector: f.sector.trim(),
                      id_comuna: Number(f.comuna),
                    }
                  : f.calleEmpresa.trim() && f.comunaEmpresa
                    ? {
                        calle: f.calleEmpresa.trim(),
                        numero: Number(f.numeroEmpresa),
                        pasaje: f.pasajeEmpresa.trim(),
                        descripcion: f.descripcionEmpresa.trim(),
                        sector: f.sectorEmpresa.trim(),
                        id_comuna: Number(f.comunaEmpresa),
                      }
                    : undefined,
              }
            : undefined,
        },
      });
    } catch (error) {
      // El usuario ya existe: si repitiera el formulario, la API respondería "RUT ya registrado".
      // Por eso se le lleva a su perfil para terminar de completar los datos.
      setApiWarning(
        `Tu cuenta se creó, pero no se pudieron guardar todos tus datos: ${error.message} ` +
          'Te llevamos a tu perfil para que los completes.',
      );
      setSubmitting(false);
      setTimeout(() => navigate('/perfil'), 3500);
      return;
    }

    // Todo salió bien: se cierra la sesión local y se envía a iniciar sesión
    await authService.logout();
    setSuccess(true);
    setSubmitting(false);
    setTimeout(() => navigate('/login'), 1500);
  };

  /* ---------- Piezas reutilizables ---------- */
  // MUI 9 ya no acepta inputProps / InputProps en TextField: se pasan por slotProps
  const field = (name, label, { inputProps, InputProps, slotProps, ...props } = {}) => (
    <TextField
      fullWidth
      name={name}
      label={label}
      value={formData[name]}
      onChange={handleChange}
      error={hasError(name)}
      helperText={help(name)}
      slotProps={{
        ...slotProps,
        htmlInput: { ...slotProps?.htmlInput, ...inputProps },
        input: { ...slotProps?.input, ...InputProps },
      }}
      {...props}
    />
  );

  const selectField = (name, label, options, onChange, disabled = false) => (
    <FormControl fullWidth required disabled={disabled} error={hasError(name)}>
      <InputLabel id={`${name}-label`}>{label}</InputLabel>
      <Select
        labelId={`${name}-label`}
        name={name}
        value={formData[name]}
        label={label}
        onChange={onChange}
        MenuProps={{ slotProps: { paper: { style: { maxHeight: 280 } } } }}
      >
        {options.map((option) => (
          <MenuItem key={option.id} value={option.id}>
            {option.nombre}
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>{help(name)}</FormHelperText>
    </FormControl>
  );

  const passwordField = (name, label, visible, onToggle) =>
    field(name, label, {
      required: true,
      type: visible ? 'text' : 'password',
      autoComplete: 'new-password',
      InputProps: {
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={onToggle}
              edge="end"
            >
              {visible ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </InputAdornment>
        ),
      },
    });

  /* ---------- Render ---------- */
  return (
    <main className="register-page">
      <section className="register-card" aria-labelledby="register-title">
        <div className="register-brand">
          <Link to="/inicio" aria-label="Ir al inicio">
            <img src={logo} alt="Ahorraton" className="register-logo" />
          </Link>
          <Typography component="h1" id="register-title" className="register-title">
            Crear cuenta
          </Typography>
          <Typography className="register-subtitle">
            ¿Qué tipo de cuenta deseas crear?
          </Typography>
        </div>

        <Tabs
          value={userType}
          onChange={handleTabChange}
          variant="fullWidth"
          aria-label="Tipo de cuenta"
          className="register-tabs"
        >
          <Tab label="Cliente" id="register-tab-0" />
          <Tab label="Vendedor" id="register-tab-1" />
        </Tabs>

        <Box
          component="form"
          className="register-form"
          role="tabpanel"
          aria-labelledby={`register-tab-${userType}`}
          onSubmit={handleSubmit}
          noValidate
        >
          {/* ---- Datos personales ---- */}
          <Typography component="h2" className="register-section-title">
            {isVendor ? 'Datos del responsable' : 'Datos personales'}
          </Typography>
          <div className="register-fields">
            {field('nombre', 'Nombre completo', {
              required: true,
              onChange: handleLettersChange,
              autoComplete: 'name',
              inputProps: { maxLength: 100 },
            })}
            {field('rut', 'RUT', {
              required: true,
              placeholder: '12.345.678-5',
              onChange: handleRutChange,
              inputProps: { maxLength: 12 },
            })}
            {field('telefono', 'Teléfono', {
              required: true,
              type: 'tel',
              placeholder: '9 1234 5678',
              onChange: (event) => update(event.target.name, telefonoADigitos(event.target.value)),
              autoComplete: 'tel-national',
              inputProps: { inputMode: 'numeric', maxLength: 15 },
              InputProps: {
                startAdornment: <InputAdornment position="start">+56</InputAdornment>,
              },
            })}
            <div>
              <DateTextField
                fullWidth
                required
                name="fechaNacimiento"
                label="Fecha de nacimiento"
                value={formData.fechaNacimiento}
                onChange={(iso) => update('fechaNacimiento', iso)}
                min="1940-01-01"
                max={hoyISO()}
              />
              <FormHelperText error>{help('fechaNacimiento')}</FormHelperText>
            </div>
            {field('email', 'Correo electrónico', {
              required: true,
              type: 'email',
              autoComplete: 'email',
              className: 'register-full-width',
              onChange: (event) => update(event.target.name, soloCorreo(event.target.value)),
              inputProps: { maxLength: 100 },
            })}
          </div>

          {/* ---- Datos de la empresa (solo vendedor) ---- */}
          {isVendor && (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2, mb: 1.5 }}>
                <ProfileSwitch
                  checked={formData.conEmpresa}
                  onChange={(e) => update('conEmpresa', e.target.checked)}
                  label={formData.conEmpresa ? 'Sí' : 'No'}
                />
                <Typography
                  sx={{
                    color: formData.conEmpresa ? '#EC3333' : '#757575',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    letterSpacing: '0.5px',
                  }}
                >
                  {formData.conEmpresa
                    ? 'Datos de empresa'
                    : '¿Tienes empresa?'}
                </Typography>
              </Box>
              {formData.conEmpresa && (
                <div className="register-fields">
                  {field('rutEmpresa', 'RUT de empresa', {
                    required: true,
                    placeholder: '76.123.456-7',
                    onChange: handleRutChange,
                    inputProps: { maxLength: 12 },
                  })}
                  {field('nombreEmpresa', 'Nombre', {
                    required: true,
                    placeholder: 'Nombre de la empresa',
                    autoComplete: 'organization',
                    inputProps: { maxLength: 100 },
                  })}
                  {field('giro', 'Giro comercial (opcional)', {
                    placeholder: 'Ej: Venta al por menor de alimentos',
                    inputProps: { maxLength: 100 },
                  })}
                  {field('paginaWeb', 'Página web (opcional)', {
                    type: 'url',
                    placeholder: 'https://mitienda.cl',
                    autoComplete: 'url',
                    inputProps: { maxLength: 100 },
                  })}
                  {field('telefonoEmpresa', 'Teléfono de empresa (opcional)', {
                    type: 'tel',
                    placeholder: '9 1234 5678',
                    onChange: (event) => update(event.target.name, telefonoADigitos(event.target.value)),
                    inputProps: { inputMode: 'numeric', maxLength: 15 },
                    InputProps: {
                      startAdornment: <InputAdornment position="start">+56</InputAdornment>,
                    },
                  })}
                  <div className="register-full-width">
                    <Typography sx={{ fontWeight: 600, fontSize: '0.85rem', color: '#444', mt: 1 }}>
                      Dirección del local (opcional)
                    </Typography>
                    <FormControlLabel
                      control={
                        <Checkbox
                          name="mismaDireccionEmpresa"
                          checked={formData.mismaDireccionEmpresa}
                          onChange={handleChange}
                          color="error"
                          size="small"
                        />
                      }
                      label="Usar mi misma dirección personal como local de la empresa"
                    />
                  </div>
                  {!formData.mismaDireccionEmpresa && (
                    <>
                      {field('calleEmpresa', 'Calle del local', {
                        inputProps: { maxLength: 100 },
                      })}
                      {field('numeroEmpresa', 'Número', {
                        onChange: handleDigitsChange(6),
                        inputProps: { inputMode: 'numeric' },
                      })}
                      {field('pasajeEmpresa', 'Pasaje (opcional)', { inputProps: { maxLength: 100 } })}
                      {field('sectorEmpresa', 'Sector (opcional)', { inputProps: { maxLength: 100 } })}
                      {field('descripcionEmpresa', 'Descripción o referencia (opcional)', {
                        placeholder: 'Ej: Local 12, galería central',
                        className: 'register-full-width',
                        inputProps: { maxLength: 100 },
                      })}
                      {selectField('regionEmpresa', 'Región', regiones, handleRegionEmpresaChange)}
                      {selectField(
                        'provinciaEmpresa',
                        'Provincia',
                        provinciasEmpresa,
                        handleProvinciaEmpresaChange,
                        !formData.regionEmpresa,
                      )}
                      <div className="register-full-width">
                        {selectField(
                          'comunaEmpresa',
                          'Comuna',
                          comunasEmpresa,
                          handleChange,
                          !formData.provinciaEmpresa,
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* ---- Dirección ---- */}
          <Typography component="h2" className="register-section-title">
            Dirección
          </Typography>
          <div className="register-fields">
            {field('calle', 'Calle', {
              required: true,
              autoComplete: 'address-line1',
              inputProps: { maxLength: 100 },
            })}
            {field('numero', 'Número', {
              required: true,
              onChange: handleDigitsChange(6),
              inputProps: { inputMode: 'numeric' },
            })}
            {field('pasaje', 'Pasaje (opcional)', { inputProps: { maxLength: 100 } })}
            {field('sector', 'Sector (opcional)', { inputProps: { maxLength: 100 } })}
            {field('descripcion', 'Descripción o referencia (opcional)', {
              placeholder: 'Ej: Depto 402, casa esquina portón negro',
              className: 'register-full-width',
              inputProps: { maxLength: 100 },
            })}
            {selectField('region', 'Región', regiones, handleRegionChange)}
            {selectField(
              'provincia',
              'Provincia',
              provincias,
              handleProvinciaChange,
              !formData.region,
            )}
            <div className="register-full-width">
              {selectField('comuna', 'Comuna', comunas, handleChange, !formData.provincia)}
            </div>
          </div>
          {ubicacionError && (
            <Alert severity="warning" className="register-alert">
              No pudimos cargar las comunas. Revisa que la API esté encendida y recarga la
              página.
            </Alert>
          )}

          {/* ---- Seguridad ---- */}
          <Typography component="h2" className="register-section-title">
            Seguridad de la cuenta
          </Typography>
          <div className="register-fields">
            {passwordField('contrasena', 'Contraseña', showPassword, () =>
              setShowPassword((visible) => !visible),
            )}
            {passwordField(
              'confirmaContrasena',
              'Confirmar contraseña',
              showConfirmPassword,
              () => setShowConfirmPassword((visible) => !visible),
            )}
          </div>

          <FormControlLabel
            className="register-terms"
            control={
              <Checkbox
                name="terminosAceptados"
                checked={formData.terminosAceptados}
                onChange={handleChange}
                color="error"
              />
            }
            label="Acepto los términos y condiciones"
          />
          {hasError('terminosAceptados') && (
            <Typography className="register-error" role="alert">
              {errors.terminosAceptados}
            </Typography>
          )}

          {apiError && (
            <Alert severity="error" className="register-alert">
              {apiError}
            </Alert>
          )}
          {apiWarning && (
            <Alert severity="warning" className="register-alert">
              {apiWarning}
            </Alert>
          )}
          {success && (
            <Alert severity="success" className="register-alert">
              Cuenta creada exitosamente. Te llevamos al inicio de sesión…
            </Alert>
          )}

          <Button
            type="submit"
            variant="contained"
            className="register-submit"
            disableElevation
            disabled={submitting || success}
          >
            {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
          </Button>

          <Typography className="register-login-link">
            ¿Ya tienes una cuenta? <Link to="/login">Inicia sesión</Link>
          </Typography>
        </Box>
      </section>
    </main>
  );
}