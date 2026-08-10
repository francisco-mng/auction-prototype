using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;

namespace AuctionSystem.Api.Services;

public record QualificationResult(
    bool CanSell,
    bool AccountApproved,
    bool DocumentsCertified,
    bool HasLatePayments,
    bool SubmittedSellerForm,
    string? BankName,
    string? AccountHolder,
    string? AccountNumber,
    string Reason
);

public class SellerQualificationService
{
    private readonly AuctionDbContext _db;

    public SellerQualificationService(AuctionDbContext db)
    {
        _db = db;
    }

    public async Task<QualificationResult> CheckQualificationAsync(string userId)
    {
        var user = await _db.Users
            .Include(u => u.Documents)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null)
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: false,
                DocumentsCertified: false,
                HasLatePayments: false,
                SubmittedSellerForm: false,
                BankName: null,
                AccountHolder: null,
                AccountNumber: null,
                Reason: "User not found"
            );
        }

        // Check for unpaid overdue buyer invoices (> 7 days unpaid)
        var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);
        var overdueInvoices = await _db.Invoices
            .Where(i => i.BuyerId == userId && i.Status == "unpaid" && i.CreatedAt <= sevenDaysAgo)
            .AnyAsync();

        if (overdueInvoices && (!user.HasLatePayments || user.AccountStatus != "Banned"))
        {
            user.HasLatePayments = true;
            user.AccountStatus = "Banned";
            user.DeactivationReason = "Permanent Ban: Unpaid buyer invoice past 7-day grace period.";
            await _db.SaveChangesAsync();
        }

        bool isBanned = user.AccountStatus == "Banned" || user.HasLatePayments;
        bool accountApproved = user.AccountStatus == "Approved" && user.IsAdminApproved && !isBanned;
        bool documentsCertified = user.IsDocumentCertified || user.Documents.Any(d => d.Status == "Approved");
        bool hasLatePayments = isBanned;
        bool submittedSellerForm = user.SubmittedSellerForm || !string.IsNullOrEmpty(user.AccountNumber);

        if (user.AccountStatus == "PendingAdminReinstatement")
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: false,
                DocumentsCertified: documentsCertified,
                HasLatePayments: true,
                SubmittedSellerForm: submittedSellerForm,
                BankName: user.BankName,
                AccountHolder: user.AccountHolder,
                AccountNumber: user.AccountNumber,
                Reason: "Debt settled. Account pending manual admin reinstatement review."
            );
        }

        if (isBanned)
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: false,
                DocumentsCertified: documentsCertified,
                HasLatePayments: true,
                SubmittedSellerForm: submittedSellerForm,
                BankName: user.BankName,
                AccountHolder: user.AccountHolder,
                AccountNumber: user.AccountNumber,
                Reason: "Account permanently banned due to overdue unpaid buyer invoices (past 7-day grace period). Selling privileges are revoked."
            );
        }

        if (!accountApproved)
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: false,
                DocumentsCertified: documentsCertified,
                HasLatePayments: false,
                SubmittedSellerForm: submittedSellerForm,
                BankName: user.BankName,
                AccountHolder: user.AccountHolder,
                AccountNumber: user.AccountNumber,
                Reason: "Account registration or certified document verification pending admin approval."
            );
        }

        if (!submittedSellerForm)
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: true,
                DocumentsCertified: documentsCertified,
                HasLatePayments: false,
                SubmittedSellerForm: false,
                BankName: user.BankName,
                AccountHolder: user.AccountHolder,
                AccountNumber: user.AccountNumber,
                Reason: "Please complete and digitally sign the Seller Information Sheet before listing items."
            );
        }

        if (!user.SellerAgreementSigned)
        {
            return new QualificationResult(
                CanSell: false,
                AccountApproved: true,
                DocumentsCertified: documentsCertified,
                HasLatePayments: false,
                SubmittedSellerForm: submittedSellerForm,
                BankName: user.BankName,
                AccountHolder: user.AccountHolder,
                AccountNumber: user.AccountNumber,
                Reason: "Seller must digitally sign the Master Consignment Agreement before items can be listed. The seller can sign from their Dashboard → Seller Consignment Desk."
            );
        }

        if (!user.IsSeller)
        {
            user.IsSeller = true;
            await _db.SaveChangesAsync();
        }

        return new QualificationResult(
            CanSell: true,
            AccountApproved: true,
            DocumentsCertified: documentsCertified,
            HasLatePayments: false,
            SubmittedSellerForm: true,
            BankName: user.BankName,
            AccountHolder: user.AccountHolder,
            AccountNumber: user.AccountNumber,
            Reason: "Fully qualified to sell items with Auctions Trading SA."
        );
    }

    public static (bool IsValid, string Message) ValidateDropOffBusinessHours(DateTime dateTime)
    {
        var localTime = TimeZoneInfo.ConvertTimeFromUtc(dateTime, TimeZoneInfo.Local);
        var dayOfWeek = localTime.DayOfWeek;
        var time = localTime.TimeOfDay;

        if (dayOfWeek == DayOfWeek.Friday)
        {
            return (false, "Drop-offs are not received on Fridays (without exception).");
        }

        if (dayOfWeek == DayOfWeek.Thursday && time > new TimeSpan(12, 0, 0))
        {
            return (false, "Thursday drop-offs are only accepted from 08h00 to 12h00. No drop-offs after 12h00.");
        }

        if (dayOfWeek >= DayOfWeek.Monday && dayOfWeek <= DayOfWeek.Wednesday)
        {
            if (time < new TimeSpan(8, 0, 0) || time > new TimeSpan(17, 0, 0))
                return (false, "Monday to Wednesday drop-off hours are 08h00 to 17h00.");
        }
        else if (dayOfWeek == DayOfWeek.Thursday)
        {
            if (time < new TimeSpan(8, 0, 0))
                return (false, "Thursday drop-off hours are 08h00 to 12h00.");
        }
        else if (dayOfWeek == DayOfWeek.Saturday)
        {
            if (time < new TimeSpan(8, 0, 0) || time > new TimeSpan(14, 0, 0))
                return (false, "Saturday drop-off hours are 08h00 to 14h00.");
        }
        else if (dayOfWeek == DayOfWeek.Sunday)
        {
            return (false, "Drop-offs are closed on Sundays.");
        }

        return (true, "Valid drop-off business hours.");
    }
}
