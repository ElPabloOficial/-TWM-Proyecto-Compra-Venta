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
[Authorize] // Todo el carrito requiere login
public class CarritoController : ControllerBase
{
    private readonly AppDbContext _context;

    public CarritoController(AppDbContext context)
    {
        _context = context;
    }

    // Misma regla de precios que VentasController: precio base del JSON menos oferta vigente.
    private static int PrecioProducto(producto p)
    {
        decimal precio = 0;
        if (!string.IsNullOrWhiteSpace(p.caracteristicas))
        {
            try
            {
                using var json = JsonDocument.Parse(p.caracteristicas);
                if (json.RootElement.ValueKind == JsonValueKind.Object
                    && json.RootElement.TryGetProperty("precio", out var elemento)
                    && elemento.TryGetDecimal(out var valor))
                {
                    precio = valor;
                }
            }
            catch (JsonException) { }
        }

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var oferta = p.id_ofertaNavigation;
        var vigente = oferta != null
            && oferta.estado == true
            && (p.fechainicio == null || p.fechainicio <= hoy)
            && (p.fechafin == null || hoy <= p.fechafin);

        if (vigente)
            precio *= 1 - (decimal)oferta!.preciooferta;

        return (int)Math.Round(precio, MidpointRounding.AwayFromZero);
    }

    // El precio real de un servicio vive en la tabla Valorar (no en el JSON caracteristicas), menos oferta vigente.
    private async Task<int> PrecioServicioAsync(servicio s)
    {
        var vendedor = s.ofrecer2s.FirstOrDefault()?.id_usuario;
        int? precioVendedor = null;

        if (!string.IsNullOrEmpty(vendedor))
        {
            precioVendedor = await _context.valorars
                .AsNoTracking()
                .Where(v => v.id_servicio == s.id && v.id_usuario == vendedor)
                .Select(v => (int?)v.precio)
                .FirstOrDefaultAsync();
        }

        decimal precio = precioVendedor ?? await _context.valorars
            .AsNoTracking()
            .Where(v => v.id_servicio == s.id)
            .Select(v => (int?)v.precio)
            .FirstOrDefaultAsync() ?? 0;

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var oferta = s.id_ofertaNavigation;
        var vigente = oferta != null
            && oferta.estado == true
            && (s.fechainicio == null || s.fechainicio <= hoy)
            && (s.fechafin == null || hoy <= s.fechafin);

        if (vigente)
            precio *= 1 - (decimal)oferta!.preciooferta;

        return (int)Math.Round(precio, MidpointRounding.AwayFromZero);
    }

    // GET: api/carrito (Ver mi carrito)
    [HttpGet]
    public async Task<IActionResult> GetMiCarrito()
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var productosCarrito = await _context.crear3s
                .Where(c => c.id_usuario == rut)
                .Include(c => c.id_productoNavigation)
                .Select(c => new {
                    id_carrito = c.id_carrito,
                    tipo = "producto",
                    id_item = c.id_producto,
                    nombre = c.id_productoNavigation.nombre,
                    cantidad = c.cantidad,
                    total = c.total
                }).ToListAsync();

            var serviciosCarrito = await _context.crear4s
                .Where(c => c.id_usuario == rut)
                .Include(c => c.id_servicioNavigation)
                .Select(c => new {
                    id_carrito = c.id_carrito,
                    tipo = "servicio",
                    id_item = c.id_servicio,
                    nombre = c.id_servicioNavigation.nombre,
                    cantidad = c.cantidad,
                    total = c.total
                }).ToListAsync();

            return Ok(new { 
                success = true, 
                message = "Carrito obtenido.", 
                data = new { productos = productosCarrito, servicios = serviciosCarrito }, 
                errors = (object?)null 
            });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // POST: api/carrito/agregar
    [HttpPost("agregar")]
    public async Task<IActionResult> AgregarAlCarrito([FromBody] AgregarCarritoDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            if (dto.cantidad <= 0)
                return BadRequest(new { success = false, message = "La cantidad debe ser mayor a 0." });

            // No se puede agregar más de lo que hay en stock (contando lo que ya está en el carrito)
            if (dto.tipo.ToLower() == "producto")
            {
                var stock = await _context.almacenars
                    .Where(a => a.id_producto == dto.id_item)
                    .SumAsync(a => (int?)a.stockactual) ?? 0;

                var enCarrito = await _context.crear3s
                    .Where(c => c.id_usuario == rut && c.id_producto == dto.id_item)
                    .SumAsync(c => (int?)c.cantidad) ?? 0;

                if (enCarrito + dto.cantidad > stock)
                {
                    var mensaje = stock <= 0
                        ? "Este producto no tiene stock disponible."
                        : enCarrito > 0
                            ? $"Ya tienes {enCarrito} en el carrito y solo hay {stock} unidad(es) disponibles."
                            : $"Solo hay {stock} unidad(es) disponibles.";
                    return BadRequest(new { success = false, message = mensaje });
                }
            }

            var carritoExistente = await _context.carritocompras
                .FirstOrDefaultAsync(c => c.crear3s.Any(x => x.id_usuario == rut) || c.crear4s.Any(x => x.id_usuario == rut));

            int idCarrito;

            if (carritoExistente == null)
            {
                var nuevoCarrito = new carritocompra
                {
                    estado = "Activo",
                    ultimaactualizacion = DateTime.Today
                };
                _context.carritocompras.Add(nuevoCarrito);
                await _context.SaveChangesAsync(); 
                idCarrito = nuevoCarrito.id;
            }
            else
            {
                idCarrito = carritoExistente.id;
            }

            var tipo = (dto.tipo ?? "").Trim().ToLowerInvariant();
            if (tipo == "producto")
            {
                var producto = await _context.productos
                    .Include(p => p.id_ofertaNavigation)
                    .FirstOrDefaultAsync(p => p.id == dto.id_item);
                if (producto == null) return NotFound(new { success = false, message = "Producto no encontrado" });

                if (VisibilidadProducto.EstaOculto(producto.caracteristicas))
                    return BadRequest(new { success = false, message = "Este producto no está disponible por ahora." });

                var precioUnitario = PrecioProducto(producto);
                var existente = await _context.crear3s.FirstOrDefaultAsync(c => c.id_carrito == idCarrito && c.id_producto == dto.id_item);
                if (existente != null)
                {
                    existente.cantidad += dto.cantidad;
                    existente.total = precioUnitario * existente.cantidad;
                }
                else
                {
                    var nuevoItem = new crear3
                    {
                        id_carrito = idCarrito,
                        id_producto = dto.id_item,
                        id_usuario = rut,
                        cantidad = dto.cantidad,
                        total = precioUnitario * dto.cantidad
                    };
                    _context.crear3s.Add(nuevoItem);
                }
            }
            else if (tipo == "servicio")
            {
                var servicio = await _context.servicios
                    .Include(s => s.id_ofertaNavigation)
                    .Include(s => s.ofrecer2s)
                    .FirstOrDefaultAsync(s => s.id == dto.id_item);
                if (servicio == null) return NotFound(new { success = false, message = "Servicio no encontrado" });

                if (VisibilidadProducto.EstaOculto(servicio.caracteristicas))
                    return BadRequest(new { success = false, message = "Este servicio no está disponible por ahora." });

                var precioUnitario = await PrecioServicioAsync(servicio);
                var existente = await _context.crear4s.FirstOrDefaultAsync(c => c.id_carrito == idCarrito && c.id_servicio == dto.id_item);
                if (existente != null)
                {
                    existente.cantidad += dto.cantidad;
                    existente.total = precioUnitario * existente.cantidad;
                }
                else
                {
                    var nuevoItem = new crear4
                    {
                        id_carrito = idCarrito,
                        id_servicio = dto.id_item,
                        id_usuario = rut,
                        cantidad = dto.cantidad,
                        total = precioUnitario * dto.cantidad
                    };
                    _context.crear4s.Add(nuevoItem);
                }
            }
            else
            {
                return BadRequest(new { success = false, message = "Tipo inválido. Use 'producto' o 'servicio'." });
            }

            if (carritoExistente != null)
                carritoExistente.ultimaactualizacion = DateTime.Today;

            await _context.SaveChangesAsync();
            return Ok(new { success = true, message = "Item agregado al carrito.", data = new { id_carrito = idCarrito }, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/carrito/actualizar (Actualizar cantidad)
    [HttpPut("actualizar")]
    public async Task<IActionResult> ActualizarCantidad([FromBody] ActualizarCarritoDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut)) return Unauthorized();
            if (dto.cantidad <= 0) return BadRequest(new { success = false, message = "La cantidad debe ser mayor a 0." });

            var tipo = (dto.tipo ?? "").Trim().ToLowerInvariant();
            if (tipo == "producto")
            {
                var item = await _context.crear3s
                    .Include(c => c.id_carritoNavigation)
                    .Include(c => c.id_productoNavigation).ThenInclude(p => p.id_ofertaNavigation)
                    .FirstOrDefaultAsync(c => c.id_usuario == rut && c.id_producto == dto.id_item);

                if (item == null) return NotFound(new { success = false, message = "Producto no está en el carrito." });

                if (VisibilidadProducto.EstaOculto(item.id_productoNavigation.caracteristicas))
                    return BadRequest(new { success = false, message = "Este producto no está disponible por ahora." });

                var stock = await _context.almacenars
                    .Where(a => a.id_producto == dto.id_item)
                    .SumAsync(a => (int?)a.stockactual) ?? 0;

                if (dto.cantidad > stock)
                    return BadRequest(new { success = false, message = $"Solo hay {stock} unidad(es) disponibles." });

                item.cantidad = dto.cantidad;
                item.total = PrecioProducto(item.id_productoNavigation) * dto.cantidad;
                item.id_carritoNavigation.ultimaactualizacion = DateTime.Today;
            }
            else if (tipo == "servicio")
            {
                var item = await _context.crear4s
                    .Include(c => c.id_carritoNavigation)
                    .Include(c => c.id_servicioNavigation).ThenInclude(s => s.id_ofertaNavigation)
                    .Include(c => c.id_servicioNavigation).ThenInclude(s => s.ofrecer2s)
                    .FirstOrDefaultAsync(c => c.id_usuario == rut && c.id_servicio == dto.id_item);

                if (item == null) return NotFound(new { success = false, message = "Servicio no está en el carrito." });

                if (VisibilidadProducto.EstaOculto(item.id_servicioNavigation.caracteristicas))
                    return BadRequest(new { success = false, message = "Este servicio no está disponible por ahora." });

                item.cantidad = dto.cantidad;
                item.total = await PrecioServicioAsync(item.id_servicioNavigation) * dto.cantidad;
                item.id_carritoNavigation.ultimaactualizacion = DateTime.Today;
            }
            else
            {
                return BadRequest(new { success = false, message = "Tipo inválido. Use 'producto' o 'servicio'." });
            }

            await _context.SaveChangesAsync();
            return Ok(new { success = true, message = "Cantidad actualizada.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // DELETE: api/carrito/eliminar/{tipo}/{idItem}
    [HttpDelete("eliminar/{tipo}/{idItem}")]
    public async Task<IActionResult> EliminarDelCarrito(string tipo, int idItem)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut)) return Unauthorized();

            if (tipo.ToLower() == "producto")
            {
                var item = await _context.crear3s.FirstOrDefaultAsync(c => c.id_usuario == rut && c.id_producto == idItem);
                if (item != null) _context.crear3s.Remove(item);
            }
            else if (tipo.ToLower() == "servicio")
            {
                var item = await _context.crear4s.FirstOrDefaultAsync(c => c.id_usuario == rut && c.id_servicio == idItem);
                if (item != null) _context.crear4s.Remove(item);
            }

            await _context.SaveChangesAsync();
            return Ok(new { success = true, message = "Ítem eliminado del carrito.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
}