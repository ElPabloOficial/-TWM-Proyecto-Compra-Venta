using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using backend.DTOs;
using backend.Models;

namespace backend.Services;

// Lógica compartida entre PerfilController y AdminController para validar y guardar
// teléfonos, direcciones principales y empresas de un usuario.
public static class UsuarioContactoHelper
{
    public const int MaximoTelefonos = 5;

    public static string? Vacio(string? texto) =>
        string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    // "76.543.210-k" -> "76543210-K" (así se guardan los RUT en la base de datos)
    public static string LimpiarRut(string? rut) =>
        new string((rut ?? "").Where(c => !char.IsWhiteSpace(c) && c != '.').ToArray()).ToUpperInvariant();

    private static readonly Regex CorreoRegex = new(
        @"^(?!\.)(?!.*\.\.)[A-Za-z0-9._+-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$",
        RegexOptions.Compiled);

    public static bool EsCorreoValido(string valor)
    {
        if (string.IsNullOrEmpty(valor) || valor.Length > 100 || valor.Any(char.IsWhiteSpace))
            return false;
        return CorreoRegex.IsMatch(valor);
    }

    // Sincroniza una lista de teléfonos (de usuario o de empresa) contra la tabla Telefono.
    // Devuelve true si hubo conflicto 409 (número ya registrado por otro propietario).
    public static async Task<bool> SincronizarTelefonosAsync(
        AppDbContext context,
        List<telefono> actuales,
        List<string> telefonosTexto,
        string? idUsuario,
        string? idEmpresa,
        string rutUsuarioActual,
        List<string> errores)
    {
        var hayConflicto = false;
        var deseados = new List<int>();
        var etiqueta = idEmpresa != null ? "empresa.telefono" : "telefono";

        foreach (var texto in telefonosTexto)
        {
            var limpio = Vacio(texto);
            if (limpio == null) continue;

            var digitos = new string(limpio.Where(char.IsDigit).ToArray());
            if (digitos.Length == 11 && digitos.StartsWith("56")) digitos = digitos.Substring(2);

            if (digitos.Length != 9 || digitos[0] == '0' || !int.TryParse(digitos, out var numeroTel) || numeroTel < 100000000)
                errores.Add($"{etiqueta}: \"{limpio}\" debe ser un número chileno de 9 dígitos (ej. +56 9 1234 5678).");
            else if (!deseados.Contains(numeroTel))
                deseados.Add(numeroTel);
        }

        if (deseados.Count > MaximoTelefonos)
            errores.Add($"{etiqueta}: máximo {MaximoTelefonos} números.");

        // Quitar los que ya no están en la lista; si el mismo número también pertenece al otro dueño, solo desvincular.
        foreach (var viejo in actuales.Where(x => !deseados.Contains(x.numero)))
        {
            if (idUsuario != null)
            {
                if (viejo.id_empresa != null) viejo.id_usuario = null;
                else context.telefonos.Remove(viejo);
            }
            else
            {
                if (viejo.id_usuario != null) viejo.id_empresa = null;
                else context.telefonos.Remove(viejo);
            }
        }

        // Agregar los nuevos (o vincular si el número ya pertenece al mismo usuario sin empresa aún)
        foreach (var numeroNuevo in deseados.Where(x => actuales.All(y => y.numero != x)))
        {
            var existente = await context.telefonos.FirstOrDefaultAsync(t => t.numero == numeroNuevo);
            if (existente != null)
            {
                if (idEmpresa != null && existente.id_empresa == null && existente.id_usuario == rutUsuarioActual)
                {
                    existente.id_empresa = idEmpresa;
                }
                else if (idUsuario != null && existente.id_usuario == null && existente.id_empresa != null
                         && await context.usuarios.AnyAsync(u => u.rut == rutUsuarioActual && u.id_empresas.Any(em => em.rut == existente.id_empresa)))
                {
                    existente.id_usuario = idUsuario;
                }
                else
                {
                    errores.Add($"{etiqueta}: {numeroNuevo} ya está registrado.");
                    hayConflicto = true;
                }
            }
            else
            {
                context.telefonos.Add(new telefono
                {
                    numero = numeroNuevo,
                    id_usuario = idUsuario,
                    id_empresa = idEmpresa
                });
            }
        }

        return hayConflicto;
    }

    public static async Task<direccion?> CrearDireccionSiValidaAsync(
        AppDbContext context,
        PerfilDireccionDto d,
        string prefijo,
        List<string> errores)
    {
        var calle = Vacio(d.calle);
        var pasaje = Vacio(d.pasaje);
        var descripcion = Vacio(d.descripcion);
        var sector = Vacio(d.sector);

        if (string.IsNullOrEmpty(calle)) errores.Add($"{prefijo}.calle: es obligatoria.");
        else if (calle.Length > 100) errores.Add($"{prefijo}.calle: máximo 100 caracteres.");

        if (d.numero is null or <= 0) errores.Add($"{prefijo}.numero: debe ser mayor a 0.");

        if (d.id_comuna is null) errores.Add($"{prefijo}.comuna: selecciona una comuna.");
        else if (!await context.comunas.AnyAsync(c => c.id == d.id_comuna))
            errores.Add($"{prefijo}.comuna: la comuna no existe.");

        if ((pasaje?.Length ?? 0) > 100 || (descripcion?.Length ?? 0) > 100 || (sector?.Length ?? 0) > 100)
            errores.Add($"{prefijo}: pasaje, descripción y sector admiten máximo 100 caracteres.");

        if (errores.Count > 0) return null;

        return new direccion
        {
            calle = calle!,
            numero = d.numero!.Value,
            id_comuna = d.id_comuna!.Value,
            pasaje = pasaje,
            descripcion = descripcion,
            sector = sector
        };
    }

    public static async Task GuardarDireccionPrincipalAsync(
        AppDbContext context,
        ICollection<direccion> direcciones,
        PerfilDireccionDto d,
        string prefijo,
        List<string> errores)
    {
        var calle = Vacio(d.calle);
        if (calle == null && !d.numero.HasValue && !d.id_comuna.HasValue)
            return;

        var existente = direcciones.OrderBy(x => x.id).FirstOrDefault();

        // Calle, número y comuna son obligatorios: si no vienen se conserva lo que ya había.
        // Pasaje, descripción y sector son opcionales y sí se pueden vaciar.
        var calleFinal = calle ?? existente?.calle;
        var numeroFinal = d.numero ?? existente?.numero;
        var comunaFinal = d.id_comuna ?? existente?.id_comuna;
        var pasaje = Vacio(d.pasaje);
        var descripcion = Vacio(d.descripcion);
        var sector = Vacio(d.sector);

        if (string.IsNullOrEmpty(calleFinal)) errores.Add($"{prefijo}.calle: es obligatoria.");
        else if (calleFinal.Length > 100) errores.Add($"{prefijo}.calle: máximo 100 caracteres.");

        if (numeroFinal is null or <= 0) errores.Add($"{prefijo}.numero: debe ser mayor a 0.");

        if (comunaFinal is null) errores.Add($"{prefijo}.comuna: selecciona una comuna.");
        else if (!await context.comunas.AnyAsync(c => c.id == comunaFinal))
            errores.Add($"{prefijo}.comuna: la comuna no existe.");

        if ((pasaje?.Length ?? 0) > 100 || (descripcion?.Length ?? 0) > 100 || (sector?.Length ?? 0) > 100)
            errores.Add($"{prefijo}: pasaje, descripción y sector admiten máximo 100 caracteres.");

        if (errores.Count > 0) return;

        if (existente == null)
        {
            direcciones.Add(new direccion
            {
                calle = calleFinal!,
                numero = numeroFinal!.Value,
                id_comuna = comunaFinal!.Value,
                pasaje = pasaje,
                descripcion = descripcion,
                sector = sector
            });
        }
        else
        {
            existente.calle = calleFinal!;
            existente.numero = numeroFinal!.Value;
            existente.id_comuna = comunaFinal!.Value;
            existente.pasaje = pasaje;
            existente.descripcion = descripcion;
            existente.sector = sector;
        }
    }

    public static async Task<bool> GuardarEmpresaPrincipalAsync(
        AppDbContext context,
        usuario u,
        PerfilEmpresaDto e,
        List<string> errores)
    {
        var hayConflicto = false;
        var rutEmpresa = LimpiarRut(e.rut);
        var nombreEmpresa = Vacio(e.nombre);
        var giro = Vacio(e.giro);
        var paginaweb = Vacio(e.paginaweb);
        var empresaActual = u.id_empresas.OrderBy(x => x.rut).FirstOrDefault();

        if ((nombreEmpresa?.Length ?? 0) > 100 || (giro?.Length ?? 0) > 100 || (paginaweb?.Length ?? 0) > 100)
        {
            errores.Add("empresa: nombre, giro y página web admiten máximo 100 caracteres.");
            return false;
        }

        if (empresaActual != null)
        {
            if (nombreEmpresa != null) empresaActual.nombre = nombreEmpresa;
            empresaActual.giro = giro;
            empresaActual.paginaweb = paginaweb;

            if (e.telefonos != null)
            {
                if (await SincronizarTelefonosAsync(context, empresaActual.telefonos.ToList(), e.telefonos, null, empresaActual.rut, u.rut, errores))
                    hayConflicto = true;
            }

            if (e.direccion != null && (Vacio(e.direccion.calle) != null || e.direccion.numero.HasValue || e.direccion.id_comuna.HasValue))
            {
                var dirActual = empresaActual.id_direccions.OrderBy(x => x.id).FirstOrDefault();
                var dirNueva = await CrearDireccionSiValidaAsync(context, e.direccion, "empresa.direccion", errores);
                if (dirNueva != null)
                {
                    if (dirActual == null)
                    {
                        empresaActual.id_direccions.Add(dirNueva);
                    }
                    else
                    {
                        dirActual.calle = dirNueva.calle;
                        dirActual.numero = dirNueva.numero;
                        dirActual.id_comuna = dirNueva.id_comuna;
                        dirActual.pasaje = dirNueva.pasaje;
                        dirActual.descripcion = dirNueva.descripcion;
                        dirActual.sector = dirNueva.sector;
                    }
                }
            }
            return hayConflicto;
        }

        if (rutEmpresa.Length > 0 || nombreEmpresa != null)
        {
            if (rutEmpresa.Length == 0 || nombreEmpresa == null)
            {
                errores.Add("empresa: indica el RUT y el nombre.");
            }
            else if (rutEmpresa.Length > 11)
            {
                errores.Add("empresa.rut: el RUT no es válido.");
            }
            else if (await context.empresas.AnyAsync(x => x.rut == rutEmpresa))
            {
                errores.Add("empresa.rut: ya está registrado.");
                hayConflicto = true;
            }
            else
            {
                var nuevaEmpresa = new empresa
                {
                    rut = rutEmpresa,
                    nombre = nombreEmpresa,
                    giro = giro,
                    paginaweb = paginaweb
                };

                if (e.direccion != null && (Vacio(e.direccion.calle) != null || e.direccion.numero.HasValue || e.direccion.id_comuna.HasValue))
                {
                    var dirLocal = await CrearDireccionSiValidaAsync(context, e.direccion, "empresa.direccion", errores);
                    if (dirLocal != null)
                        nuevaEmpresa.id_direccions.Add(dirLocal);
                }

                u.id_empresas.Add(nuevaEmpresa);

                if (e.telefonos != null)
                {
                    if (await SincronizarTelefonosAsync(context, new List<telefono>(), e.telefonos, null, rutEmpresa, u.rut, errores))
                        hayConflicto = true;
                }
            }
        }

        return hayConflicto;
    }
}
