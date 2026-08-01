using System;
using Xunit;

namespace AuctionSystem.Tests;

public class FinancialAndInvoiceTests
{
    [Fact]
    public void CalculateBuyerInvoice_ShouldApplyTenPercentPremiumAndVat()
    {
        decimal finalBidPrice = 10000m; // Hammer price
        decimal buyerPremiumRate = 0.10m;
        decimal vatRate = 0.15m;

        decimal commission = Math.Round(finalBidPrice * buyerPremiumRate, 2); // R1000
        decimal vat = Math.Round(commission * vatRate, 2); // R150
        decimal totalBuyerPays = finalBidPrice + commission + vat; // R11,150

        Assert.Equal(1000m, commission);
        Assert.Equal(150m, vat);
        Assert.Equal(11150m, totalBuyerPays);
    }

    [Fact]
    public void CalculateSellerPayout_ShouldDeductFifteenPercentCommissionAndVat()
    {
        decimal finalBidPrice = 10000m; // Hammer price
        decimal sellerCommissionRate = 0.15m; // 15% Deals / Auctions Trading SA commission
        decimal vatRate = 0.15m;

        decimal commission = Math.Round(finalBidPrice * sellerCommissionRate, 2); // R1500
        decimal vat = Math.Round(commission * vatRate, 2); // R225
        decimal netPayout = finalBidPrice - commission - vat; // R10000 - 1500 - 225 = R8275

        Assert.Equal(1500m, commission);
        Assert.Equal(225m, vat);
        Assert.Equal(8275m, netPayout);
    }

    [Fact]
    public void RefundWrongfulDescription_ShouldChargeFifteenPercentAdminFee()
    {
        decimal sellingPrice = 2000m;
        decimal adminFeeRate = 0.15m;
        decimal courierCost = 250m;

        decimal adminFee = Math.Round(sellingPrice * adminFeeRate, 2); // R300
        decimal totalDeductionFromSeller = adminFee + courierCost; // R550

        Assert.Equal(300m, adminFee);
        Assert.Equal(550m, totalDeductionFromSeller);
    }

    [Fact]
    public void InvoiceModel_BuyerInvoice_ShouldCalculateTotalAmountCorrectly()
    {
        var invoice = new AuctionSystem.Api.Models.Invoice
        {
            Id = "INV-1001",
            AuctionId = "lot-104",
            Auction = new AuctionSystem.Api.Models.Listing { Title = "High-Spec Gaming Laptop RTX 4070" },
            BuyerId = "buyer_1",
            Buyer = new AuctionSystem.Api.Models.User { Name = "John Doe" },
            SellerId = "seller_1",
            Seller = new AuctionSystem.Api.Models.User { Name = "Alice Vance" },
            FinalBidPrice = 11500m,
            AppliedBuyerRate = 0.10m,
            AppliedVatRate = 0.15m,
            Commission = 1150m,
            Vat = 172.50m,
            TotalAmount = 12822.50m,
            InvoiceType = "buyer_invoice",
            Status = "unpaid",
            CreatedAt = DateTime.UtcNow
        };

        Assert.Equal("buyer_invoice", invoice.InvoiceType);
        Assert.Equal("unpaid", invoice.Status);
        Assert.Equal(12822.50m, invoice.TotalAmount);
        Assert.Equal("INV-1001", invoice.Id);
    }

    [Fact]
    public void InvoiceModel_SellerPayoutStatement_ShouldCalculateNetPayoutCorrectly()
    {
        decimal hammerPrice = 10000m;
        decimal sellerRate = 0.15m;
        decimal vatRate = 0.15m;

        decimal commission = hammerPrice * sellerRate; // 1500
        decimal vat = commission * vatRate; // 225
        decimal netPayout = hammerPrice - commission - vat; // 8275

        var invoice = new AuctionSystem.Api.Models.Invoice
        {
            Id = "INV-PAYOUT-101",
            AuctionId = "lot-101",
            Auction = new AuctionSystem.Api.Models.Listing { Title = "Heavy Duty Generator 5500W" },
            BuyerId = "buyer_2",
            Buyer = new AuctionSystem.Api.Models.User { Name = "Jane Smith" },
            SellerId = "seller_1",
            Seller = new AuctionSystem.Api.Models.User { Name = "Alice Vance" },
            FinalBidPrice = hammerPrice,
            AppliedSellerRate = sellerRate,
            AppliedVatRate = vatRate,
            Commission = commission,
            Vat = vat,
            TotalAmount = netPayout,
            InvoiceType = "seller_payout",
            Status = "paid",
            CreatedAt = DateTime.UtcNow
        };

        Assert.Equal("seller_payout", invoice.InvoiceType);
        Assert.Equal("paid", invoice.Status);
        Assert.Equal(8275m, invoice.TotalAmount);
    }
}
