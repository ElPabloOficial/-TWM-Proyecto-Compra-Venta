using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

// Datos para que un administrador edite un usuario existente (PUT api/admin/usuarios/{rut})
public class AdminUsuarioUpdateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "El nombre debe tener entre 3 y 100 caracteres.")]
    public string nombre { get; set; } = null!;

    [Required(ErrorMessage = "El correo es obligatorio.")]
    [EmailAddress(ErrorMessage = "El correo no es válido.")]
    [StringLength(100, ErrorMessage = "El correo admite máximo 100 caracteres.")]
    public string correo { get; set; } = null!;

    // Opcional en edición: si viene vacía o nula se conserva la contraseña actual.
    public string? clave { get; set; }

    public DateOnly fechanacimiento { get; set; }

    [Required(ErrorMessage = "El tipo de usuario es obligatorio.")]
    [StringLength(20, ErrorMessage = "El tipo de usuario no es válido.")]
    public string tipousuario { get; set; } = null!;

    // Datos extendidos opcionales (teléfonos, dirección principal y empresa principal para vendedores).
    public List<string>? telefonos { get; set; }

    public PerfilDireccionDto? direccion { get; set; }

    public PerfilEmpresaDto? empresa { get; set; }
}
