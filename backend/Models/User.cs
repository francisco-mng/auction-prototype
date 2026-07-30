namespace AuctionSystem.Api.Models;

public class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "buyer"; // "buyer" | "seller" | "admin"
    public string? IdNumber { get; set; }
    public bool IsBuyer { get; set; } = true;
    public bool IsSeller { get; set; } = true; // Non-exclusive role by default
}
