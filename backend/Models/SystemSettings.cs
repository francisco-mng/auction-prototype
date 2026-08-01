using System;

namespace AuctionSystem.Api.Models;

public class SystemSettings
{
    public int Id { get; set; } = 1;
    public string BankName { get; set; } = "First National Bank (FNB)";
    public string AccountName { get; set; } = "Auctions Trading SA Trust Account";
    public string AccountNumber { get; set; } = "62890123456";
    public string BranchCode { get; set; } = "250655";
    public string SwiftCode { get; set; } = "FIRNZAJJ";
    public string SupportEmail { get; set; } = "support@auctionstrading.co.za";
    public string SupportPhone { get; set; } = "+27 (0)11 450 1234";
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
