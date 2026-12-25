// Código generado para integrar las funciones PostgreSQL (bd_proyecto/funciones.txt)
#nullable enable
using System.Text.Json;
using backend.DTOs.Funciones;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Administrador")] // Ajusta el rol por endpoint si algún reporte debe ser público para vendedores/clientes
public class FuncionesController : ControllerBase
{
    private readonly FuncionesService _f;
    public FuncionesController(FuncionesService f) => _f = f;

    private static OkObjectResult Ok_(string message, object? data) =>
        new(new { success = true, message, data, errors = (object?)null });

    private IActionResult Fallo(PostgresException ex) =>
        BadRequest(new { success = false, message = "Error en la base de datos.", data = (object?)null, errors = new[] { ex.MessageText } });

    // Cantidad de clientes que compraron un producto en un período. (f_consolidacion_1)
    [HttpGet("consolidacion/clientes-por-producto/cantidad")]
    public async Task<IActionResult> ClientesPorProductoCantidad(string producto, DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesPorProductoCantidad(producto, inicio, fin, ct);
            return Ok_("Cantidad de clientes que compraron un producto en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Clientes que compraron un producto en un período. (f_consolidacion_2)
    [HttpGet("consolidacion/clientes-por-producto")]
    public async Task<IActionResult> ClientesPorProducto(string producto, DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesPorProducto(producto, inicio, fin, ct);
            return Ok_("Clientes que compraron un producto en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Cantidad de clientes que contrataron un servicio en un período. (f_consolidacion_3)
    [HttpGet("consolidacion/clientes-por-servicio/cantidad")]
    public async Task<IActionResult> ClientesPorServicioCantidad(string servicio, DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesPorServicioCantidad(servicio, inicio, fin, ct);
            return Ok_("Cantidad de clientes que contrataron un servicio en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Clientes que contrataron un servicio en un período. (f_consolidacion_4)
    [HttpGet("consolidacion/clientes-por-servicio")]
    public async Task<IActionResult> ClientesPorServicio(string servicio, DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesPorServicio(servicio, inicio, fin, ct);
            return Ok_("Clientes que contrataron un servicio en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Total de compras y total pagado por un cliente en un período. (f_consolidacion_5)
    [HttpGet("consolidacion/resumen-cliente")]
    public async Task<IActionResult> ResumenCliente(string rut, DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ResumenCliente(rut, inicio, fin, ct);
            return Ok_("Total de compras y total pagado por un cliente en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Total de ventas por artículo y vendedor en un período. (f_consolidacion_6)
    [HttpGet("consolidacion/ventas-por-articulo-vendedor")]
    public async Task<IActionResult> VentasPorArticuloVendedor(DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VentasPorArticuloVendedor(inicio, fin, ct);
            return Ok_("Total de ventas por artículo y vendedor en un período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Volumen de ventas: fines de semana vs. días hábiles. (f_consolidacion_7)
    [HttpGet("consolidacion/ventas-fin-de-semana-vs-habiles")]
    public async Task<IActionResult> VentasFinDeSemanaVsHabiles(DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VentasFinDeSemanaVsHabiles(inicio, fin, ct);
            return Ok_("Volumen de ventas: fines de semana vs. días hábiles.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Variación porcentual de ingresos: mes de la fecha vs. mes anterior. (f_consolidacion_8)
    [HttpGet("consolidacion/variacion-ingresos")]
    public async Task<IActionResult> VariacionIngresos(DateOnly fecha, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VariacionIngresos(fecha, ct);
            return Ok_("Variación porcentual de ingresos: mes de la fecha vs. mes anterior.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Ventas con descuento aplicado en un año. (f_consolidacion_9)
    [HttpGet("consolidacion/ventas-con-descuento")]
    public async Task<IActionResult> VentasConDescuento(int anio, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VentasConDescuento(anio, ct);
            return Ok_("Ventas con descuento aplicado en un año.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Ciudades donde se ha contratado un servicio. (f_georreferenciacion_1)
    [HttpGet("georreferenciacion/ciudades-por-servicio")]
    public async Task<IActionResult> CiudadesPorServicio(string servicio, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.CiudadesPorServicio(servicio, ct);
            return Ok_("Ciudades donde se ha contratado un servicio.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Ciudades donde se ha comprado un producto. (f_georreferenciacion_2)
    [HttpGet("georreferenciacion/ciudades-por-producto")]
    public async Task<IActionResult> CiudadesPorProducto(string producto, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.CiudadesPorProducto(producto, ct);
            return Ok_("Ciudades donde se ha comprado un producto.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Vendedores y sus productos (opcionalmente de un vendedor). (f_georreferenciacion_3)
    [HttpGet("georreferenciacion/vendedores-productos")]
    public async Task<IActionResult> VendedoresProductos(string? rutVendedor = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VendedoresProductos(rutVendedor, ct);
            return Ok_("Vendedores y sus productos (opcionalmente de un vendedor).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Promedio de días de despacho por empresa de transporte. (f_georreferenciacion_4)
    [HttpGet("georreferenciacion/promedio-dias-por-empresa")]
    public async Task<IActionResult> PromedioDiasPorEmpresa(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.PromedioDiasPorEmpresa(ct);
            return Ok_("Promedio de días de despacho por empresa de transporte.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Volumen de despachos por región según peso mínimo. (f_georreferenciacion_5)
    [HttpGet("georreferenciacion/volumen-por-region")]
    public async Task<IActionResult> VolumenPorRegion(decimal pesoMinimo = 10m, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VolumenPorRegion(pesoMinimo, ct);
            return Ok_("Volumen de despachos por región según peso mínimo.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Listado de comunas y direcciones. (f_georreferenciacion_7)
    [HttpGet("georreferenciacion/direcciones")]
    public async Task<IActionResult> Direcciones(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.Direcciones(ct);
            return Ok_("Listado de comunas y direcciones.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Producto más vendido de un vendedor. (f_fidelizacion_1)
    [HttpGet("fidelizacion/producto-mas-vendido")]
    public async Task<IActionResult> ProductoMasVendido(string rutVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductoMasVendido(rutVendedor, ct);
            return Ok_("Producto más vendido de un vendedor.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Servicio más vendido de un vendedor. (f_fidelizacion_2)
    [HttpGet("fidelizacion/servicio-mas-vendido")]
    public async Task<IActionResult> ServicioMasVendido(string rutVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ServicioMasVendido(rutVendedor, ct);
            return Ok_("Servicio más vendido de un vendedor.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Cantidad de preguntas sin responder de un producto. (f_fidelizacion_3)
    [HttpGet("fidelizacion/preguntas-sin-responder")]
    public async Task<IActionResult> PreguntasSinResponder(int idProducto, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.PreguntasSinResponder(idProducto, ct);
            return Ok_("Cantidad de preguntas sin responder de un producto.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos de un vendedor con promedio de calificación >= 4. (f_fidelizacion_4)
    [HttpGet("fidelizacion/productos-mejor-calificados")]
    public async Task<IActionResult> ProductosMejorCalificados(string rutVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosMejorCalificados(rutVendedor, ct);
            return Ok_("Productos de un vendedor con promedio de calificación >= 4.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Vendedores con productos o servicios con promedio < 3. (f_fidelizacion_5)
    [HttpGet("fidelizacion/vendedores-baja-calificacion")]
    public async Task<IActionResult> VendedoresBajaCalificacion(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VendedoresBajaCalificacion(ct);
            return Ok_("Vendedores con productos o servicios con promedio < 3.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Vendedores de servicios sin calificaciones en los últimos 6 meses. (f_fidelizacion_6)
    [HttpGet("fidelizacion/vendedores-servicios-sin-calificaciones")]
    public async Task<IActionResult> VendedoresServiciosSinCalificaciones(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VendedoresServiciosSinCalificaciones(ct);
            return Ok_("Vendedores de servicios sin calificaciones en los últimos 6 meses.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Calificaciones cuyo comentario contiene una palabra. (f_fidelizacion_7)
    [HttpGet("fidelizacion/comentarios-por-palabra")]
    public async Task<IActionResult> ComentariosPorPalabra(string palabra, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ComentariosPorPalabra(palabra, ct);
            return Ok_("Calificaciones cuyo comentario contiene una palabra.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Usuarios con más de 10 calificaciones escritas. (f_fidelizacion_8)
    [HttpGet("fidelizacion/usuarios-mas-activos-calificando")]
    public async Task<IActionResult> UsuariosMasActivosCalificando(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.UsuariosMasActivosCalificando(ct);
            return Ok_("Usuarios con más de 10 calificaciones escritas.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Tiempo promedio de respuesta a preguntas de un vendedor. (f_fidelizacion_9)
    [HttpGet("fidelizacion/tiempo-promedio-respuesta")]
    public async Task<IActionResult> TiempoPromedioRespuesta(string rutVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.TiempoPromedioRespuesta(rutVendedor, ct);
            return Ok_("Tiempo promedio de respuesta a preguntas de un vendedor.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Mensajes sin respuesta con más de 48 horas. (f_fidelizacion_10)
    [HttpGet("fidelizacion/mensajes-sin-responder-48h")]
    public async Task<IActionResult> MensajesSinResponder48h(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.MensajesSinResponder48h(ct);
            return Ok_("Mensajes sin respuesta con más de 48 horas.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Valor de una característica JSON de los productos de una categoría. (f_json_1)
    [HttpGet("json/valor-caracteristica")]
    public async Task<IActionResult> ValorCaracteristica(string caracteristica, string categoria, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ValorCaracteristica(caracteristica, categoria, ct);
            return Ok_("Valor de una característica JSON de los productos de una categoría.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Servicios filtrados por modalidad (ej. Remoto). (f_json_2)
    [HttpGet("json/servicios-por-modalidad")]
    public async Task<IActionResult> ServiciosPorModalidad(string modalidad, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ServiciosPorModalidad(modalidad, ct);
            return Ok_("Servicios filtrados por modalidad (ej. Remoto).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Peso promedio de productos en inventario. (f_json_3)
    [HttpGet("json/peso-promedio-inventario")]
    public async Task<IActionResult> PesoPromedioInventario(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.PesoPromedioInventario(ct);
            return Ok_("Peso promedio de productos en inventario.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos de una categoría (y subcategorías) sin cierta llave JSON. (f_json_4)
    [HttpGet("json/productos-sin-caracteristica")]
    public async Task<IActionResult> ProductosSinCaracteristica(string categoria, string llave, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosSinCaracteristica(categoria, llave, ct);
            return Ok_("Productos de una categoría (y subcategorías) sin cierta llave JSON.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Variantes de color/talla/dimensiones desnormalizadas. (f_json_5)
    [HttpGet("json/variantes-color-talla")]
    public async Task<IActionResult> VariantesColorTalla(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VariantesColorTalla(ct);
            return Ok_("Variantes de color/talla/dimensiones desnormalizadas.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos con dimensiones declaradas en el JSON. (f_json_6)
    [HttpGet("json/productos-con-dimensiones")]
    public async Task<IActionResult> ProductosConDimensiones(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosConDimensiones(ct);
            return Ok_("Productos con dimensiones declaradas en el JSON.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Servicios no contratados en el período. (f_exclusion_1)
    [HttpGet("exclusion/servicios-no-contratados")]
    public async Task<IActionResult> ServiciosNoContratados(DateOnly inicio, DateOnly fin, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ServiciosNoContratados(inicio, fin, ct);
            return Ok_("Servicios no contratados en el período.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Total de pedidos de un vendedor por categoría. (f_exclusion_2)
    [HttpGet("exclusion/pedidos-por-vendedor-categoria")]
    public async Task<IActionResult> PedidosPorVendedorCategoria(string rutVendedor, string categoria, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.PedidosPorVendedorCategoria(rutVendedor, categoria, ct);
            return Ok_("Total de pedidos de un vendedor por categoría.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Clientes a los que un vendedor ha realizado un negocio. (f_exclusion_3)
    [HttpGet("exclusion/clientes-de-vendedor")]
    public async Task<IActionResult> ClientesDeVendedor(string rutVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesDeVendedor(rutVendedor, ct);
            return Ok_("Clientes a los que un vendedor ha realizado un negocio.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Usuarios que son clientes y emprendedores a la vez. (f_exclusion_4)
    [HttpGet("exclusion/usuarios-rol-dual")]
    public async Task<IActionResult> UsuariosRolDual(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.UsuariosRolDual(ct);
            return Ok_("Usuarios que son clientes y emprendedores a la vez.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Clientes activos con productos en lista de deseos que no han comprado (NOT IN). (f_exclusion_5)
    [HttpGet("exclusion/clientes-activos-sin-compras")]
    public async Task<IActionResult> ClientesActivosSinCompras(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesActivosSinCompras(ct);
            return Ok_("Clientes activos con productos en lista de deseos que no han comprado (NOT IN).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Categorías sin subcategorías ni productos. (f_exclusion_6)
    [HttpGet("exclusion/categorias-vacias")]
    public async Task<IActionResult> CategoriasVacias(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.CategoriasVacias(ct);
            return Ok_("Categorías sin subcategorías ni productos.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // División relacional: clientes que compraron en todas las subcategorías de una categoría. (f_exclusion_7)
    [HttpGet("exclusion/clientes-todas-categorias")]
    public async Task<IActionResult> ClientesTodasCategorias(int idCategoriaPrincipal, bool soloCumplen = true, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ClientesTodasCategorias(idCategoriaPrincipal, soloCumplen, ct);
            return Ok_("División relacional: clientes que compraron en todas las subcategorías de una categoría.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Servicios ofrecidos en múltiples regiones. (f_exclusion_8)
    [HttpGet("exclusion/servicios-multi-region")]
    public async Task<IActionResult> ServiciosMultiRegion(int idCategoria, int minRegiones = 2, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ServiciosMultiRegion(idCategoria, minRegiones, ct);
            return Ok_("Servicios ofrecidos en múltiples regiones.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos comprados frecuentemente en una misma orden. (f_exclusion_9)
    [HttpGet("exclusion/productos-comprados-juntos")]
    public async Task<IActionResult> ProductosCompradosJuntos(int minVeces = 1, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosCompradosJuntos(minVeces, ct);
            return Ok_("Productos comprados frecuentemente en una misma orden.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Devoluciones por cliente (o de un cliente si se indica su rut). (f_inventario_1)
    [HttpGet("inventario/devoluciones-por-cliente")]
    public async Task<IActionResult> DevolucionesPorCliente(string? rut = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.DevolucionesPorCliente(rut, ct);
            return Ok_("Devoluciones por cliente (o de un cliente si se indica su rut).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos en oferta según estado de la oferta. (f_inventario_2)
    [HttpGet("inventario/productos-en-oferta")]
    public async Task<IActionResult> ProductosEnOferta(bool estado = true, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosEnOferta(estado, ct);
            return Ok_("Productos en oferta según estado de la oferta.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Capital total reintegrado por devoluciones en un año. (f_inventario_3)
    [HttpGet("inventario/capital-reintegrado")]
    public async Task<IActionResult> CapitalReintegrado(int anio, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.CapitalReintegrado(anio, ct);
            return Ok_("Capital total reintegrado por devoluciones en un año.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Listas de deseos con ofertas vigentes hasta la fecha indicada. (f_inventario_4)
    [HttpGet("inventario/deseos-con-oferta")]
    public async Task<IActionResult> DeseosConOferta(DateOnly fecha, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.DeseosConOferta(fecha, ct);
            return Ok_("Listas de deseos con ofertas vigentes hasta la fecha indicada.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Tasa porcentual de devoluciones por emprendedor. (f_inventario_5)
    [HttpGet("inventario/tasa-devoluciones-emprendedor")]
    public async Task<IActionResult> TasaDevolucionesEmprendedor(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.TasaDevolucionesEmprendedor(ct);
            return Ok_("Tasa porcentual de devoluciones por emprendedor.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Productos con más variantes de color y stock que los umbrales. (f_inventario_6)
    [HttpGet("inventario/productos-stock-colores")]
    public async Task<IActionResult> ProductosStockColores(int minColores = 1, long minStock = 10, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ProductosStockColores(minColores, minStock, ct);
            return Ok_("Productos con más variantes de color y stock que los umbrales.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Ventas anuladas según medio de pago. (f_inventario_7)
    [HttpGet("inventario/ventas-anuladas")]
    public async Task<IActionResult> VentasAnuladas(string medioPago, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.VentasAnuladas(medioPago, ct);
            return Ok_("Ventas anuladas según medio de pago.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Tasa de conversión de lista de deseos a ventas (todos los productos o uno). (f_inventario_8)
    [HttpGet("inventario/conversion-lista-deseos")]
    public async Task<IActionResult> ConversionListaDeseos(int? idProducto = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.ConversionListaDeseos(idProducto, ct);
            return Ok_("Tasa de conversión de lista de deseos a ventas (todos los productos o uno).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Edad de los usuarios, filtrando menores/mayores de un límite. (f_validacion_1)
    [HttpGet("validacion/edad-clientes")]
    public async Task<IActionResult> EdadClientes(int edadLimite = 18, bool soloMenores = true, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.EdadClientes(edadLimite, soloMenores, ct);
            return Ok_("Edad de los usuarios, filtrando menores/mayores de un límite.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Clientes agrupados por tramos de edad. (f_validacion_3)
    [HttpGet("validacion/grupos-etarios")]
    public async Task<IActionResult> GruposEtarios(int anchoGrupo = 10, DateOnly? fechaDesde = null, DateOnly? fechaHasta = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.GruposEtarios(anchoGrupo, fechaDesde, fechaHasta, ct);
            return Ok_("Clientes agrupados por tramos de edad.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Emprendedores y su empresa asociada. (f_validacion_5)
    [HttpGet("validacion/emprendedores-empresa")]
    public async Task<IActionResult> EmprendedoresEmpresa(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.EmprendedoresEmpresa(ct);
            return Ok_("Emprendedores y su empresa asociada.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Direcciones de despacho que cumplen la condición de la función. (f_validacion_6)
    [HttpGet("validacion/direcciones-despacho")]
    public async Task<IActionResult> DireccionesDespacho(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.DireccionesDespacho(ct);
            return Ok_("Direcciones de despacho que cumplen la condición de la función.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Emprendedores > 60 años que ofrecen servicios educativos presenciales. (f_validacion_7)
    [HttpGet("validacion/emprendedores-mayores-60")]
    public async Task<IActionResult> EmprendedoresMayores60(CancellationToken ct = default)
    {
        try
        {
            var data = await _f.EmprendedoresMayores60(ct);
            return Ok_("Emprendedores > 60 años que ofrecen servicios educativos presenciales.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Medios de pago registrados bajo una marca (Visa / Mastercard / Transferencia). (f_validacion_8)
    [HttpGet("validacion/medios-pago")]
    public async Task<IActionResult> MediosPago(string medioEvaluado, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.MediosPago(medioEvaluado, ct);
            return Ok_("Medios de pago registrados bajo una marca (Visa / Mastercard / Transferencia).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Factura fiscal de una venta (si idVenta es null, todas). (f_logicas_1)
    [HttpGet("logicas/factura")]
    public async Task<IActionResult> Factura(int? idVenta = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.Factura(idVenta, ct);
            return Ok_("Factura fiscal de una venta (si idVenta es null, todas).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Rendimiento trimestral de un vendedor en un año. (f_logicas_3)
    [HttpGet("logicas/rendimiento-vendedor")]
    public async Task<IActionResult> RendimientoVendedor(int anio, string idVendedor, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.RendimientoVendedor(anio, idVendedor, ct);
            return Ok_("Rendimiento trimestral de un vendedor en un año.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Life-Time Value de clientes con un mínimo de transacciones. (f_logicas_4)
    [HttpGet("logicas/ltv-clientes")]
    public async Task<IActionResult> LtvClientes(int minTransacciones = 1, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.LtvClientes(minTransacciones, ct);
            return Ok_("Life-Time Value de clientes con un mínimo de transacciones.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Jerarquía de categorías desde una raíz (null = todas). (f_logicas_5)
    [HttpGet("logicas/jerarquia-categorias")]
    public async Task<IActionResult> JerarquiaCategorias(int? idRaiz = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.JerarquiaCategorias(idRaiz, ct);
            return Ok_("Jerarquía de categorías desde una raíz (null = todas).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Utilidad operativa proyectada con una comisión dada (ej. 0.05). (f_logicas_6)
    [HttpGet("logicas/utilidad-proyectada")]
    public async Task<IActionResult> UtilidadProyectada(decimal comision, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.UtilidadProyectada(comision, ct);
            return Ok_("Utilidad operativa proyectada con una comisión dada (ej. 0.05).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Empresas agrupadas por giro (null = todos). (f_logicas_7)
    [HttpGet("logicas/empresas-por-giro")]
    public async Task<IActionResult> EmpresasPorGiro(string? giro = null, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.EmpresasPorGiro(giro, ct);
            return Ok_("Empresas agrupadas por giro (null = todos).", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Promedio diario de nuevos clientes en un rango de fechas. (f_logicas_8)
    [HttpGet("logicas/promedio-nuevos-clientes")]
    public async Task<IActionResult> PromedioNuevosClientes(DateOnly fechaDesde, DateOnly fechaHasta, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.PromedioNuevosClientes(fechaDesde, fechaHasta, ct);
            return Ok_("Promedio diario de nuevos clientes en un rango de fechas.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // Catálogo unificado de productos y servicios con disponibilidad. (f_logicas_10)
    [HttpGet("logicas/catalogo-unificado")]
    public async Task<IActionResult> CatalogoUnificado(string? busqueda = null, bool soloDisponibles = false, CancellationToken ct = default)
    {
        try
        {
            var data = await _f.CatalogoUnificado(busqueda, soloDisponibles, ct);
            return Ok_("Catálogo unificado de productos y servicios con disponibilidad.", data);
        }
        catch (PostgresException ex) { return Fallo(ex); }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }

    // ---- f_dml: INSERT / UPDATE / DELETE genérico ----
    // Tablas que NO se pueden modificar desde este endpoint (datos sensibles).
    private static readonly HashSet<string> TablasBloqueadas = new(StringComparer.OrdinalIgnoreCase)
    { "usuario", "pago", "correo", "telefono" };

    // Operación DML genérica sobre una tabla (f_dml). Solo administradores.
    [HttpPost("dml")]
    public async Task<IActionResult> Dml([FromBody] DmlRequestDto dto, CancellationToken ct)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Tabla) || string.IsNullOrWhiteSpace(dto.Operacion))
                return BadRequest(new { success = false, message = "Tabla y operación son obligatorias.", data = (object?)null, errors = (object?)null });
            if (TablasBloqueadas.Contains(dto.Tabla.Trim()))
                return StatusCode(403, new { success = false, message = $"La tabla '{dto.Tabla}' no se puede modificar por este medio.", data = (object?)null, errors = (object?)null });

            try
            {
                var datos = dto.Datos?.GetRawText() ?? "{}";
                var filtro = dto.Filtro?.GetRawText();
                var filas = await _f.Dml(dto.Tabla, dto.Operacion, datos, filtro, ct);
                return Ok_("Operación realizada.", new { filas_afectadas = filas });
            }
            catch (PostgresException ex) { return Fallo(ex); }
    
        }
        catch (Exception ex)
        {
            return this.ErrorInterno(ex);
        }
    }
}
