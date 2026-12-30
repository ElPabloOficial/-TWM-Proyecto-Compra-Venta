import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SelectPicker from '../components/SelectPicker';
import { useStore } from '../context/StoreContext';
import { cerrarSesion, iniciarSesion } from '../services/authService';
import { formatearRut, isValidRut, limpiarRut } from '../services/format';
import {
  agregarEmpresaRegistro,
  guardarPerfilRegistro,
  obtenerComunas,
  registrarUsuario,
} from '../services/registerService';
import {
  ddmmaaaaAISO,
  esCorreoValido,
  esNombreValido,
  esTelefonoValido,
  esUrlValida,
  formatearFechaInput,
  hoyISO,
  soloCorreo,
  soloDigitos,
  soloLetras,
  telefonoADigitos,
} from '../services/validaciones';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

const crearEmpresaVacia = () => ({
  rut: '',
  nombre: '',
  giro: '',
  paginaWeb: '',
  telefono: '',
  mismaDireccion: false,
  calle: '',
  numero: '',
  pasaje: '',
  sector: '',
  descripcion: '',
  region: '',
  provincia: '',
  comuna: '',
});

const INITIAL_FORM = {
  // Datos personales
  nombre: '',
  rut: '',
  telefono: '',
  fechaNacimiento: '', // dd/mm/aaaa en pantalla
  email: '',
  // Dirección personal
  calle: '',
  numero: '',
  pasaje: '',
  sector: '',
  descripcion: '',
  region: '',
  provincia: '',
  comuna: '',
  // Seguridad
  contrasena: '',
  confirmaContrasena: '',
  terminosAceptados: false,
};

const unicos = (nombres) =>
  [...new Set(nombres.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((nombre) => ({ id: nombre, nombre }));

export default function RegisterScreen({ onBackToLogin, onCompleteNeedsProfile }) {
  const insets = useSafeAreaInsets();
  const { login, showToast } = useStore();

  const [tipoCuenta, setTipoCuenta] = useState('cliente'); // 'cliente' | 'vendedor'
  const [form, setForm] = useState(INITIAL_FORM);
  const [conEmpresa, setConEmpresa] = useState(false);
  const [empresas, setEmpresas] = useState([crearEmpresaVacia()]);
  const [mostrarClave, setMostrarClave] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [apiError, setApiError] = useState('');
  const [apiWarning, setApiWarning] = useState('');
  const [exito, setExito] = useState(false);

  const [todasLasComunas, setTodasLasComunas] = useState([]);
  const [errorComunas, setErrorComunas] = useState(false);

  const esVendedor = tipoCuenta === 'vendedor';

  // BACKEND: GET /api/comunas para armar los selectores Región → Provincia → Comuna
  useEffect(() => {
    let activo = true;
    obtenerComunas()
      .then((lista) => {
        if (activo) {
          setTodasLasComunas(lista);
          setErrorComunas(false);
        }
      })
      .catch(() => {
        if (activo) setErrorComunas(true);
      });
    return () => {
      activo = false;
    };
  }, []);

  const regiones = useMemo(
    () => unicos(todasLasComunas.map((c) => c.region)),
    [todasLasComunas]
  );

  const provincias = useMemo(
    () =>
      unicos(
        todasLasComunas
          .filter((c) => c.region === form.region)
          .map((c) => c.provincia)
      ),
    [todasLasComunas, form.region]
  );

  const comunas = useMemo(
    () =>
      todasLasComunas
        .filter(
          (c) => c.region === form.region && c.provincia === form.provincia
        )
        .map((c) => ({ id: c.id, nombre: c.nombre })),
    [todasLasComunas, form.region, form.provincia]
  );

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (apiError) setApiError('');
    if (exito) setExito(false);
  };

  const updateEmpresa = (index, changes) => {
    setEmpresas((prev) =>
      prev.map((emp, i) => (i === index ? { ...emp, ...changes } : emp))
    );
    if (apiError) setApiError('');
  };

  const agregarEmpresa = () => {
    setEmpresas((prev) => [...prev, crearEmpresaVacia()]);
  };

  const quitarEmpresa = (index) => {
    setEmpresas((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTabChange = (nuevoTipo) => {
    setTipoCuenta(nuevoTipo);
    setIntentado(false);
    setApiError('');
    setApiWarning('');
    setExito(false);
  };

  // Validaciones (mismas reglas que RegisterScreen.jsx web y BD)
  const errors = useMemo(() => {
    const e = {};

    if (!esNombreValido(form.nombre)) {
      e.nombre = 'Ingresa tu nombre completo (solo letras).';
    }
    if (!isValidRut(form.rut)) {
      e.rut = 'RUT inválido (ej: 12.345.678-5).';
    }
    if (!esTelefonoValido(form.telefono)) {
      e.telefono = 'Ingresa 9 dígitos (ej: 912345678).';
    }

    const fechaISO = ddmmaaaaAISO(form.fechaNacimiento);
    if (!form.fechaNacimiento) {
      e.fechaNacimiento = 'Ingresa tu fecha de nacimiento.';
    } else if (!fechaISO || fechaISO < '1940-01-01' || fechaISO > hoyISO()) {
      e.fechaNacimiento = 'Fecha inválida (dd/mm/aaaa).';
    }

    if (!esCorreoValido(form.email)) {
      e.email = 'Ingresa un correo válido (ej: nombre@correo.cl).';
    }

    if (!form.calle.trim()) e.calle = 'Ingresa la calle.';
    if (!form.numero || Number(form.numero) <= 0) e.numero = 'Número mayor a 0.';
    if (!form.region) e.region = 'Selecciona una región.';
    if (!form.provincia) e.provincia = 'Selecciona una provincia.';
    if (!form.comuna) e.comuna = 'Selecciona una comuna.';

    if (esVendedor && conEmpresa) {
      empresas.forEach((emp, idx) => {
        if (!isValidRut(emp.rut)) {
          e[`emp_rut_${idx}`] = 'RUT de empresa inválido.';
        }
        if (!emp.nombre.trim()) {
          e[`emp_nombre_${idx}`] = 'Ingresa el nombre de la empresa.';
        }
        if (emp.paginaWeb && !esUrlValida(emp.paginaWeb)) {
          e[`emp_web_${idx}`] = 'Incluye http:// o https://';
        }
        if (emp.telefono && !esTelefonoValido(emp.telefono)) {
          e[`emp_tel_${idx}`] = 'Ingresa 9 dígitos.';
        }

        const hayDirLocal =
          !emp.mismaDireccion &&
          Boolean(
            emp.calle.trim() ||
              emp.numero ||
              emp.pasaje.trim() ||
              emp.sector.trim() ||
              emp.descripcion.trim() ||
              emp.region ||
              emp.provincia ||
              emp.comuna
          );
        if (hayDirLocal) {
          if (!emp.calle.trim()) e[`emp_calle_${idx}`] = 'Ingresa la calle.';
          if (!emp.numero || Number(emp.numero) <= 0) {
            e[`emp_num_${idx}`] = 'Número mayor a 0.';
          }
          if (!emp.region) e[`emp_reg_${idx}`] = 'Selecciona región.';
          if (!emp.provincia) e[`emp_prov_${idx}`] = 'Selecciona provincia.';
          if (!emp.comuna) e[`emp_com_${idx}`] = 'Selecciona comuna.';
        }
      });
    }

    if (/\s/.test(form.contrasena)) {
      e.contrasena = 'La contraseña no puede contener espacios.';
    } else if (form.contrasena.length < 8 || form.contrasena.length > 72) {
      e.contrasena = 'Usa entre 8 y 72 caracteres.';
    }
    if (form.contrasena !== form.confirmaContrasena) {
      e.confirmaContrasena = 'Las contraseñas no coinciden.';
    }
    if (!form.terminosAceptados) {
      e.terminosAceptados = 'Debes aceptar los términos para continuar.';
    }

    return e;
  }, [form, esVendedor, conEmpresa, empresas]);

  const errMsg = (key) => (intentado && errors[key] ? errors[key] : '');

  const buildEmpresaPayload = (emp) => ({
    rut: limpiarRut(emp.rut),
    nombre: emp.nombre.trim(),
    giro: emp.giro.trim(),
    paginaweb: emp.paginaWeb.trim(),
    telefonos: emp.telefono.trim() ? [emp.telefono.trim()] : [],
    direccion: emp.mismaDireccion
      ? {
          calle: form.calle.trim(),
          numero: Number(form.numero),
          pasaje: form.pasaje.trim(),
          descripcion: form.descripcion.trim(),
          sector: form.sector.trim(),
          id_comuna: Number(form.comuna),
        }
      : emp.calle.trim() && emp.comuna
        ? {
            calle: emp.calle.trim(),
            numero: Number(emp.numero),
            pasaje: emp.pasaje.trim(),
            descripcion: emp.descripcion.trim(),
            sector: emp.sector.trim(),
            id_comuna: Number(emp.comuna),
          }
        : undefined,
  });

  // BACKEND: mismo flujo de 3 pasos que RegisterScreen.jsx en la web:
  //   1) POST /api/usuarios         -> crea el usuario
  //   2) POST /api/usuarios/login   -> obtiene JWT
  //   3) PUT  /api/perfil           -> guarda correo, teléfono, dirección y 1.ª empresa
  //   4) POST /api/perfil/empresas  -> agrega empresas adicionales (si hay)
  const handleSubmit = async () => {
    setIntentado(true);
    setApiError('');
    setApiWarning('');
    setExito(false);

    if (Object.keys(errors).length > 0 || enviando) {
      showToast('Revisa los campos marcados en rojo.', 'error');
      return;
    }

    const rutLimpio = limpiarRut(form.rut);
    const fechaISO = ddmmaaaaAISO(form.fechaNacimiento);
    setEnviando(true);

    // Paso 1: crear usuario
    try {
      await registrarUsuario({
        rut: rutLimpio,
        nombre: form.nombre.trim(),
        clave: form.contrasena,
        fechanacimiento: fechaISO,
        tipousuario: esVendedor ? 'vendedor' : 'cliente',
      });
    } catch (e) {
      setApiError(e?.message ?? 'No se pudo crear la cuenta.');
      setEnviando(false);
      return;
    }

    // Pasos 2, 3 y 4: autenticar temporalmente y completar perfil/empresas
    let tempToken = null;
    try {
      const sesionTemp = await iniciarSesion(rutLimpio, form.contrasena, false);
      tempToken = sesionTemp.token;

      const listaEmpresas =
        esVendedor && conEmpresa ? empresas.map(buildEmpresaPayload) : [];

      await guardarPerfilRegistro(tempToken, {
        correo: form.email.trim().toLowerCase(),
        telefonos: [form.telefono],
        direccion: {
          calle: form.calle.trim(),
          numero: Number(form.numero),
          pasaje: form.pasaje.trim(),
          descripcion: form.descripcion.trim(),
          sector: form.sector.trim(),
          id_comuna: Number(form.comuna),
        },
        empresa: listaEmpresas[0] ?? undefined,
      });

      for (const extra of listaEmpresas.slice(1)) {
        await agregarEmpresaRegistro(tempToken, extra);
      }
    } catch (e) {
      // Si el perfil falló después de crear el usuario, dejamos sesión iniciada
      // para que pueda completar sus datos sin repetir el registro.
      if (tempToken) {
        await login(rutLimpio, form.contrasena, true).catch(() => null);
      }
      setApiWarning(
        `Tu cuenta se creó, pero no se pudieron guardar todos tus datos: ${e?.message ?? 'Error'}. Completa tu perfil.`
      );
      setEnviando(false);
      setTimeout(() => onCompleteNeedsProfile?.(), 2600);
      return;
    }

    // Todo salió bien: cerrar la sesión temporal para que ingrese desde Inicio de sesión
    await cerrarSesion(tempToken);
    setExito(true);
    setEnviando(false);
    showToast('Cuenta creada exitosamente');
    setTimeout(() => onBackToLogin?.(), 1400);
  };

  const renderEmpresaCard = (emp, idx) => {
    const provEmp = unicos(
      todasLasComunas
        .filter((c) => c.region === emp.region)
        .map((c) => c.provincia)
    );
    const comEmp = todasLasComunas
      .filter((c) => c.region === emp.region && c.provincia === emp.provincia)
      .map((c) => ({ id: c.id, nombre: c.nombre }));

    return (
      <View
        key={`empresa-${idx}`}
        style={[styles.empresaBlock, idx > 0 && styles.empresaBlockDivider]}
      >
        {idx > 0 && (
          <View style={styles.empresaHeaderRow}>
            <Text style={styles.empresaSubTitle}>Empresa {idx + 1}</Text>
            <TouchableOpacity
              onPress={() => quitarEmpresa(idx)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <Text style={styles.removeEmpresaText}>Quitar</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.row2}>
          <View style={styles.col}>
            <Text style={styles.label}>RUT de empresa</Text>
            <TextInput
              style={[styles.input, errMsg(`emp_rut_${idx}`) && styles.inputError]}
              value={emp.rut}
              onChangeText={(text) =>
                updateEmpresa(idx, { rut: formatearRut(text) })
              }
              placeholder="76.123.456-7"
              placeholderTextColor={COLORS.textTertiary}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
            />
            {errMsg(`emp_rut_${idx}`) ? (
              <Text style={styles.fieldError}>{errMsg(`emp_rut_${idx}`)}</Text>
            ) : null}
          </View>

          <View style={styles.col}>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              style={[
                styles.input,
                errMsg(`emp_nombre_${idx}`) && styles.inputError,
              ]}
              value={emp.nombre}
              onChangeText={(text) => updateEmpresa(idx, { nombre: text })}
              placeholder="Nombre empresa"
              placeholderTextColor={COLORS.textTertiary}
              maxLength={100}
            />
            {errMsg(`emp_nombre_${idx}`) ? (
              <Text style={styles.fieldError}>{errMsg(`emp_nombre_${idx}`)}</Text>
            ) : null}
          </View>
        </View>

        <View style={[styles.row2, styles.rowSpacing]}>
          <View style={styles.col}>
            <Text style={styles.label}>Giro comercial</Text>
            <TextInput
              style={styles.input}
              value={emp.giro}
              onChangeText={(text) => updateEmpresa(idx, { giro: text })}
              placeholder="Ej: Retail"
              placeholderTextColor={COLORS.textTertiary}
              maxLength={100}
            />
          </View>

          <View style={styles.col}>
            <Text style={styles.label}>Página web</Text>
            <TextInput
              style={[styles.input, errMsg(`emp_web_${idx}`) && styles.inputError]}
              value={emp.paginaWeb}
              onChangeText={(text) => updateEmpresa(idx, { paginaWeb: text })}
              placeholder="https://mitienda.cl"
              placeholderTextColor={COLORS.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              maxLength={100}
            />
            {errMsg(`emp_web_${idx}`) ? (
              <Text style={styles.fieldError}>{errMsg(`emp_web_${idx}`)}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.rowSpacing}>
          <Text style={styles.label}>Teléfono de empresa (opcional)</Text>
          <View style={[styles.inputWithIcon, errMsg(`emp_tel_${idx}`) && styles.inputError]}>
            <Text style={styles.phonePrefix}>+56</Text>
            <TextInput
              style={styles.innerInput}
              value={emp.telefono}
              onChangeText={(text) =>
                updateEmpresa(idx, { telefono: telefonoADigitos(text) })
              }
              placeholder="9 1234 5678"
              placeholderTextColor={COLORS.textTertiary}
              keyboardType="phone-pad"
              maxLength={15}
            />
          </View>
          {errMsg(`emp_tel_${idx}`) ? (
            <Text style={styles.fieldError}>{errMsg(`emp_tel_${idx}`)}</Text>
          ) : null}
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.checkboxRow}
          onPress={() =>
            updateEmpresa(idx, { mismaDireccion: !emp.mismaDireccion })
          }
          accessibilityRole="checkbox"
          accessibilityState={{ checked: emp.mismaDireccion }}
        >
          <View
            style={[
              styles.checkbox,
              emp.mismaDireccion && styles.checkboxChecked,
            ]}
          >
            {emp.mismaDireccion && (
              <Ionicons name="checkmark" size={13} color={COLORS.white} />
            )}
          </View>
          <Text style={styles.checkboxLabel}>
            Usar mi misma dirección personal como local
          </Text>
        </TouchableOpacity>

        {!emp.mismaDireccion && (
          <View style={styles.localDirWrap}>
            <Text style={styles.subLabel}>Dirección local (opcional)</Text>

            <View style={styles.row2}>
              <View style={styles.col}>
                <TextInput
                  style={[
                    styles.input,
                    errMsg(`emp_calle_${idx}`) && styles.inputError,
                  ]}
                  value={emp.calle}
                  onChangeText={(text) => updateEmpresa(idx, { calle: text })}
                  placeholder="Calle"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
                {errMsg(`emp_calle_${idx}`) ? (
                  <Text style={styles.fieldError}>
                    {errMsg(`emp_calle_${idx}`)}
                  </Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <TextInput
                  style={[
                    styles.input,
                    errMsg(`emp_num_${idx}`) && styles.inputError,
                  ]}
                  value={emp.numero}
                  onChangeText={(text) =>
                    updateEmpresa(idx, { numero: soloDigitos(text, 6) })
                  }
                  placeholder="Número"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                  maxLength={6}
                />
                {errMsg(`emp_num_${idx}`) ? (
                  <Text style={styles.fieldError}>
                    {errMsg(`emp_num_${idx}`)}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.row2, styles.rowSpacingSmall]}>
              <View style={styles.col}>
                <TextInput
                  style={styles.input}
                  value={emp.pasaje}
                  onChangeText={(text) => updateEmpresa(idx, { pasaje: text })}
                  placeholder="Pasaje"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
              </View>
              <View style={styles.col}>
                <TextInput
                  style={styles.input}
                  value={emp.sector}
                  onChangeText={(text) => updateEmpresa(idx, { sector: text })}
                  placeholder="Sector"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
              </View>
            </View>

            <TextInput
              style={[styles.input, styles.rowSpacingSmall]}
              value={emp.descripcion}
              onChangeText={(text) => updateEmpresa(idx, { descripcion: text })}
              placeholder="Ej: Local 12, galería central"
              placeholderTextColor={COLORS.textTertiary}
              maxLength={100}
            />

            <View style={[styles.row3, styles.rowSpacingSmall]}>
              <View style={styles.col}>
                <SelectPicker
                  placeholder="Región"
                  title="Región del local"
                  value={emp.region}
                  options={regiones}
                  hasError={Boolean(errMsg(`emp_reg_${idx}`))}
                  compact
                  onSelect={(val) =>
                    updateEmpresa(idx, {
                      region: val,
                      provincia: '',
                      comuna: '',
                    })
                  }
                />
              </View>
              <View style={styles.col}>
                <SelectPicker
                  placeholder="Provincia"
                  title="Provincia del local"
                  value={emp.provincia}
                  options={provEmp}
                  disabled={!emp.region}
                  hasError={Boolean(errMsg(`emp_prov_${idx}`))}
                  compact
                  onSelect={(val) =>
                    updateEmpresa(idx, { provincia: val, comuna: '' })
                  }
                />
              </View>
              <View style={styles.col}>
                <SelectPicker
                  placeholder="Comuna"
                  title="Comuna del local"
                  value={emp.comuna}
                  options={comEmp}
                  disabled={!emp.provincia}
                  hasError={Boolean(errMsg(`emp_com_${idx}`))}
                  compact
                  onSelect={(val) => updateEmpresa(idx, { comuna: val })}
                />
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Cabecera roja con logo Ahorraton */}
      <View
        style={[
          styles.brandHeader,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
      >
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        <Text style={styles.brandName}>Ahorraton</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Botón volver + Crear Cuenta */}
          <View style={styles.titleRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.backSquare}
              onPress={onBackToLogin}
              accessibilityRole="button"
              accessibilityLabel="Volver a inicio de sesión"
            >
              <Ionicons name="arrow-back" size={20} color={COLORS.primaryDark} />
            </TouchableOpacity>
            <Text style={styles.pageTitle}>Crear cuenta</Text>
          </View>

          <Text style={styles.question}>¿Qué tipo de cuenta deseas crear?</Text>

          {/* Toggle Cliente / Vendedor */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.tabButton,
                !esVendedor && styles.tabButtonActive,
              ]}
              onPress={() => handleTabChange('cliente')}
              accessibilityRole="tab"
              accessibilityState={{ selected: !esVendedor }}
            >
              <Text
                style={[
                  styles.tabText,
                  !esVendedor && styles.tabTextActive,
                ]}
              >
                Cliente
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.tabButton,
                esVendedor && styles.tabButtonActive,
              ]}
              onPress={() => handleTabChange('vendedor')}
              accessibilityRole="tab"
              accessibilityState={{ selected: esVendedor }}
            >
              <Text
                style={[
                  styles.tabText,
                  esVendedor && styles.tabTextActive,
                ]}
              >
                Vendedor
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tarjeta 1: Datos personales */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Datos personales</Text>

            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.label}>Nombre</Text>
                <TextInput
                  style={[styles.input, errMsg('nombre') && styles.inputError]}
                  value={form.nombre}
                  onChangeText={(text) => updateField('nombre', soloLetras(text))}
                  placeholder="Ingresa tu nombre"
                  placeholderTextColor={COLORS.textTertiary}
                  autoCapitalize="words"
                  maxLength={100}
                />
                {errMsg('nombre') ? (
                  <Text style={styles.fieldError}>{errMsg('nombre')}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>RUT</Text>
                <TextInput
                  style={[styles.input, errMsg('rut') && styles.inputError]}
                  value={form.rut}
                  onChangeText={(text) => updateField('rut', formatearRut(text))}
                  placeholder="Ej.: 12.345.678-5"
                  placeholderTextColor={COLORS.textTertiary}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={12}
                />
                {errMsg('rut') ? (
                  <Text style={styles.fieldError}>{errMsg('rut')}</Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.row2, styles.rowSpacing]}>
              <View style={styles.col}>
                <Text style={styles.label}>Teléfono</Text>
                <View style={[styles.inputWithIcon, errMsg('telefono') && styles.inputError]}>
                  <Text style={styles.phonePrefix}>+56</Text>
                  <TextInput
                    style={styles.innerInput}
                    value={form.telefono}
                    onChangeText={(text) =>
                      updateField('telefono', telefonoADigitos(text))
                    }
                    placeholder="9 1234 5678"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="phone-pad"
                    maxLength={15}
                  />
                </View>
                {errMsg('telefono') ? (
                  <Text style={styles.fieldError}>{errMsg('telefono')}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Fecha de nacimiento</Text>
                <View
                  style={[
                    styles.inputWithIcon,
                    errMsg('fechaNacimiento') && styles.inputError,
                  ]}
                >
                  <TextInput
                    style={styles.innerInput}
                    value={form.fechaNacimiento}
                    onChangeText={(text) =>
                      updateField('fechaNacimiento', formatearFechaInput(text))
                    }
                    placeholder="dd/mm/aaaa"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="numeric"
                    maxLength={10}
                  />
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={COLORS.textSecondary}
                  />
                </View>
                {errMsg('fechaNacimiento') ? (
                  <Text style={styles.fieldError}>
                    {errMsg('fechaNacimiento')}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.rowSpacing}>
              <Text style={styles.label}>Correo</Text>
              <TextInput
                style={[styles.input, errMsg('email') && styles.inputError]}
                value={form.email}
                onChangeText={(text) => updateField('email', soloCorreo(text))}
                placeholder="nombre@correo.cl"
                placeholderTextColor={COLORS.textTertiary}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={100}
              />
              {errMsg('email') ? (
                <Text style={styles.fieldError}>{errMsg('email')}</Text>
              ) : null}
            </View>
          </View>

          {/* Tarjeta 2 (solo vendedor): Datos de empresa */}
          {esVendedor && (
            <View style={styles.card}>
              <View style={styles.switchHeaderRow}>
                <Text style={styles.cardTitleNoMargin}>Datos de empresa</Text>
                <View style={styles.switchWrap}>
                  <Switch
                    value={conEmpresa}
                    onValueChange={(val) => {
                      setConEmpresa(val);
                      if (apiError) setApiError('');
                    }}
                    trackColor={{
                      false: '#D1D5DB',
                      true: COLORS.primaryDark,
                    }}
                    thumbColor={COLORS.white}
                  />
                  <Text style={styles.switchLabel}>
                    {conEmpresa ? 'Sí' : 'No'}
                  </Text>
                </View>
              </View>

              {conEmpresa && (
                <View style={styles.empresasList}>
                  {empresas.map((emp, idx) => renderEmpresaCard(emp, idx))}

                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={styles.addEmpresaButton}
                    onPress={agregarEmpresa}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name="add"
                      size={18}
                      color={COLORS.primaryDark}
                    />
                    <Text style={styles.addEmpresaText}>
                      Agregar otra empresa
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Tarjeta 3: Dirección y número */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Dirección y número</Text>

            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.label}>Calle</Text>
                <TextInput
                  style={[styles.input, errMsg('calle') && styles.inputError]}
                  value={form.calle}
                  onChangeText={(text) => updateField('calle', text)}
                  placeholder="Calle"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
                {errMsg('calle') ? (
                  <Text style={styles.fieldError}>{errMsg('calle')}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Número</Text>
                <TextInput
                  style={[styles.input, errMsg('numero') && styles.inputError]}
                  value={form.numero}
                  onChangeText={(text) =>
                    updateField('numero', soloDigitos(text, 6))
                  }
                  placeholder="Número"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                  maxLength={6}
                />
                {errMsg('numero') ? (
                  <Text style={styles.fieldError}>{errMsg('numero')}</Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.row2, styles.rowSpacing]}>
              <View style={styles.col}>
                <Text style={styles.label}>Pasaje</Text>
                <TextInput
                  style={styles.input}
                  value={form.pasaje}
                  onChangeText={(text) => updateField('pasaje', text)}
                  placeholder="Pasaje"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Sector</Text>
                <TextInput
                  style={styles.input}
                  value={form.sector}
                  onChangeText={(text) => updateField('sector', text)}
                  placeholder="Sector"
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                />
              </View>
            </View>

            <View style={styles.rowSpacing}>
              <Text style={styles.label}>Descripción</Text>
              <TextInput
                style={styles.input}
                value={form.descripcion}
                onChangeText={(text) => updateField('descripcion', text)}
                placeholder="Ej: Depto 402, casa esquina portón negro"
                placeholderTextColor={COLORS.textTertiary}
                maxLength={100}
              />
            </View>

            <View style={[styles.row3, styles.rowSpacing]}>
              <View style={styles.col}>
                <Text style={styles.label}>Región</Text>
                <SelectPicker
                  placeholder="Región"
                  title="Selecciona una región"
                  value={form.region}
                  options={regiones}
                  hasError={Boolean(errMsg('region'))}
                  compact
                  onSelect={(val) =>
                    setForm((prev) => ({
                      ...prev,
                      region: val,
                      provincia: '',
                      comuna: '',
                    }))
                  }
                />
                {errMsg('region') ? (
                  <Text style={styles.fieldError}>{errMsg('region')}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Provincia</Text>
                <SelectPicker
                  placeholder="Provincia"
                  title="Selecciona una provincia"
                  value={form.provincia}
                  options={provincias}
                  disabled={!form.region}
                  hasError={Boolean(errMsg('provincia'))}
                  compact
                  onSelect={(val) =>
                    setForm((prev) => ({
                      ...prev,
                      provincia: val,
                      comuna: '',
                    }))
                  }
                />
                {errMsg('provincia') ? (
                  <Text style={styles.fieldError}>{errMsg('provincia')}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Comuna</Text>
                <SelectPicker
                  placeholder="Comuna"
                  title="Selecciona una comuna"
                  value={form.comuna}
                  options={comunas}
                  disabled={!form.provincia}
                  hasError={Boolean(errMsg('comuna'))}
                  compact
                  onSelect={(val) => updateField('comuna', val)}
                />
                {errMsg('comuna') ? (
                  <Text style={styles.fieldError}>{errMsg('comuna')}</Text>
                ) : null}
              </View>
            </View>

            {errorComunas && (
              <View style={styles.warningBanner}>
                <Ionicons
                  name="warning-outline"
                  size={16}
                  color="#92400E"
                />
                <Text style={styles.warningText}>
                  No pudimos cargar las comunas. Revisa que la API esté encendida.
                </Text>
              </View>
            )}
          </View>

          {/* Tarjeta 4: Seguridad */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Seguridad de la cuenta</Text>

            <Text style={styles.label}>Contraseña</Text>
            <View
              style={[
                styles.inputWithIcon,
                errMsg('contrasena') && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.innerInput}
                value={form.contrasena}
                onChangeText={(text) => updateField('contrasena', text)}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor={COLORS.textTertiary}
                secureTextEntry={!mostrarClave}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                onPress={() => setMostrarClave((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
              >
                <Ionicons
                  name={mostrarClave ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>
            {errMsg('contrasena') ? (
              <Text style={styles.fieldError}>{errMsg('contrasena')}</Text>
            ) : null}

            <Text style={[styles.label, styles.rowSpacing]}>
              Confirmar contraseña
            </Text>
            <View
              style={[
                styles.inputWithIcon,
                errMsg('confirmaContrasena') && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.innerInput}
                value={form.confirmaContrasena}
                onChangeText={(text) => updateField('confirmaContrasena', text)}
                placeholder="Repite tu contraseña"
                placeholderTextColor={COLORS.textTertiary}
                secureTextEntry={!mostrarConfirmar}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                onPress={() => setMostrarConfirmar((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
              >
                <Ionicons
                  name={mostrarConfirmar ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>
            {errMsg('confirmaContrasena') ? (
              <Text style={styles.fieldError}>
                {errMsg('confirmaContrasena')}
              </Text>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.checkboxRow, styles.rowSpacing]}
              onPress={() =>
                updateField('terminosAceptados', !form.terminosAceptados)
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.terminosAceptados }}
            >
              <View
                style={[
                  styles.checkbox,
                  form.terminosAceptados && styles.checkboxChecked,
                ]}
              >
                {form.terminosAceptados && (
                  <Ionicons name="checkmark" size={13} color={COLORS.white} />
                )}
              </View>
              <Text style={styles.checkboxLabel}>
                Acepto los términos y condiciones
              </Text>
            </TouchableOpacity>
            {errMsg('terminosAceptados') ? (
              <Text style={styles.fieldError}>
                {errMsg('terminosAceptados')}
              </Text>
            ) : null}
          </View>

          {apiError ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle-outline"
                size={17}
                color={COLORS.primaryDark}
              />
              <Text style={styles.errorBannerText}>{apiError}</Text>
            </View>
          ) : null}

          {apiWarning ? (
            <View style={styles.warningBanner}>
              <Ionicons name="warning-outline" size={17} color="#92400E" />
              <Text style={styles.warningText}>{apiWarning}</Text>
            </View>
          ) : null}

          {exito ? (
            <View style={styles.successBanner}>
              <Ionicons
                name="checkmark-circle-outline"
                size={17}
                color={COLORS.success}
              />
              <Text style={styles.successText}>
                Cuenta creada exitosamente. Te llevamos al inicio de sesión…
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.submitButton,
              (enviando || exito) && styles.buttonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={enviando || exito}
            accessibilityRole="button"
          >
            {enviando ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.submitButtonText}>Crear cuenta</Text>
            )}
          </TouchableOpacity>

          <View style={styles.loginRow}>
            <Text style={styles.loginRowText}>¿Ya tienes una cuenta? </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onBackToLogin}
              accessibilityRole="button"
            >
              <Text style={styles.loginRowLink}>Inicia sesión</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  brandHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  logo: {
    width: 30,
    height: 30,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 30,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  backSquare: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  question: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  tabButton: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  tabTextActive: {
    color: COLORS.white,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  cardTitleNoMargin: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  switchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minWidth: 22,
  },
  empresasList: {
    marginTop: 12,
  },
  empresaBlock: {
    paddingTop: 2,
  },
  empresaBlockDivider: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  empresaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  empresaSubTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  removeEmpresaText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  row3: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  rowSpacing: {
    marginTop: 12,
  },
  rowSpacingSmall: {
    marginTop: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 5,
  },
  subLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  inputWithIcon: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },
  phonePrefix: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    paddingRight: 8,
    marginRight: 8,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  innerInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
    paddingRight: 8,
  },
  inputError: {
    borderColor: COLORS.primaryDark,
  },
  fieldError: {
    fontSize: 11.5,
    color: COLORS.primaryDark,
    marginTop: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  checkboxLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  localDirWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  addEmpresaButton: {
    marginTop: 14,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addEmpresaText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#F5C2C0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.primaryDark,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.success,
  },
  submitButton: {
    backgroundColor: COLORS.primaryDark,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  loginRowText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  loginRowLink: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
});
