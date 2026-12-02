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
public class ProductosController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public ProductosController(AppDbContext context, IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    // POST: api/productos/imagen (Requiere Auth - Vendedor/Admin)
    [HttpPost("imagen")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> SubirImagen([FromForm] IFormFile? imagen)
    {
        try
        {
            var (ruta, error) = await ControllerExtensions.GuardarImagenAsync(imagen, _environment, "productos");
            if (error != null)
                return BadRequest(new { success = false, message = error, data = (object?)null, errors = new[] { error } });

            return Ok(new { success = true, message = "Imagen subida.", data = new { ruta }, errors = (object?)null });
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Una ruta del computador de quien sube la imagen ("file:///C:/..." o "C:\...") no sirve para los demás
    // usuarios: el navegador la bloquea. La imagen debe ser una ruta del servidor o una URL http(s).
    private static bool EsRutaLocal(string? ruta) =>
        !string.IsNullOrWhiteSpace(ruta)
        && System.Text.RegularExpressions.Regex.IsMatch(ruta.Trim(), @"^(file:|[a-zA-Z]:[\\/]|\\\\)", System.Text.RegularExpressions.RegexOptions.IgnoreCase);

    private static string? ExtraerTextoJson(JsonElement root, string propiedad)
    {
        if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty(propiedad, out var prop))
            return null;
        return prop.ValueKind switch
        {
            JsonValueKind.String => string.IsNullOrWhiteSpace(prop.GetString()) ? null : prop.GetString()!.Trim(),
            JsonValueKind.Number => prop.GetRawText(),
            _ => null
        };
    }

    // GET: api/productos (Público)
    [HttpGet]
    public async Task<IActionResult> GetProductos()
    {
        try
        {
            var productosDb = await _context.productos
                .Include(p => p.id_categoria)
                .Include(p => p.ofrecer1s)
                .ToListAsync();

            // Los productos ocultos no aparecen en el listado público. La visibilidad la mantienen los triggers de la BD.
            productosDb = productosDb.Where(p => !VisibilidadProducto.EstaOculto(p.caracteristicas)).ToList();

            var productos = productosDb.Select(p => {
                var oferta = p.ofrecer1s.FirstOrDefault();
            
                // Manejo seguro del JSON
                JsonElement caracteristicasJson;
                try { caracteristicasJson = JsonDocument.Parse(p.caracteristicas ?? "{}").RootElement; }
                catch { caracteristicasJson = JsonDocument.Parse("{}").RootElement; }

                return new ProductoDto
                {
                    id = p.id,
                    nombre = p.nombre,
                    restriccionedad = p.restriccionedad,
                    caracteristicas = caracteristicasJson,
                    imagen = p.rutaimagen,
                    rut_vendedor = oferta != null ? oferta.id_usuario : null,
                    categorias = p.id_categoria.Select(c => c.id).ToList()
                };
            }).ToList();

            return Ok(new { success = true, message = "Productos obtenidos.", data = productos, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/productos/{id} (Público - Detalle)
    [HttpGet("{id}")]
    public async Task<IActionResult> GetProducto(int id)
    {
        try
        {
            var producto = await _context.productos
                .Include(p => p.id_categoria)
                .Include(p => p.ofrecer1s)
                    .ThenInclude(o => o.id_usuarioNavigation)
                .Include(p => p.id_ofertaNavigation)
                .Include(p => p.almacenars)
                    .ThenInclude(a => a.id_inventarioNavigation)
                .FirstOrDefaultAsync(p => p.id == id);

            if (producto == null || VisibilidadProducto.EstaEliminado(producto.caracteristicas))
                return NotFound(new { success = false, message = "Producto no encontrado.", data = (object?)null, errors = (object?)null });

            // Si el producto tiene varios vendedores en ofrecer1, priorizar al que tenga stock en su inventario
            var vendedor = producto.ofrecer1s
                .OrderByDescending(o => producto.almacenars
                    .Where(a => a.id_inventarioNavigation.id_usuario == o.id_usuario)
                    .Sum(a => a.stockactual))
                .ThenBy(o => o.id_usuario)
                .FirstOrDefault();

            // Un producto oculto solo lo puede abrir su vendedor o un administrador; para el resto no existe
            if (VisibilidadProducto.EstaOculto(producto.caracteristicas))
            {
                var rutActual = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var esDueno = rutActual != null && producto.ofrecer1s.Any(o => o.id_usuario == rutActual);

                if (!esDueno && !User.IsInRole("Administrador"))
                    return NotFound(new { success = false, message = "Producto no encontrado.", data = (object?)null, errors = (object?)null });
            }

            // El stock real vive en la tabla "almacenar" (inventario del vendedor), no en "caracteristicas".
            var stockVendedor = vendedor == null
                ? producto.almacenars.Sum(a => a.stockactual)
                : producto.almacenars
                    .Where(a => a.id_inventarioNavigation.id_usuario == vendedor.id_usuario)
                    .Sum(a => a.stockactual);

            JsonElement caracteristicasJson;
            try { caracteristicasJson = JsonDocument.Parse(producto.caracteristicas ?? "{}").RootElement; }
            catch { caracteristicasJson = JsonDocument.Parse("{}").RootElement; }

            // La oferta guarda el DESCUENTO (0.15 = 15 %), no un precio. Solo cuenta si está activa y vigente hoy.
            // "precio_oferta" es el precio final ya con el descuento aplicado (null si no hay oferta vigente).
            var hoy = DateOnly.FromDateTime(DateTime.Today);
            var oferta = producto.id_ofertaNavigation;
            var ofertaVigente = oferta != null
                && oferta.estado == true
                && (producto.fechainicio == null || producto.fechainicio <= hoy)
                && (producto.fechafin == null || hoy <= producto.fechafin);

            int? precioOferta = null;
            if (ofertaVigente
                && caracteristicasJson.ValueKind == JsonValueKind.Object
                && caracteristicasJson.TryGetProperty("precio", out var precioJson)
                && precioJson.ValueKind == JsonValueKind.Number
                && precioJson.TryGetDecimal(out var precioBase))
            {
                precioOferta = (int)Math.Round(precioBase * (1 - oferta!.preciooferta), MidpointRounding.AwayFromZero);
            }

            // Variantes: productos visibles del mismo vendedor que comparten "grupo" (en Caracteristicas) o el mismo Nombre
            var grupoActual = ExtraerTextoJson(caracteristicasJson, "grupo");
            var variantes = new List<object>();
            if (vendedor != null)
            {
                var candidatos = await _context.productos
                    .AsNoTracking()
                    .Where(p => p.ofrecer1s.Any(o => o.id_usuario == vendedor.id_usuario))
                    .Include(p => p.almacenars)
                        .ThenInclude(a => a.id_inventarioNavigation)
                    .OrderBy(p => p.id)
                    .ToListAsync();

                var listaVariantes = new List<object>();
                foreach (var c in candidatos)
                {
                    if (VisibilidadProducto.EstaOculto(c.caracteristicas)) continue;

                    JsonElement cJson;
                    try { cJson = JsonDocument.Parse(c.caracteristicas ?? "{}").RootElement; }
                    catch { cJson = JsonDocument.Parse("{}").RootElement; }

                    var grupoC = ExtraerTextoJson(cJson, "grupo");
                    var mismoGrupo = !string.IsNullOrEmpty(grupoActual)
                        ? string.Equals(grupoC, grupoActual, StringComparison.OrdinalIgnoreCase)
                        : string.Equals(c.nombre.Trim(), producto.nombre.Trim(), StringComparison.OrdinalIgnoreCase);

                    if (!mismoGrupo) continue;

                    var colorC = ExtraerTextoJson(cJson, "color");
                    var tallaC = ExtraerTextoJson(cJson, "talla");
                    if (string.IsNullOrEmpty(colorC) && string.IsNullOrEmpty(tallaC) && c.id != producto.id) continue;

                    var stockC = c.almacenars
                        .Where(a => a.id_inventarioNavigation.id_usuario == vendedor.id_usuario)
                        .Sum(a => a.stockactual);

                    listaVariantes.Add(new
                    {
                        id = c.id,
                        color = colorC,
                        talla = tallaC,
                        stock = stockC,
                        imagen = c.rutaimagen
                    });
                }

                if (listaVariantes.Count > 1)
                    variantes = listaVariantes;
            }

            var resultado = new
            {
                id = producto.id,
                nombre = producto.nombre,
                restriccionedad = producto.restriccionedad,
                caracteristicas = caracteristicasJson,
                imagen = producto.rutaimagen,
                stock = stockVendedor,
                precio_oferta = precioOferta,
                descuento = ofertaVigente ? oferta!.preciooferta : (decimal?)null,
                categorias = producto.id_categoria.Select(c => new { c.id, c.nombre }),
                vendedor = vendedor != null ? new { rut = vendedor.id_usuario, nombre = vendedor.id_usuarioNavigation.nombre } : null,
                variantes
            };

            return Ok(new { success = true, message = "Producto obtenido.", data = resultado, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // GET: api/productos/mis-productos (Requiere Auth - Panel Vendedor)
    [HttpGet("mis-productos")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> GetMisProductos()
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut)) return Unauthorized(new { success = false, message = "Usuario no autenticado." });
    
            var productos = (await _context.ofrecer1s
                .Where(o => o.id_usuario == rut)
                .Select(o => new
                {
                    id = o.id_producto,
                    nombre = o.id_productoNavigation.nombre,
                    restriccionedad = o.id_productoNavigation.restriccionedad,
                    caracteristicas = o.id_productoNavigation.caracteristicas,
                    imagen = o.id_productoNavigation.rutaimagen,
                    categorias = o.id_productoNavigation.id_categoria.Select(c => c.id).ToList(),

                    stockactual = o.id_productoNavigation.almacenars
                        .Where(a => a.id_inventarioNavigation.id_usuario == rut)
                        .Sum(a => a.stockactual),

                    id_oferta = o.id_productoNavigation.id_oferta,
                    preciooferta = o.id_productoNavigation.id_ofertaNavigation != null
                        ? (decimal?)o.id_productoNavigation.id_ofertaNavigation.preciooferta
                        : null,
                    ofertaactiva = o.id_productoNavigation.id_ofertaNavigation != null
                        ? o.id_productoNavigation.id_ofertaNavigation.estado
                        : null,
                    fechainicio = o.id_productoNavigation.fechainicio,
                    fechafin = o.id_productoNavigation.fechafin
                })
                .ToListAsync())
                .Where(p => !VisibilidadProducto.EstaEliminado(p.caracteristicas))
                .ToList();

            return Ok(new { success = true, message = "Mis productos obtenidos.", data = productos, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // POST: api/productos (Requiere Autenticación Básica)
    [HttpPost]
    [Authorize(Roles = "Vendedor,Administrador")] 
    public async Task<IActionResult> CreateProducto([FromBody] ProductoCreateDto dto)
    {
        try
        {
            var rutVendedor = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rutVendedor))
                return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            if (EsRutaLocal(dto.imagen))
                return BadRequest(new { success = false, message = "La imagen no es válida: no puede ser una ruta de tu computador.", errors = new[] { "imagen: ruta local." } });

            var categoriaExiste = await _context.categoria.FindAsync(dto.id_categoria);
            if (categoriaExiste == null)
                return BadRequest(new { success = false, message = "La categoría no existe.", errors = new[] { "id_categoria: inválido." } });

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var nuevoProducto = new producto
                {
                    nombre = dto.nombre,
                    restriccionedad = dto.restriccionedad,
                    caracteristicas = dto.caracteristicas.GetRawText(),
                    rutaimagen = dto.imagen
                };

                // EF Core insertará automáticamente en 'pertenecer1'
                nuevoProducto.id_categoria.Add(categoriaExiste);

                _context.productos.Add(nuevoProducto);
                await _context.SaveChangesAsync(); 

                var ofrecer = new ofrecer1
                {
                    id_usuario = rutVendedor,
                    id_producto = nuevoProducto.id,
                    tipobien = "Producto"
                };
                _context.ofrecer1s.Add(ofrecer);

                await _context.SaveChangesAsync(); 
                await transaction.CommitAsync(); 

                return StatusCode(201, new { success = true, message = "Producto creado exitosamente.", data = new { id = nuevoProducto.id }, errors = (object?)null });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return StatusCode(500, new { success = false, message = "Error interno al crear el producto.", errors = new[] { ex.InnerException?.Message ?? ex.Message } });
            }
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // PUT: api/productos/{id} (Requiere Auth - Solo el dueño)
    [HttpPut("{id}")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> UpdateProducto(int id, [FromBody] ProductoCreateDto dto)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut)) return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var producto = await _context.productos
                .Include(p => p.ofrecer1s)
                .FirstOrDefaultAsync(p => p.id == id);

            if (producto == null || VisibilidadProducto.EstaEliminado(producto.caracteristicas))
                return NotFound(new { success = false, message = "Producto no encontrado." });
            if (!producto.ofrecer1s.Any(o => o.id_usuario == rut)) return Forbid(); // un producto puede tener varios vendedores

            if (EsRutaLocal(dto.imagen))
                return BadRequest(new { success = false, message = "La imagen no es válida: no puede ser una ruta de tu computador.", errors = new[] { "imagen: ruta local." } });

            // Actualizar campos
            producto.nombre = dto.nombre;
            producto.restriccionedad = dto.restriccionedad;
            producto.caracteristicas = dto.caracteristicas.GetRawText();
            producto.rutaimagen = dto.imagen;

            // Actualizar categoría (SQL directo, ya que no hay DbSet para 'pertenecer1')
            await _context.Database.ExecuteSqlRawAsync("DELETE FROM pertenecer1 WHERE id_producto = {0}", id);
            await _context.Database.ExecuteSqlRawAsync("INSERT INTO pertenecer1 (id_producto, id_categoria) VALUES ({0}, {1})", id, dto.id_categoria);

            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Producto actualizado.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // DELETE: api/productos/{id} (Requiere Auth - Solo el dueño)
    [HttpDelete("{id}")]
    [Authorize(Roles = "Vendedor,Administrador")]
    public async Task<IActionResult> DeleteProducto(int id)
    {
        try
        {
            var rut = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(rut)) return Unauthorized(new { success = false, message = "Usuario no autenticado." });

            var producto = await _context.productos
                .Include(p => p.ofrecer1s)
                .FirstOrDefaultAsync(p => p.id == id);

            if (producto == null || VisibilidadProducto.EstaEliminado(producto.caracteristicas))
                return NotFound(new { success = false, message = "Producto no encontrado." });
            if (!producto.ofrecer1s.Any(o => o.id_usuario == rut)) return Forbid(); // un producto puede tener varios vendedores

            // Si ya tiene ventas, devoluciones o cotizaciones, la FK tiene ON DELETE CASCADE:
            // borrarlo físicamente eliminaría las líneas del historial de compras y boletas.
            var tieneHistorial =
                await _context.generar3s.AnyAsync(g => g.id_producto == id)
                || await _context.generar1s.AnyAsync(g => g.id_producto == id)
                || await _context.solicitar1s.AnyAsync(s => s.id_producto == id);

            if (tieneHistorial)
            {
                producto.caracteristicas = VisibilidadProducto.MarcarEliminado(producto.caracteristicas);
                producto.id_oferta = null;
                producto.fechainicio = null;
                producto.fechafin = null;

                var inventarios = await _context.almacenars.Where(a => a.id_producto == id).ToListAsync();
                foreach (var inv in inventarios)
                    inv.stockactual = 0;

                var carritos = await _context.crear3s.Where(c => c.id_producto == id).ToListAsync();
                _context.crear3s.RemoveRange(carritos);

                var favoritos = await _context.crear1s.Where(c => c.id_producto == id).ToListAsync();
                _context.crear1s.RemoveRange(favoritos);

                await _context.SaveChangesAsync();
                return Ok(new { success = true, message = "Producto eliminado.", data = (object?)null, errors = (object?)null });
            }

            // Sin historial: eliminación física segura
            _context.productos.Remove(producto);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Producto eliminado.", data = (object?)null, errors = (object?)null });
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
}