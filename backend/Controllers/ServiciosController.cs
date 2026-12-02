using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;
using backend.DTOs;
using backend.Models;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ServiciosController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public ServiciosController(AppDbContext context, IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    // POST: api/servicios/imagen (Requiere Auth - Vendedor/Admin)
    [HttpPost("imagen")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> SubirImagen([FromForm] IFormFile? imagen)
    {
        try
        {
            var (ruta, error) = await ControllerExtensions.GuardarImagenAsync(imagen, _environment, "servicios");
            if (error != null)
                return BadRequest(new { success = false, message = error, data = (object?)null, errors = new[] { error } });

            return Ok(new { success = true, message = "Imagen subida.", data = new { ruta }, errors = (object?)null });
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/servicios (Público)
    [HttpGet]
    public async Task<IActionResult> GetServicios()
    {
        try
        {
            var serviciosDb = (await _context.servicios
                .Include(s => s.id_categoria)
                .Include(s => s.ofrecer2s)
                .ToListAsync())
                .Where(s => !VisibilidadProducto.EstaOculto(s.caracteristicas))
                .ToList();

            // Obtener los precios de todos los servicios
            var idsServicios = serviciosDb
                .Select(s => s.id)
                .ToList();

            var preciosDb = await _context.valorars
                .Where(v => idsServicios.Contains(v.id_servicio))
                .Select(v => new
                {
                    v.id_servicio,
                    v.id_usuario,
                    v.precio
                })
                .ToListAsync();

            var servicios = serviciosDb.Select(s =>
            {
                var oferta = s.ofrecer2s.FirstOrDefault();

                // Buscar el precio correspondiente al vendedor seleccionado
                int? precio = oferta == null
                    ? null
                    : preciosDb
                        .Where(v =>
                            v.id_servicio == s.id &&
                            v.id_usuario == oferta.id_usuario)
                        .Select(v => (int?)v.precio)
                        .FirstOrDefault();

                JsonElement caracteristicasJson;

                try
                {
                    caracteristicasJson = JsonDocument
                        .Parse(s.caracteristicas ?? "{}")
                        .RootElement
                        .Clone();
                }
                catch
                {
                    caracteristicasJson = JsonDocument
                        .Parse("{}")
                        .RootElement
                        .Clone();
                }

                return new ServicioDto
                {
                    id = s.id,
                    nombre = s.nombre,
                    restriccionedad = s.restriccionedad,
                    duracion = s.duracion,
                    caracteristicas = caracteristicasJson,
                    imagen = s.rutaimagen,
                    rut_vendedor = oferta != null ? oferta.id_usuario : null,
                    precio = precio,
                    categorias = s.id_categoria.Select(c => c.id).ToList()
                };
            }).ToList();

            return Ok(new
            {
                success = true,
                message = "Servicios obtenidos.",
                data = servicios,
                errors = (object?)null
            });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }


    // GET: api/servicios/{id} (Público - Detalle)
    [HttpGet("{id}")]
    public async Task<IActionResult> GetServicio(int id)
    {
        try
        {
            var servicio = await _context.servicios
                .Include(s => s.id_categoria)
                .Include(s => s.ofrecer2s)
                    .ThenInclude(o => o.id_usuarioNavigation)
                .FirstOrDefaultAsync(s => s.id == id);

            if (servicio == null || VisibilidadProducto.EstaEliminado(servicio.caracteristicas))
            {
                return NotFound(new
                {
                    success = false,
                    message = "Servicio no encontrado.",
                    data = (object?)null,
                    errors = (object?)null
                });
            }

            var vendedor = servicio.ofrecer2s.FirstOrDefault();

            int? precio = null;
        
            if (vendedor != null)
            {
                precio = await _context.valorars
                    .Where(v => v.id_servicio == id && v.id_usuario == vendedor.id_usuario)
                    .Select(v => (int?)v.precio)
                    .FirstOrDefaultAsync();
            }

            JsonElement caracteristicasJson;

            try
            {
                caracteristicasJson = JsonDocument
                    .Parse(servicio.caracteristicas ?? "{}")
                    .RootElement
                    .Clone();
            }
            catch
            {
                caracteristicasJson = JsonDocument
                    .Parse("{}")
                    .RootElement
                    .Clone();
            }

            var resultado = new
            {
                id = servicio.id,
                nombre = servicio.nombre,
                restriccionedad = servicio.restriccionedad,
                duracion = servicio.duracion,
                caracteristicas = caracteristicasJson,
                imagen = servicio.rutaimagen,
                categorias = servicio.id_categoria.Select(c => new
                {
                    c.id,
                    c.nombre
                }),
                vendedor = vendedor != null
                    ? new
                    {
                        rut = vendedor.id_usuario,
                        nombre = vendedor.id_usuarioNavigation.nombre
                    }
                    : null
            };


            return Ok(new
            {
                success = true,
                message = "Servicio obtenido correctamente.",
                data = new
                {
                    id = servicio.id,
                    nombre = servicio.nombre,
                    restriccionedad = servicio.restriccionedad,
                    duracion = servicio.duracion,
                    caracteristicas = servicio.caracteristicas,
                    imagen = servicio.rutaimagen,
                    precio = precio,

                    categorias = servicio.id_categoria.Select(c => new
                    {
                        id = c.id,
                        nombre = c.nombre
                    }),

                    vendedor = vendedor == null ? null : new
                    {
                        rut = vendedor.id_usuarioNavigation.rut,
                        nombre = vendedor.id_usuarioNavigation.nombre
                    }
                }
            });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/servicios/mis-servicios
    [HttpGet("mis-servicios")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> GetMisServicios()
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var servicios = (await _context.ofrecer2s
                .Where(o => o.id_usuario == rut)
                .Select(o => new
                {
                    id = o.id_servicio,
                    nombre = o.id_servicioNavigation.nombre,
                    restriccionedad = o.id_servicioNavigation.restriccionedad,
                    duracion = o.id_servicioNavigation.duracion,
                    caracteristicas = o.id_servicioNavigation.caracteristicas,
                    imagen = o.id_servicioNavigation.rutaimagen,
                    categorias = o.id_servicioNavigation.id_categoria.Select(c => c.id).ToList(),

                    precio = o.id_servicioNavigation.valorars
                        .Where(v => v.id_usuario == rut)
                        .Select(v => (int?)v.precio)
                        .FirstOrDefault(),

                    id_oferta = o.id_servicioNavigation.id_oferta,
                    preciooferta = o.id_servicioNavigation.id_ofertaNavigation != null
                        ? (decimal?)o.id_servicioNavigation.id_ofertaNavigation.preciooferta
                        : null,
                    ofertaactiva = o.id_servicioNavigation.id_ofertaNavigation != null
                        ? o.id_servicioNavigation.id_ofertaNavigation.estado
                        : null,
                    fechainicio = o.id_servicioNavigation.fechainicio,
                    fechafin = o.id_servicioNavigation.fechafin
                })
                .ToListAsync())
                .Where(s => !VisibilidadProducto.EstaEliminado(s.caracteristicas))
                .ToList();

            return Ok(new { success = true, message = "Mis servicios obtenidos.", data = servicios, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    private static string CaracteristicasComoTexto(JsonElement caracteristicas) =>
        caracteristicas.ValueKind == JsonValueKind.Undefined ? "{}" : caracteristicas.GetRawText();


    // POST: api/servicios (Requiere Auth - Vendedor)
    [HttpPost]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> CreateServicio([FromBody] ServicioCreateDto dto)
    {
        try
        {
            var rutVendedor = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rutVendedor))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            if (dto.duracion == TimeOnly.MinValue)
                return BadRequest(new { success = false, message = "La duración debe ser mayor a 0.", errors = new[] { "duracion: inválida." } });

            var categoriaExiste = await _context.categoria.FindAsync(dto.id_categoria);
            if (categoriaExiste == null)
                return BadRequest(new { success = false, message = "La categoría no existe.", errors = new[] { "id_categoria: inválido." } });

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var nuevoServicio = new servicio
                {
                    nombre = dto.nombre,
                    restriccionedad = dto.restriccionedad,
                    duracion = dto.duracion,
                    caracteristicas = CaracteristicasComoTexto(dto.caracteristicas),
                    rutaimagen = dto.imagen
                };

                nuevoServicio.id_categoria.Add(categoriaExiste);

                _context.servicios.Add(nuevoServicio);
                await _context.SaveChangesAsync();

                _context.ofrecer2s.Add(new ofrecer2
                {
                    id_usuario = rutVendedor,
                    id_servicio = nuevoServicio.id,
                    tipobien = "Servicio"
                });

                // El trigger de ventas lee el precio de Valorar
                _context.valorars.Add(new valorar
                {
                    id_servicio = nuevoServicio.id,
                    id_usuario = rutVendedor,
                    precio = dto.precio
                });

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return StatusCode(201, new { success = true, message = "Servicio creado exitosamente.", data = new { id = nuevoServicio.id }, errors = (object?)null });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return StatusCode(500, new { success = false, message = "Error interno al crear el servicio.", errors = new[] { ex.InnerException?.Message ?? ex.Message } });
            }
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/servicios/{id}
    [HttpPut("{id}")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> UpdateServicio(int id, [FromBody] ServicioCreateDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var servicio = await _context.servicios
                .Include(s => s.ofrecer2s)
                .FirstOrDefaultAsync(s => s.id == id);

            if (servicio == null || VisibilidadProducto.EstaEliminado(servicio.caracteristicas))
                return NotFound(new { success = false, message = "Servicio no encontrado." });
            if (!servicio.ofrecer2s.Any(o => o.id_usuario == rut))
                return Forbid();

            if (dto.duracion == TimeOnly.MinValue)
                return BadRequest(new { success = false, message = "La duración debe ser mayor a 0.", errors = new[] { "duracion: inválida." } });

            if (!await _context.categoria.AnyAsync(c => c.id == dto.id_categoria))
                return BadRequest(new { success = false, message = "La categoría no existe.", errors = new[] { "id_categoria: inválido." } });

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                servicio.nombre = dto.nombre;
                servicio.restriccionedad = dto.restriccionedad;
                servicio.duracion = dto.duracion;
                servicio.caracteristicas = CaracteristicasComoTexto(dto.caracteristicas);
                servicio.rutaimagen = dto.imagen;

                var valoracion = await _context.valorars
                    .FirstOrDefaultAsync(v => v.id_servicio == id && v.id_usuario == rut);
                if (valoracion == null)
                    _context.valorars.Add(new valorar { id_servicio = id, id_usuario = rut, precio = dto.precio });
                else
                    valoracion.precio = dto.precio;

                await _context.SaveChangesAsync();

                // pertenecer2 no tiene DbSet
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM pertenecer2 WHERE id_servicio = {0}", id);
                await _context.Database.ExecuteSqlRawAsync("INSERT INTO pertenecer2 (id_servicio, id_categoria) VALUES ({0}, {1})", id, dto.id_categoria);

                await transaction.CommitAsync();

                return Ok(new { success = true, message = "Servicio actualizado.", data = (object?)null, errors = (object?)null });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return StatusCode(500, new { success = false, message = "Error interno al actualizar el servicio.", errors = new[] { ex.InnerException?.Message ?? ex.Message } });
            }
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // DELETE: api/servicios/{id}
    [HttpDelete("{id}")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> DeleteServicio(int id)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var servicio = await _context.servicios
                .Include(s => s.ofrecer2s)
                .FirstOrDefaultAsync(s => s.id == id);

            if (servicio == null || VisibilidadProducto.EstaEliminado(servicio.caracteristicas))
                return NotFound(new { success = false, message = "Servicio no encontrado." });
            if (!servicio.ofrecer2s.Any(o => o.id_usuario == rut))
                return Forbid();

            var tieneHistorial =
                await _context.generar4s.AnyAsync(g => g.id_servicio == id)
                || await _context.solicitar2s.AnyAsync(s => s.id_servicio == id);

            if (tieneHistorial)
            {
                servicio.caracteristicas = VisibilidadProducto.MarcarEliminado(servicio.caracteristicas);
                servicio.id_oferta = null;
                servicio.fechainicio = null;
                servicio.fechafin = null;

                var carritos = await _context.crear4s.Where(c => c.id_servicio == id).ToListAsync();
                _context.crear4s.RemoveRange(carritos);

                var favoritos = await _context.crear2s.Where(c => c.id_servicio == id).ToListAsync();
                _context.crear2s.RemoveRange(favoritos);

                await _context.SaveChangesAsync();
                return Ok(new { success = true, message = "Servicio eliminado.", data = (object?)null, errors = (object?)null });
            }

            try
            {
                _context.servicios.Remove(servicio);
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return Conflict(new { success = false, message = "No se puede eliminar: el servicio ya tiene ventas o cotizaciones asociadas." });
            }

            return Ok(new { success = true, message = "Servicio eliminado.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
}
 