using System.IdentityModel.Tokens.Jwt;
using System.Net.Mail;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using backend.DTOs;
using backend.Models;

namespace backend.Controllers;

// Perfil del usuario con sesión iniciada. El RUT sale siempre del token (JWT), nunca del cuerpo
// de la petición, así que nadie puede ver ni modificar el perfil de otra persona.
//
//   GET  api/perfil              -> datos personales + dirección + empresas
//   PUT  api/perfil              -> guarda los cambios
//   PUT  api/perfil/clave        -> cambia la contraseña
//   PUT  api/perfil/vendedor     -> convierte una cuenta de cliente en vendedor (la empresa es opcional)
//   POST api/perfil/empresas     -> agrega otra empresa al vendedor
//   DELETE api/perfil/empresas/{rut} -> desvincula una empresa del vendedor
//
// Cómo se guardan los datos en la base:
//   - teléfonos: el perfil maneja la lista completa (hasta 5).
//   - correo y dirección: el usuario puede tener varios; el perfil edita el "principal"
//     (el primero). Si no tiene ninguno, se crea.
//   - empresas: un vendedor puede tener varias empresas (tabla tener3, relación M:N).
//     PUT /perfil edita la primera; POST /perfil/empresas agrega otra; DELETE la desvincula.
//     El RUT de una empresa no se puede cambiar después de creada porque es su clave primaria.
//   - el RUT del usuario tampoco se puede cambiar (es su clave primaria y va dentro del token).
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PerfilController : ControllerBase
{
    private const int MaximoTelefonos = 5;

    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;

    public PerfilController(AppDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    private string? RutActual() => User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    private IActionResult Falla(int status, string mensaje, params string[] errores) =>
        StatusCode(status, new
        {
            success = false,
            message = mensaje,
            data = (object?)null,
            errors = errores
        });

    private static string? Vacio(string? texto) =>
        string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    // "76.543.210-k" -> "76543210-K" (así se guardan los RUT en la base de datos)
    private static string LimpiarRut(string? rut) =>
        new string((rut ?? "").Where(c => !char.IsWhiteSpace(c) && c != '.').ToArray()).ToUpperInvariant();

    private static bool EsCorreoValido(string valor)
    {
        try
        {
            return new MailAddress(valor).Address == valor;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    // GET: api/perfil
    [HttpGet]
    public async Task<IActionResult> GetPerfil()
    {
        try
        {
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            var perfil = await ConstruirPerfil(rut);
            if (perfil == null)
                return Falla(404, "Usuario no encontrado.");

            return Ok(new { success = true, message = "Perfil obtenido.", data = perfil, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/perfil
    [HttpPut]
    public async Task<IActionResult> ActualizarPerfil([FromBody] PerfilUpdateDto dto)
    {
        try
        {
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            var u = await _context.usuarios
                .Include(x => x.correos)
                .Include(x => x.telefonos)
                .Include(x => x.id_direccions)
                .Include(x => x.id_empresas)
                    .ThenInclude(e => e.telefonos)
                .Include(x => x.id_empresas)
                    .ThenInclude(e => e.id_direccions)
                .AsSplitQuery()
                .FirstOrDefaultAsync(x => x.rut == rut);

            if (u == null)
                return Falla(404, "Usuario no encontrado.");

            var errores = new List<string>();
            var hayConflicto = false; // 409 (dato ya usado por otra persona) en vez de 400

            // ---------- Datos personales ----------
            var nombre = Vacio(dto.nombre);
            if (nombre != null)
            {
                if (nombre.Length > 100) errores.Add("nombre: máximo 100 caracteres.");
                else u.nombre = nombre;
            }

            if (dto.fechanacimiento is DateOnly nacimiento)
            {
                if (nacimiento < new DateOnly(1940, 1, 1) || nacimiento > DateOnly.FromDateTime(DateTime.Today))
                    errores.Add("fechanacimiento: la fecha no es válida.");
                else
                    u.fechanacimiento = nacimiento;
            }

            // ---------- Correo ----------
            var correoNuevo = Vacio(dto.correo);
            if (correoNuevo != null)
            {
                var correoActual = u.correos.OrderBy(c => c.correo1).FirstOrDefault();
                if (correoActual == null || correoActual.correo1 != correoNuevo)
                {
                    if (correoNuevo.Length > 100 || !EsCorreoValido(correoNuevo))
                    {
                        errores.Add("correo: el formato no es válido.");
                    }
                    else if (await _context.correos.AnyAsync(c => c.correo1 == correoNuevo))
                    {
                        errores.Add("correo: ya está registrado.");
                        hayConflicto = true;
                    }
                    else
                    {
                        // El correo es la clave primaria de su tabla: para cambiarlo se reemplaza la fila
                        if (correoActual != null) _context.correos.Remove(correoActual);
                        _context.correos.Add(new correo { correo1 = correoNuevo, id_usuario = rut });
                    }
                }
            }

            // ---------- Teléfonos ----------
            if (dto.telefonos != null)
            {
                if (await SincronizarTelefonosAsync(u.telefonos.ToList(), dto.telefonos, rut, null, rut, errores))
                    hayConflicto = true;
            }

            // ---------- Dirección ----------
            if (dto.direccion != null)
            {
                var d = dto.direccion;
                var calle = Vacio(d.calle);

                if (calle != null || d.numero.HasValue || d.id_comuna.HasValue)
                {
                    var existente = u.id_direccions.OrderBy(x => x.id).FirstOrDefault();

                    // Calle, número y comuna son obligatorios: si no vienen se conserva lo que ya había.
                    // Pasaje, descripción y sector son opcionales y sí se pueden vaciar.
                    var calleFinal = calle ?? existente?.calle;
                    var numeroFinal = d.numero ?? existente?.numero;
                    var comunaFinal = d.id_comuna ?? existente?.id_comuna;
                    var pasaje = Vacio(d.pasaje);
                    var descripcion = Vacio(d.descripcion);
                    var sector = Vacio(d.sector);

                    if (string.IsNullOrEmpty(calleFinal)) errores.Add("direccion.calle: es obligatoria.");
                    else if (calleFinal.Length > 100) errores.Add("direccion.calle: máximo 100 caracteres.");

                    if (numeroFinal is null or <= 0) errores.Add("direccion.numero: debe ser mayor a 0.");

                    if (comunaFinal is null) errores.Add("direccion.comuna: selecciona una comuna.");
                    else if (!await _context.comunas.AnyAsync(c => c.id == comunaFinal))
                        errores.Add("direccion.comuna: la comuna no existe.");

                    if ((pasaje?.Length ?? 0) > 100 || (descripcion?.Length ?? 0) > 100 || (sector?.Length ?? 0) > 100)
                        errores.Add("direccion: pasaje, descripción y sector admiten máximo 100 caracteres.");

                    if (errores.Count == 0)
                    {
                        if (existente == null)
                        {
                            // Al agregarla a la colección del usuario EF crea la dirección y su vínculo (registrar2)
                            u.id_direccions.Add(new direccion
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
                }
            }

            // ---------- Empresa (solo vendedores) ----------
            if (dto.empresa != null)
            {
                var tipo = u.tipousuario.Trim().ToLowerInvariant();
                if (tipo != "vendedor" && tipo != "ambos")
                    return Falla(403, "Solo los vendedores tienen datos de empresa.");

                var e = dto.empresa;
                var rutEmpresa = LimpiarRut(e.rut);
                var nombreEmpresa = Vacio(e.nombre);
                var giro = Vacio(e.giro);
                var paginaweb = Vacio(e.paginaweb);
                var empresaActual = u.id_empresas.OrderBy(x => x.rut).FirstOrDefault();

                if ((nombreEmpresa?.Length ?? 0) > 100 || (giro?.Length ?? 0) > 100 || (paginaweb?.Length ?? 0) > 100)
                {
                    errores.Add("empresa: nombre, giro y página web admiten máximo 100 caracteres.");
                }
                else if (empresaActual != null)
                {
                    if (nombreEmpresa != null) empresaActual.nombre = nombreEmpresa;
                    empresaActual.giro = giro;
                    empresaActual.paginaweb = paginaweb;

                    if (e.telefonos != null)
                    {
                        if (await SincronizarTelefonosAsync(empresaActual.telefonos.ToList(), e.telefonos, null, empresaActual.rut, rut, errores))
                            hayConflicto = true;
                    }

                    if (e.direccion != null && (Vacio(e.direccion.calle) != null || e.direccion.numero.HasValue || e.direccion.id_comuna.HasValue))
                    {
                        var dirActual = empresaActual.id_direccions.OrderBy(x => x.id).FirstOrDefault();
                        var dirNueva = await CrearDireccionSiValidaAsync(e.direccion, "empresa.direccion", errores);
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
                }
                else if (rutEmpresa.Length > 0 || nombreEmpresa != null)
                {
                    if (rutEmpresa.Length == 0 || nombreEmpresa == null)
                    {
                        errores.Add("empresa: indica el RUT y el nombre.");
                    }
                    else if (rutEmpresa.Length > 11)
                    {
                        errores.Add("empresa.rut: el RUT no es válido.");
                    }
                    else if (await _context.empresas.AnyAsync(x => x.rut == rutEmpresa))
                    {
                        // No se vincula automáticamente una empresa que ya existe: podría ser de otra persona
                        errores.Add("empresa.rut: ya está registrado.");
                        hayConflicto = true;
                    }
                    else
                    {
                        // Al agregarla a la colección del usuario EF crea la empresa y su vínculo (tener3)
                        var nuevaEmpresa = new empresa
                        {
                            rut = rutEmpresa,
                            nombre = nombreEmpresa,
                            giro = giro,
                            paginaweb = paginaweb
                        };

                        if (e.direccion != null && (Vacio(e.direccion.calle) != null || e.direccion.numero.HasValue || e.direccion.id_comuna.HasValue))
                        {
                            var dirLocal = await CrearDireccionSiValidaAsync(e.direccion, "empresa.direccion", errores);
                            if (dirLocal != null)
                                nuevaEmpresa.id_direccions.Add(dirLocal); // EF crea la dirección y su vínculo en registrar5
                        }

                        u.id_empresas.Add(nuevaEmpresa);

                        if (e.telefonos != null)
                        {
                            if (await SincronizarTelefonosAsync(new List<telefono>(), e.telefonos, null, rutEmpresa, rut, errores))
                                hayConflicto = true;
                        }
                    }
                }
            }

            if (errores.Count > 0)
                return Falla(hayConflicto ? 409 : 400, "No se pudo guardar el perfil.", errores.ToArray());

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return Falla(400, "No se pudo guardar el perfil.", ex.InnerException?.Message ?? ex.Message);
            }

            var perfil = await ConstruirPerfil(rut);
            return Ok(new { success = true, message = "Perfil actualizado.", data = perfil, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/perfil/clave
    [HttpPut("clave")]
    public async Task<IActionResult> CambiarClave([FromBody] ClaveUpdateDto dto)
    {
        try
        {
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            if (string.IsNullOrEmpty(dto.claveActual) || string.IsNullOrEmpty(dto.claveNueva))
                return Falla(400, "Ingresa tu contraseña actual y la nueva.");

            // Mismo mínimo que pide el registro. BCrypt solo lee los primeros 72 caracteres.
            if (dto.claveNueva.Length < 8 || dto.claveNueva.Length > 72)
                return Falla(400, "La nueva contraseña debe tener entre 8 y 72 caracteres.");

            var u = await _context.usuarios.FirstOrDefaultAsync(x => x.rut == rut);
            if (u == null)
                return Falla(404, "Usuario no encontrado.");

            bool claveCorrecta;
            try
            {
                claveCorrecta = BCrypt.Net.BCrypt.Verify(dto.claveActual, u.clave);
            }
            catch (BCrypt.Net.SaltParseException)
            {
                claveCorrecta = false;
            }

            // 400 y no 401: el frontend traduce todo 401 a "tu sesión no es válida"
            if (!claveCorrecta)
                return Falla(400, "La contraseña actual no es correcta.");

            if (dto.claveActual == dto.claveNueva)
                return Falla(400, "La nueva contraseña debe ser distinta a la actual.");

            u.clave = BCrypt.Net.BCrypt.HashPassword(dto.claveNueva);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Contraseña actualizada.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/perfil/vendedor
    // Convierte una cuenta de cliente en vendedor y cambia el tipo de usuario.
    // La empresa es opcional: si se envían el RUT y el nombre se crea; si no se envía nada, solo cambia el tipo
    // y la empresa se puede agregar después desde el perfil. Un vendedor también compra, así que no pierde nada de lo que ya tenía como cliente.
    // Como el rol viaja dentro del token (JWT), se devuelve un token nuevo con el rol "Vendedor";
    // con el token anterior la API seguiría tratando a la persona como cliente hasta volver a entrar.
    [HttpPut("vendedor")]
    public async Task<IActionResult> ConvertirEnVendedor([FromBody] PerfilEmpresaDto? dto)
    {
        try
        {
            dto ??= new PerfilEmpresaDto();
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            var u = await _context.usuarios
                .Include(x => x.id_empresas)
                .FirstOrDefaultAsync(x => x.rut == rut);

            if (u == null)
                return Falla(404, "Usuario no encontrado.");

            var tipo = u.tipousuario.Trim().ToLowerInvariant();
            if (tipo == "vendedor" || tipo == "ambos")
                return Falla(400, "Tu cuenta ya es de vendedor.");
            if (tipo != "cliente")
                return Falla(403, "Solo una cuenta de cliente puede convertirse en vendedor.");

            var rutEmpresa = LimpiarRut(dto.rut);
            var nombreEmpresa = Vacio(dto.nombre);
            var giro = Vacio(dto.giro);
            var paginaweb = Vacio(dto.paginaweb);

            // Si no se escribe nada de la empresa, se omite. Si se escribe algo, deben ir el RUT y el nombre.
            var quiereEmpresa = rutEmpresa.Length > 0 || nombreEmpresa != null;

            var errores = new List<string>();
            if (quiereEmpresa && (rutEmpresa.Length == 0 || nombreEmpresa == null))
                errores.Add("empresa: indica el RUT y el nombre.");
            else if (quiereEmpresa && (rutEmpresa.Length > 11 || !System.Text.RegularExpressions.Regex.IsMatch(rutEmpresa, @"^\d{7,8}-[0-9K]$")))
                errores.Add("empresa.rut: el RUT no es válido.");
            if ((nombreEmpresa?.Length ?? 0) > 100 || (giro?.Length ?? 0) > 100 || (paginaweb?.Length ?? 0) > 100)
                errores.Add("empresa: nombre, giro y página web admiten máximo 100 caracteres.");
            if (errores.Count > 0)
                return Falla(400, "No se pudo convertir la cuenta en vendedor.", errores.ToArray());

            if (quiereEmpresa)
            {
                // No se vincula una empresa que ya existe: podría ser de otra persona
                if (await _context.empresas.AnyAsync(x => x.rut == rutEmpresa))
                    return Falla(409, "No se pudo convertir la cuenta en vendedor.", "empresa.rut: ya está registrado.");

                // Al agregarla a la colección del usuario EF crea la empresa y su vínculo (tener3)
                var nuevaEmpresa = new empresa
                {
                    rut = rutEmpresa,
                    nombre = nombreEmpresa!,
                    giro = giro,
                    paginaweb = paginaweb
                };

                if (dto.direccion != null && (Vacio(dto.direccion.calle) != null || dto.direccion.numero.HasValue || dto.direccion.id_comuna.HasValue))
                {
                    var erroresDir = new List<string>();
                    var dirLocal = await CrearDireccionSiValidaAsync(dto.direccion, "empresa.direccion", erroresDir);
                    if (erroresDir.Count > 0)
                        return Falla(400, "No se pudo convertir la cuenta en vendedor.", erroresDir.ToArray());
                    if (dirLocal != null)
                        nuevaEmpresa.id_direccions.Add(dirLocal);
                }

                u.id_empresas.Add(nuevaEmpresa);

                if (dto.telefonos != null)
                {
                    var erroresTel = new List<string>();
                    var conflictoTel = await SincronizarTelefonosAsync(new List<telefono>(), dto.telefonos, null, rutEmpresa, rut, erroresTel);
                    if (erroresTel.Count > 0)
                        return Falla(conflictoTel ? 409 : 400, "No se pudo convertir la cuenta en vendedor.", erroresTel.ToArray());
                }
            }
            u.tipousuario = "vendedor";

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return Falla(400, "No se pudo convertir la cuenta en vendedor.", ex.InnerException?.Message ?? ex.Message);
            }

            var jwtKey = _configuration["Jwt:Key"];
            if (string.IsNullOrEmpty(jwtKey))
                throw new InvalidOperationException("La clave Jwt:Key no está configurada.");

            // Mismo token que entrega el inicio de sesión para un vendedor
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, u.rut),
                new Claim(ClaimTypes.Name, u.nombre),
                new Claim(ClaimTypes.Role, "Vendedor")
            };
            var credenciales = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                SecurityAlgorithms.HmacSha256);
            var token = new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
                claims: claims,
                expires: DateTime.UtcNow.AddHours(2),
                signingCredentials: credenciales));

            var perfil = await ConstruirPerfil(rut);
            return Ok(new
            {
                success = true,
                message = "Tu cuenta ahora es de vendedor.",
                data = new { token, perfil },
                errors = (object?)null
            });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // POST: api/perfil/empresas  — agrega otra empresa al vendedor
    [HttpPost("empresas")]
    public async Task<IActionResult> AgregarEmpresa([FromBody] PerfilEmpresaDto dto)
    {
        try
        {
            dto ??= new PerfilEmpresaDto();
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            var u = await _context.usuarios
                .Include(x => x.id_empresas)
                .FirstOrDefaultAsync(x => x.rut == rut);

            if (u == null)
                return Falla(404, "Usuario no encontrado.");

            var tipo = u.tipousuario.Trim().ToLowerInvariant();
            if (tipo != "vendedor" && tipo != "ambos")
                return Falla(403, "Solo los vendedores pueden agregar empresas.");

            var rutEmpresa  = LimpiarRut(dto.rut);
            var nombreEmpresa = Vacio(dto.nombre);
            var giro        = Vacio(dto.giro);
            var paginaweb   = Vacio(dto.paginaweb);

            var errores = new List<string>();
            if (rutEmpresa.Length == 0 || nombreEmpresa == null)
                errores.Add("empresa: indica el RUT y el nombre.");
            else if (rutEmpresa.Length > 11 || !System.Text.RegularExpressions.Regex.IsMatch(rutEmpresa, @"^\d{7,8}-[0-9K]$"))
                errores.Add("empresa.rut: el RUT no es válido.");
            if ((nombreEmpresa?.Length ?? 0) > 100 || (giro?.Length ?? 0) > 100 || (paginaweb?.Length ?? 0) > 100)
                errores.Add("empresa: nombre, giro y página web admiten máximo 100 caracteres.");
            if (errores.Count > 0)
                return Falla(400, "No se pudo agregar la empresa.", errores.ToArray());

            // Si ya está vinculada a este usuario
            if (u.id_empresas.Any(e => e.rut == rutEmpresa))
                return Falla(409, "No se pudo agregar la empresa.", "empresa.rut: ya está vinculada a tu cuenta.");

            // No se vincula una empresa que ya existe: podría ser de otra persona
            if (await _context.empresas.AnyAsync(x => x.rut == rutEmpresa))
                return Falla(409, "No se pudo agregar la empresa.", "empresa.rut: ya está registrada por otro usuario.");

            var nuevaEmpresa = new empresa
            {
                rut = rutEmpresa,
                nombre = nombreEmpresa!,
                giro = giro,
                paginaweb = paginaweb
            };

            if (dto.direccion != null && (Vacio(dto.direccion.calle) != null || dto.direccion.numero.HasValue || dto.direccion.id_comuna.HasValue))
            {
                var erroresDir = new List<string>();
                var dirLocal = await CrearDireccionSiValidaAsync(dto.direccion, "empresa.direccion", erroresDir);
                if (erroresDir.Count > 0)
                    return Falla(400, "No se pudo agregar la empresa.", erroresDir.ToArray());
                if (dirLocal != null)
                    nuevaEmpresa.id_direccions.Add(dirLocal);
            }

            u.id_empresas.Add(nuevaEmpresa);

            if (dto.telefonos != null)
            {
                var erroresTel = new List<string>();
                var conflictoTel = await SincronizarTelefonosAsync(new List<telefono>(), dto.telefonos, null, rutEmpresa, rut, erroresTel);
                if (erroresTel.Count > 0)
                    return Falla(conflictoTel ? 409 : 400, "No se pudo agregar la empresa.", erroresTel.ToArray());
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return Falla(400, "No se pudo agregar la empresa.", ex.InnerException?.Message ?? ex.Message);
            }

            var perfil = await ConstruirPerfil(rut);
            return Ok(new { success = true, message = "Empresa agregada.", data = perfil, errors = (object?)null });
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // DELETE: api/perfil/empresas/{rutEmpresa}  — desvincula una empresa del vendedor
    [HttpDelete("empresas/{rutEmpresa}")]
    public async Task<IActionResult> EliminarEmpresa(string rutEmpresa)
    {
        try
        {
            var rut = RutActual();
            if (string.IsNullOrEmpty(rut))
                return Falla(401, "Usuario no autenticado.");

            var u = await _context.usuarios
                .Include(x => x.id_empresas)
                .FirstOrDefaultAsync(x => x.rut == rut);

            if (u == null)
                return Falla(404, "Usuario no encontrado.");

            var tipo = u.tipousuario.Trim().ToLowerInvariant();
            if (tipo != "vendedor" && tipo != "ambos")
                return Falla(403, "Solo los vendedores pueden gestionar empresas.");

            var rutLimpio = LimpiarRut(rutEmpresa);
            var emp = u.id_empresas.FirstOrDefault(e => e.rut == rutLimpio);
            if (emp == null)
                return Falla(404, "La empresa no está vinculada a tu cuenta.");

            // Desvincular del usuario (EF elimina la fila en tener3)
            u.id_empresas.Remove(emp);

            // Si nadie más tiene esta empresa, eliminarla por completo
            var otrosVinculos = await _context.usuarios.AsNoTracking()
                .Where(x => x.rut != rut)
                .SelectMany(x => x.id_empresas)
                .AnyAsync(e => e.rut == rutLimpio);

            if (!otrosVinculos)
            {
                // Cargar la empresa completa para eliminarla (EF requiere tracking)
                var empresaDb = await _context.empresas.FindAsync(rutLimpio);
                if (empresaDb != null)
                    _context.empresas.Remove(empresaDb);
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return Falla(400, "No se pudo eliminar la empresa.", ex.InnerException?.Message ?? ex.Message);
            }

            var perfil = await ConstruirPerfil(rut);
            return Ok(new { success = true, message = "Empresa eliminada.", data = perfil, errors = (object?)null });
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Sincroniza una lista de teléfonos (de usuario o de empresa) contra la tabla Telefono.
    // Devuelve true si hubo conflicto 409 (número ya registrado por otro propietario).
    private async Task<bool> SincronizarTelefonosAsync(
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

            if (digitos.Length != 9 || !int.TryParse(digitos, out var numeroTel))
                errores.Add($"{etiqueta}: \"{limpio}\" debe tener 9 dígitos (ej. +56 9 1234 5678).");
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
                else _context.telefonos.Remove(viejo);
            }
            else
            {
                if (viejo.id_usuario != null) viejo.id_empresa = null;
                else _context.telefonos.Remove(viejo);
            }
        }

        // Agregar los nuevos (o vincular si el número ya pertenece al mismo usuario sin empresa aún)
        foreach (var numeroNuevo in deseados.Where(x => actuales.All(y => y.numero != x)))
        {
            var existente = await _context.telefonos.FirstOrDefaultAsync(t => t.numero == numeroNuevo);
            if (existente != null)
            {
                if (idEmpresa != null && existente.id_empresa == null && existente.id_usuario == rutUsuarioActual)
                {
                    existente.id_empresa = idEmpresa;
                }
                else if (idUsuario != null && existente.id_usuario == null && existente.id_empresa != null
                         && await _context.usuarios.AnyAsync(u => u.rut == rutUsuarioActual && u.id_empresas.Any(em => em.rut == existente.id_empresa)))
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
                _context.telefonos.Add(new telefono
                {
                    numero = numeroNuevo,
                    id_usuario = idUsuario,
                    id_empresa = idEmpresa
                });
            }
        }

        return hayConflicto;
    }

    private async Task<direccion?> CrearDireccionSiValidaAsync(PerfilDireccionDto d, string prefijo, List<string> errores)
    {
        var calle = Vacio(d.calle);
        var pasaje = Vacio(d.pasaje);
        var descripcion = Vacio(d.descripcion);
        var sector = Vacio(d.sector);

        if (string.IsNullOrEmpty(calle)) errores.Add($"{prefijo}.calle: es obligatoria.");
        else if (calle.Length > 100) errores.Add($"{prefijo}.calle: máximo 100 caracteres.");

        if (d.numero is null or <= 0) errores.Add($"{prefijo}.numero: debe ser mayor a 0.");

        if (d.id_comuna is null) errores.Add($"{prefijo}.comuna: selecciona una comuna.");
        else if (!await _context.comunas.AnyAsync(c => c.id == d.id_comuna))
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

    // Arma el perfil que recibe el frontend (lecturas sin seguimiento: no modifican nada)
    private async Task<object?> ConstruirPerfil(string rut)
    {
        var u = await _context.usuarios.AsNoTracking()
            .Where(x => x.rut == rut)
            .Select(x => new { x.rut, x.nombre, x.fechanacimiento, x.fechacreacion, x.tipousuario, x.descuentos })
            .FirstOrDefaultAsync();

        if (u == null) return null;

        // Cuántas direcciones tiene registradas (se administran en "Mis direcciones")
        var cantidadDirecciones = await _context.usuarios.AsNoTracking()
            .Where(x => x.rut == rut)
            .SelectMany(x => x.id_direccions)
            .CountAsync();

        // Descuentos vigentes. Hoy existe "descuento5%": la BD guarda la fecha en que se asignó y dura 45 días.
        var descuentos = new List<object>();
        if (!string.IsNullOrWhiteSpace(u.descuentos))
        {
            try
            {
                using var doc = JsonDocument.Parse(u.descuentos);
                if (doc.RootElement.ValueKind == JsonValueKind.Object
                    && doc.RootElement.TryGetProperty("descuento5%", out var marca)
                    && marca.ValueKind == JsonValueKind.String
                    && DateOnly.TryParse(marca.GetString(), out var desde))
                {
                    var vence = desde.AddDays(45);
                    if (vence >= DateOnly.FromDateTime(DateTime.Today))
                    {
                        descuentos.Add(new
                        {
                            nombre = "Descuento 5%",
                            descripcion = "Por volver a comprar",
                            vence = vence.ToString("yyyy-MM-dd")
                        });
                    }
                }
            }
            catch (JsonException)
            {
                // Si el JSON de descuentos está mal formado, simplemente no se muestran
            }
        }

        var correo = await _context.correos.AsNoTracking()
            .Where(c => c.id_usuario == rut)
            .OrderBy(c => c.correo1)
            .Select(c => c.correo1)
            .FirstOrDefaultAsync();

        var numerosTelefono = await _context.telefonos.AsNoTracking()
            .Where(t => t.id_usuario == rut)
            .OrderBy(t => t.numero)
            .Select(t => t.numero)
            .ToListAsync();

        var direccion = await _context.usuarios.AsNoTracking()
            .Where(x => x.rut == rut)
            .SelectMany(x => x.id_direccions)
            .OrderBy(d => d.id)
            .Select(d => new
            {
                d.id,
                d.calle,
                d.numero,
                d.pasaje,
                d.descripcion,
                d.sector,
                d.id_comuna,
                comuna = d.id_comunaNavigation.nombre,
                provincia = d.id_comunaNavigation.id_provinciaNavigation.nombre,
                region = d.id_comunaNavigation.id_provinciaNavigation.id_regionNavigation.nombre
            })
            .FirstOrDefaultAsync();

        var empresasDb = await _context.usuarios.AsNoTracking()
            .Where(x => x.rut == rut)
            .SelectMany(x => x.id_empresas)
            .OrderBy(e => e.rut)
            .Select(e => new { e.rut, e.nombre, e.giro, e.paginaweb })
            .ToListAsync();

        // Dirección del local y teléfonos de cada empresa: registrar5 + telefono
        var rutsEmpresas = empresasDb.Select(e => e.rut).ToList();
        var telefonosPorEmpresa = rutsEmpresas.Count == 0
            ? new Dictionary<string, List<string>>()
            : (await _context.telefonos.AsNoTracking()
                .Where(t => t.id_empresa != null && rutsEmpresas.Contains(t.id_empresa))
                .OrderBy(t => t.numero)
                .Select(t => new { t.id_empresa, t.numero })
                .ToListAsync())
            .GroupBy(t => t.id_empresa!)
            .ToDictionary(g => g.Key, g => g.Select(x => x.numero.ToString()).ToList());

        var empresasConLocal = new List<object>();
        foreach (var emp in empresasDb)
        {
            string? dirLocal = null;
            var local = await _context.empresas.AsNoTracking()
                .Where(e => e.rut == emp.rut)
                .SelectMany(e => e.id_direccions)
                .OrderBy(d => d.id)
                .Select(d => new
                {
                    d.calle,
                    d.numero,
                    d.pasaje,
                    d.descripcion,
                    d.sector,
                    d.id_comuna,
                    comuna = d.id_comunaNavigation.nombre,
                    provincia = d.id_comunaNavigation.id_provinciaNavigation.nombre,
                    region = d.id_comunaNavigation.id_provinciaNavigation.id_regionNavigation.nombre
                })
                .FirstOrDefaultAsync();

            if (local != null)
                dirLocal = $"{local.calle} {local.numero}, {local.comuna}, {local.region}";

            empresasConLocal.Add(new
            {
                emp.rut,
                emp.nombre,
                emp.giro,
                emp.paginaweb,
                direccionlocal = dirLocal,
                direccion = local,
                telefonos = telefonosPorEmpresa.GetValueOrDefault(emp.rut) ?? new List<string>()
            });
        }

        // empresa: primera empresa (compatibilidad con frontend existente)
        // empresas: lista completa de todas las empresas del vendedor
        var empresaPrincipal = empresasConLocal.Count > 0 ? empresasConLocal[0] : null;

        return new
        {
            u.rut,
            u.nombre,
            u.fechanacimiento,
            fechacreacion = u.fechacreacion.ToString("yyyy-MM-dd"),
            u.tipousuario,
            cantidadDirecciones,
            descuentos,
            correo,
            telefonos = numerosTelefono.Select(n => n.ToString()).ToList(),
            direccion,
            empresa = empresaPrincipal,
            empresas = empresasConLocal
        };
    }
}