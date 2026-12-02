using System.Text.Json;
using System.Text.Json.Nodes;

namespace backend.Controllers;

/// <summary>
/// La visibilidad de un producto o servicio vive en su JSON de características ("visibilidad": "Activo" u "Oculto").
/// Los triggers de la BD lo marcan "Oculto" cuando el producto se queda sin stock o lleva más de 40 días sin ventas.
/// Además, si un ítem ya tiene ventas, devoluciones o cotizaciones, al eliminarlo se marca "eliminado": true
/// para conservar el historial de compras y boletas sin que el ON DELETE CASCADE de la BD lo borre.
/// </summary>
public static class VisibilidadProducto
{
    /// <summary>
    /// true si el JSON marca "eliminado": true.
    /// </summary>
    public static bool EstaEliminado(string? caracteristicasJson)
    {
        if (string.IsNullOrWhiteSpace(caracteristicasJson)) return false;

        try
        {
            using var doc = JsonDocument.Parse(caracteristicasJson);
            return doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("eliminado", out var eliminado)
                && eliminado.ValueKind == JsonValueKind.True;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    /// <summary>
    /// true si el JSON trae "visibilidad": "Oculto" o si fue marcado como eliminado.
    /// </summary>
    public static bool EstaOculto(string? caracteristicasJson)
    {
        if (string.IsNullOrWhiteSpace(caracteristicasJson)) return false;

        try
        {
            using var doc = JsonDocument.Parse(caracteristicasJson);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) return false;

            if (doc.RootElement.TryGetProperty("eliminado", out var eliminado)
                && eliminado.ValueKind == JsonValueKind.True)
                return true;

            return doc.RootElement.TryGetProperty("visibilidad", out var visibilidad)
                && visibilidad.ValueKind == JsonValueKind.String
                && string.Equals(visibilidad.GetString()?.Trim(), "Oculto", StringComparison.OrdinalIgnoreCase);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    /// <summary>
    /// Devuelve el JSON de características con "visibilidad": "Oculto" y "eliminado": true.
    /// </summary>
    public static string MarcarEliminado(string? caracteristicasJson)
    {
        JsonObject obj;
        try
        {
            obj = JsonNode.Parse(string.IsNullOrWhiteSpace(caracteristicasJson) ? "{}" : caracteristicasJson) as JsonObject
                  ?? new JsonObject();
        }
        catch (JsonException)
        {
            obj = new JsonObject();
        }

        obj["visibilidad"] = "Oculto";
        obj["eliminado"] = true;
        return obj.ToJsonString();
    }
}
