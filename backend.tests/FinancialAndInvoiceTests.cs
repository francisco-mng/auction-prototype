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
}
