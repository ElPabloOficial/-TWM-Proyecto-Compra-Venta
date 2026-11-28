using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace backend.Controllers;

public static class ControllerExtensions
{
    public static ObjectResult ErrorInterno(this ControllerBase controlador, Exception ex)
    {
        var accion = controlador.ControllerContext.ActionDescriptor?.ActionName ?? "(desconocida)";

        var logger = controlador.HttpContext.RequestServices
            .GetRequiredService<ILoggerFactory>()
            .CreateLogger(controlador.GetType());
        logger.LogError(ex, "Error no controlado en {Controlador}.{Accion}", controlador.GetType().Name, accion);

        return controlador.StatusCode(StatusCodes.Status500InternalServerError, new
        {
            success = false,
            message = "Ocurrió un error interno en el servidor. Inténtalo nuevamente.",
            data = (object?)null,
            errors = (object?)null
        });
    }


    public static async Task<(string? Ruta, string? Error)> GuardarImagenAsync(
        IFormFile? imagen,
        IWebHostEnvironment env,
        string subcarpeta)
    {
        if (imagen == null || imagen.Length == 0)
            return (null, "Debes seleccionar una imagen.");

        if (imagen.Length > 5 * 1024 * 1024)
            return (null, "La imagen no puede superar los 5 MB.");

        var extensionesPermitidas = new[] { ".jpg", ".jpeg", ".png", ".webp" };
        var extension = Path.GetExtension(imagen.FileName).ToLowerInvariant();
        if (!extensionesPermitidas.Contains(extension))
            return (null, "Formato de imagen no permitido. Usa JPG, PNG o WebP.");

        var tiposPermitidos = new[] { "image/jpeg", "image/png", "image/webp" };
        if (!tiposPermitidos.Contains(imagen.ContentType.ToLowerInvariant()))
            return (null, "El archivo debe ser una imagen válida.");

        var carpeta = Path.Combine(
            env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"),
            "uploads",
            subcarpeta
        );
        Directory.CreateDirectory(carpeta);

        var nombreArchivo = $"{Guid.NewGuid()}{extension}";
        var rutaFisica = Path.Combine(carpeta, nombreArchivo);

        using (var stream = new FileStream(rutaFisica, FileMode.Create))
        {
            await imagen.CopyToAsync(stream);
        }

        return ($"/uploads/{subcarpeta}/{nombreArchivo}", null);
    }
}
