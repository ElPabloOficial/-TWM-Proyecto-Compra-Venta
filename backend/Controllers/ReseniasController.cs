using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using backend.DTOs;
using backend.Models;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReseniasController : ControllerBase
{
    private readonly AppDbContext _context;

    public ReseniasController(AppDbContext context)
    {
        _context = context;
    }

    // POST: api/resenias (Crea la reseña de un producto o servicio que el usuario ya compró)
    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CrearResenia([FromBody] ReseniaCreateDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new
                {
                    success = false,
                    message = "Usuario no autenticado."
                });

            if (dto.calificacion < 1 || dto.calificacion > 5)
                return BadRequest(new
                {
                    success = false,
                    message = "La calificación debe estar entre 1 y 5."
                });

            if (string.IsNullOrWhiteSpace(dto.tipo))
                return BadRequest(new
                {
                    success = false,
                    message = "Debe indicar el tipo de reseña."
                });

            var tipo = dto.tipo.Trim().ToLowerInvariant();
            if (tipo != "producto" && tipo != "servicio")
                return BadRequest(new
                {
                    success = false,
                    message = "Tipo inválido. Use 'producto' o 'servicio'."
                });

            var comentarioLimpio = string.IsNullOrWhiteSpace(dto.comentario) ? null : dto.comentario.Trim();
            if (comentarioLimpio != null && comentarioLimpio.Length > 200)
                return BadRequest(new
                {
                    success = false,
                    message = "El comentario no puede superar los 200 caracteres."
                });

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                // ==========================================
                // RESEÑA DE PRODUCTO
                // ==========================================
                if (tipo == "producto")
                {
                    // 1. Verificar que el producto exista
                    var productoExiste = await _context.productos
                        .AnyAsync(p => p.id == dto.id_item);

                    if (!productoExiste)
                    {
                        await transaction.RollbackAsync();

                        return NotFound(new
                        {
                            success = false,
                            message = "Producto no encontrado."
                        });
                    }

                    // 2. Verificar que el usuario haya comprado el producto (compra no cancelada/anulada)
                    var comproProducto = await _context.generar3s
                        .AnyAsync(g =>
                            g.id_producto == dto.id_item &&
                            g.id_ventaNavigation.id_cliente == rut &&
                            g.id_ventaNavigation.estado.ToLower() != "cancelado" &&
                            g.id_ventaNavigation.estado.ToLower() != "anulado"
                        );

                    if (!comproProducto)
                    {
                        await transaction.RollbackAsync();

                        return Forbid();
                    }

                    // 2b. Evitar reseñas duplicadas del mismo usuario sobre el mismo producto
                    var yaResenoProducto = await _context.escribir1s
                        .AnyAsync(e => e.id_producto == dto.id_item && e.id_usuario == rut);

                    if (yaResenoProducto)
                    {
                        await transaction.RollbackAsync();

                        return Conflict(new
                        {
                            success = false,
                            message = "Ya publicaste una reseña para este producto."
                        });
                    }

                    // 3. Crear la calificación
                    var nuevaCalificacion = new calificacion
                    {
                        calificacion1 = dto.calificacion,
                        comentario = comentarioLimpio,
                        fecha = DateTime.Now
                    };

                    _context.calificacions.Add(nuevaCalificacion);

                    await _context.SaveChangesAsync();

                    // 4. Vincular calificación con producto y usuario
                    var escribir1 = new escribir1
                    {
                        id_calificacion = nuevaCalificacion.id,
                        id_producto = dto.id_item,
                        id_usuario = rut
                    };

                    _context.escribir1s.Add(escribir1);

                    await _context.SaveChangesAsync();

                    await transaction.CommitAsync();

                    return Ok(new
                    {
                        success = true,
                        message = "Reseña creada exitosamente.",
                        data = new
                        {
                            id = nuevaCalificacion.id
                        },
                        errors = (object?)null
                    });
                }

                // ==========================================
                // RESEÑA DE SERVICIO
                // ==========================================
                if (tipo == "servicio")
                {
                    // 1. Verificar que el servicio exista
                    var servicioExiste = await _context.servicios
                        .AnyAsync(s => s.id == dto.id_item);

                    if (!servicioExiste)
                    {
                        await transaction.RollbackAsync();

                        return NotFound(new
                        {
                            success = false,
                            message = "Servicio no encontrado."
                        });
                    }

                    // 2. Verificar que el usuario haya comprado el servicio (compra no cancelada/anulada)
                    var comproServicio = await _context.generar4s
                        .AnyAsync(g =>
                            g.id_servicio == dto.id_item &&
                            g.id_ventaNavigation.id_cliente == rut &&
                            g.id_ventaNavigation.estado.ToLower() != "cancelado" &&
                            g.id_ventaNavigation.estado.ToLower() != "anulado"
                        );

                    if (!comproServicio)
                    {
                        await transaction.RollbackAsync();

                        return Forbid();
                    }

                    // 2b. Evitar reseñas duplicadas del mismo usuario sobre el mismo servicio
                    var yaResenoServicio = await _context.escribir2s
                        .AnyAsync(e => e.id_servicio == dto.id_item && e.id_usuario == rut);

                    if (yaResenoServicio)
                    {
                        await transaction.RollbackAsync();

                        return Conflict(new
                        {
                            success = false,
                            message = "Ya publicaste una reseña para este servicio."
                        });
                    }

                    // 3. Crear la calificación
                    var nuevaCalificacion = new calificacion
                    {
                        calificacion1 = dto.calificacion,
                        comentario = comentarioLimpio,
                        fecha = DateTime.Now
                    };

                    _context.calificacions.Add(nuevaCalificacion);

                    await _context.SaveChangesAsync();

                    // 4. Vincular calificación con servicio y usuario
                    var escribir2 = new escribir2
                    {
                        id_calificacion = nuevaCalificacion.id,
                        id_servicio = dto.id_item,
                        id_usuario = rut
                    };

                    _context.escribir2s.Add(escribir2);

                    await _context.SaveChangesAsync();

                    await transaction.CommitAsync();

                    return Ok(new
                    {
                        success = true,
                        message = "Reseña creada exitosamente.",
                        data = new
                        {
                            id = nuevaCalificacion.id
                        },
                        errors = (object?)null
                    });
                }

                await transaction.RollbackAsync();

                return BadRequest(new
                {
                    success = false,
                    message = "Tipo inválido. Use 'producto' o 'servicio'."
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();

                return StatusCode(500, new
                {
                    success = false,
                    message = "Error al crear la reseña.",
                    errors = new[] { ex.Message }
                });
            }
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/resenias/mias
    // Las reseñas (de productos y de servicios) que escribió el usuario con sesión iniciada.
    [HttpGet("mias")]
    [Authorize]
    public async Task<IActionResult> GetMisResenias()
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var deProductos = await _context.escribir1s
                .Where(e => e.id_usuario == rut)
                .Select(e => new
                {
                    id = e.id_calificacion,
                    tipo = "producto",
                    id_item = e.id_producto,
                    item = e.id_productoNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();

            var deServicios = await _context.escribir2s
                .Where(e => e.id_usuario == rut)
                .Select(e => new
                {
                    id = e.id_calificacion,
                    tipo = "servicio",
                    id_item = e.id_servicio,
                    item = e.id_servicioNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();

            var resenias = deProductos.Concat(deServicios)
                .OrderByDescending(r => r.fecha)
                .ToList();

            return Ok(new { success = true, message = "Reseñas obtenidas.", data = resenias, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/resenias/vendedor
    // Las reseñas que recibieron los productos y servicios del vendedor con sesión iniciada
    // (Ofrecer1 / Ofrecer2 dicen qué publicó cada vendedor). Solo se leen: no se guarda nada.
    [HttpGet("vendedor")]
    [Authorize(Roles = "Vendedor")]
    public async Task<IActionResult> GetReseniasDeMisPublicaciones()
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var misProductos = _context.ofrecer1s.Where(o => o.id_usuario == rut).Select(o => o.id_producto);
            var misServicios = _context.ofrecer2s.Where(o => o.id_usuario == rut).Select(o => o.id_servicio);

            var deProductos = await _context.escribir1s
                .AsNoTracking()
                .Where(e => misProductos.Contains(e.id_producto))
                .Select(e => new
                {
                    id = e.id_calificacion,
                    tipo = "producto",
                    item = e.id_productoNavigation.nombre,
                    cliente = e.id_usuarioNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();

            var deServicios = await _context.escribir2s
                .AsNoTracking()
                .Where(e => misServicios.Contains(e.id_servicio))
                .Select(e => new
                {
                    id = e.id_calificacion,
                    tipo = "servicio",
                    item = e.id_servicioNavigation.nombre,
                    cliente = e.id_usuarioNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();

            var resenias = deProductos.Concat(deServicios)
                .OrderByDescending(r => r.fecha)
                .ToList();

            return Ok(new { success = true, message = "Reseñas obtenidas.", data = resenias, errors = (object?)null });
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/resenias/producto/1 (Público)
    [HttpGet("producto/{idProducto}")]
    public async Task<IActionResult> GetReseniasProducto(int idProducto)
    {
        try
        {
            var resenias = await _context.escribir1s
                .Where(e => e.id_producto == idProducto)
                .Include(e => e.id_calificacionNavigation)
                .Include(e => e.id_usuarioNavigation)
                .Select(e => new
                {
                    id = e.id_calificacion,
                    usuario = e.id_usuarioNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();

            return Ok(new { success = true, message = "Reseñas obtenidas.", data = resenias, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/resenias/servicio/1 (Público)
    [HttpGet("servicio/{idServicio}")]
    public async Task<IActionResult> GetReseniasServicio(int idServicio)
    {
        try
        {
            var resenias = await _context.escribir2s
                .Where(e => e.id_servicio == idServicio)
                .Include(e => e.id_calificacionNavigation)
                .Include(e => e.id_usuarioNavigation)
                .Select(e => new
                {
                    id = e.id_calificacion,
                    usuario = e.id_usuarioNavigation.nombre,
                    calificacion = e.id_calificacionNavigation.calificacion1,
                    comentario = e.id_calificacionNavigation.comentario,
                    fecha = e.id_calificacionNavigation.fecha
                })
                .ToListAsync();
    
            return Ok(new
            {
                success = true,
                message = "Reseñas obtenidas.",
                data = resenias,
                errors = (object?)null
            });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
    }