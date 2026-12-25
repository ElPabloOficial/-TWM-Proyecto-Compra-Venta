using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using backend.DTOs;
using backend.Models;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OfertasController : ControllerBase
{
    private readonly AppDbContext _context;

    public OfertasController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/ofertas (Público)
    [HttpGet]
    public async Task<IActionResult> GetOfertas()
    {
        try
        {
            var ofertas = await _context.oferta
                .Where(o => o.estado == true)
                .Select(o => new
                {
                    id = o.id,
                    preciooferta = o.preciooferta,
                    productos = o.productos.Select(p => p.id).ToList(),
                    servicios = o.servicios.Select(s => s.id).ToList()
                })
                .ToListAsync();

            return Ok(new { success = true, message = "Ofertas obtenidas.", data = ofertas, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // POST: api/ofertas (Requiere Auth)
    [HttpPost]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> CrearOferta([FromBody] OfertaCreateDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });
    
            if (dto.preciooferta <= 0 || dto.preciooferta >= 1)
                return BadRequest(new { success = false, message = "El descuento de oferta debe ser mayor a 0 y menor a 1 (ej: 0.15 = 15% off)." });

            if (dto.id_producto.HasValue == dto.id_servicio.HasValue)
                return BadRequest(new { success = false, message = "Debe indicar únicamente id_producto o id_servicio." });

            // Asignar fechas por defecto si no vienen
            var hoy = DateOnly.FromDateTime(DateTime.Today);
            var fechaInicio = dto.fechainicio ?? hoy;
            var fechaFin = dto.fechafin ?? hoy.AddDays(30);

            // La BD exige FechaInicio >= 1995-01-01 y <= CURRENT_DATE
            if (fechaInicio < new DateOnly(1995, 1, 1) || fechaInicio > hoy)
                return BadRequest(new { success = false, message = "La fecha de inicio debe estar entre 1995-01-01 y hoy." });

            if (fechaFin <= fechaInicio)
                return BadRequest(new { success = false, message = "La fecha de fin debe ser posterior a la de inicio." });

            // Verificar existencia y propiedad ANTES de crear la oferta para no dejar ofertas huérfanas
            producto? producto = null;
            servicio? servicio = null;

            if (dto.id_producto.HasValue)
            {
                producto = await _context.productos
                    .Include(p => p.ofrecer1s)
                    .FirstOrDefaultAsync(p => p.id == dto.id_producto.Value);

                if (producto == null)
                    return NotFound(new { success = false, message = "Producto no encontrado." });

                if (!User.IsInRole("Administrador") && !producto.ofrecer1s.Any(o => o.id_usuario == rut))
                    return Forbid();
            }
            else
            {
                servicio = await _context.servicios
                    .Include(s => s.ofrecer2s)
                    .FirstOrDefaultAsync(s => s.id == dto.id_servicio!.Value);

                if (servicio == null)
                    return NotFound(new { success = false, message = "Servicio no encontrado." });

                if (!User.IsInRole("Administrador") && !servicio.ofrecer2s.Any(o => o.id_usuario == rut))
                    return Forbid();
            }

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var nuevaOferta = new ofertum
                {
                    preciooferta = dto.preciooferta,
                    estado = dto.estado
                };
                _context.oferta.Add(nuevaOferta);
                await _context.SaveChangesAsync();

                if (producto != null)
                {
                    producto.id_oferta = nuevaOferta.id;
                    producto.fechainicio = fechaInicio;
                    producto.fechafin = fechaFin;
                }
                else if (servicio != null)
                {
                    servicio.id_oferta = nuevaOferta.id;
                    servicio.fechainicio = fechaInicio;
                    servicio.fechafin = fechaFin;
                }

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return Ok(new { success = true, message = "Oferta creada.", data = new { id = nuevaOferta.id }, errors = (object?)null });
            }
            catch (Exception ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "P0001" } pg)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { success = false, message = pg.MessageText });
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // DELETE: api/ofertas/{id} (Desactivar oferta)
    [HttpDelete("{id}")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> DesactivarOferta(int id)
    {
        try
        {
            var ofertaDb = await _context.oferta.FindAsync(id);
            if (ofertaDb == null)
                return NotFound(new { success = false, message = "Oferta no encontrada." });

            ofertaDb.estado = false;
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Oferta desactivada.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
}