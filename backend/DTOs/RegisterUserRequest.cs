namespace AuctionSystem.Api.DTOs;

public record RegisterUserRequest(
    string Name,
    string Email,
    string IdNumber,
    string CellPhoneNumber,
    string? Address,
    string? BankName,
    string? AccountHolder,
    string? AccountNumber
);
