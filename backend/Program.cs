using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Hubs;
using AuctionSystem.Api.Models;
using AuctionSystem.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
builder.Services.AddDbContext<AuctionDbContext>(options =>
{
    if (dbProvider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
    {
        options.UseNpgsql(builder.Configuration.GetConnectionString("PostgresConnection") ?? throw new InvalidOperationException("Connection string 'PostgresConnection' not found."));
    }
    else if (dbProvider.Equals("MySQL", StringComparison.OrdinalIgnoreCase))
    {
        throw new NotSupportedException("MySQL provider requires Pomelo.EntityFrameworkCore.MySql package. Install it first.");
    }
    else
    {
        options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=auction.db");
    }
});

builder.Services.AddScoped<BiddingService>();
builder.Services.AddSingleton<ResourceLockManager>();
builder.Services.AddScoped<SellerQualificationService>();
builder.Services.AddHostedService<AuctionExpirationWorker>();

builder.Services.AddSignalR();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.WithOrigins("http://localhost:3000", "http://localhost:3001")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

// Auto-migrate/create database and seed on startup
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AuctionDbContext>();
    await SeedDatabaseAsync(db);
}

// Configure the HTTP request pipeline
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("CorsPolicy");
app.UseStaticFiles();
app.UseHttpsRedirection();

// SignalR Hub mapping
app.MapHub<AuctionHub>("/hubs/auctions");

// Minimal API Routes Mapping
var api = app.MapGroup("/api");

// 1. GET /api/auctions - Get all auctions, users, watchlists, and currentUser
api.MapGet("/auctions", async (AuctionDbContext db) =>
{
    var listings = await db.Listings
        .Include(l => l.Bids)
        .Include(l => l.AutoBids)
        .ToListAsync();

    var users = await db.Users.ToListAsync();
    var watchlistsDb = await db.Watchlists.ToListAsync();
    var watchlistsDict = watchlistsDb
        .GroupBy(w => w.UserId)
        .ToDictionary(g => g.Key, g => g.Select(w => w.ListingId).ToList());

    var activeRates = await db.CommissionRateHistories
        .OrderByDescending(c => c.EffectiveFrom)
        .FirstOrDefaultAsync();

    var currentUser = users.FirstOrDefault(u => u.Id == LiveConfig.CurrentUserId);

    return Results.Ok(new
    {
        listings = listings.Select(l => new
        {
            id = l.Id,
            title = l.Title,
            description = l.Description,
            category = l.Category,
            startingBid = l.StartingBid,
            currentBid = l.CurrentBid,
            sellerId = l.SellerId,
            highBidder = l.HighBidderId,
            startTime = l.StartTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            endTime = l.EndTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            status = l.Status,
            image = l.Image,
            images = l.Images,
            consignmentFormRef = l.ConsignmentFormRef,
            version = l.Version,
            bids = l.Bids.OrderBy(b => b.Timestamp).Select(b => new
            {
                userId = b.UserId,
                userName = users.FirstOrDefault(u => u.Id == b.UserId)?.Name ?? "Unknown Bidder",
                amount = b.Amount,
                timestamp = b.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                isAutoBid = b.IsAutoBid
            }).ToList()
        }).ToList(),
        currentUser = currentUser?.Id,
        watchlists = watchlistsDict,
        users = users.Select(u => new
        {
            id = u.Id,
            name = u.Name,
            email = u.Email,
            role = u.Role,
            idNumber = u.IdNumber,
            isBuyer = u.IsBuyer,
            isSeller = u.IsSeller,
            accountStatus = u.AccountStatus,
            bankName = u.BankName,
            accountHolder = u.AccountHolder,
            accountNumber = u.AccountNumber,
            cellPhoneNumber = u.CellPhoneNumber,
            sellerAgreementSigned = u.SellerAgreementSigned,
            masterAgreementRef = u.MasterAgreementRef
        }).ToList(),
        activeConfig = activeRates != null ? new
        {
            buyerPremiumRate = activeRates.BuyerPremiumRate,
            sellerCommissionRate = activeRates.SellerCommissionRate,
            vatRate = activeRates.VatRate
        } : null
    });
});

// 2. POST /api/auctions - Create a new auction listing (Admin Only upon Physical Consignment Intake)
api.MapPost("/auctions", async (CreateListingRequest request, AuctionDbContext db, SellerQualificationService qualificationService) =>
{
    var activeAdminUser = LiveConfig.CurrentUserId;
    var adminUser = await db.Users.FirstOrDefaultAsync(u => u.Id == activeAdminUser);

    if (adminUser == null || (adminUser.Role != "admin" && !adminUser.IsAdmin))
    {
        return Results.Json(new { error = "Unauthorized: Auction lots can only be created and published by Administrators upon physical warehouse intake." }, statusCode: 403);
    }

    var targetSellerId = !string.IsNullOrWhiteSpace(request.SellerId) ? request.SellerId : activeAdminUser;
    var seller = await db.Users.FirstOrDefaultAsync(u => u.Id == targetSellerId);
    if (seller == null)
    {
        return Results.BadRequest(new { error = "Selected consignor (seller) account does not exist." });
    }

    var qual = await qualificationService.CheckQualificationAsync(seller.Id);
    if (!qual.CanSell)
    {
        return Results.BadRequest(new { error = $"Consignor {seller.Name} is not yet fully qualified to sell: {qual.Reason}" });
    }

    if (string.IsNullOrEmpty(request.Title) || string.IsNullOrEmpty(request.Description) ||
        string.IsNullOrEmpty(request.Category) || request.StartingBid <= 0 ||
        string.IsNullOrEmpty(request.DurationMinutes))
    {
        return Results.BadRequest(new { error = "All fields (Title, Description, Category, Starting Bid, Duration) are required." });
    }

    var listingCount = await db.Listings.CountAsync();
    var newLotId = $"lot-{100 + listingCount + 1}";
    var now = DateTime.UtcNow;

    DateTime startTime = now;
    DateTime endTime;

    if (request.DurationMinutes == "weekly")
    {
        var weekly = GetWeeklyAuctionWindow(now);
        startTime = weekly.StartTime;
        endTime = weekly.EndTime;
    }
    else
    {
        if (double.TryParse(request.DurationMinutes, out double minutes))
        {
            endTime = now.AddMinutes(minutes);
        }
        else
        {
            return Results.BadRequest(new { error = "Invalid duration value" });
        }
    }

    var imageList = (request.Images != null && request.Images.Count > 0)
        ? request.Images
        : new List<string> { "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80" };

    var newListing = new Listing
    {
        Id = newLotId,
        Title = request.Title,
        Description = request.Description,
        Category = request.Category,
        StartingBid = request.StartingBid,
        CurrentBid = request.StartingBid,
        SellerId = seller.Id,
        StartTime = startTime,
        EndTime = endTime,
        Status = "active",
        Image = imageList.First(),
        ImagesJson = System.Text.Json.JsonSerializer.Serialize(imageList),
        ConsignmentFormRef = !string.IsNullOrWhiteSpace(request.ConsignmentFormRef) ? request.ConsignmentFormRef : $"SIS-{DateTime.UtcNow:yyyyMMdd}-{listingCount + 1}",
        Version = 1
    };

    db.Listings.Add(newListing);
    await db.SaveChangesAsync();

    // Link batch item to the newly created listing if batchItemId was provided
    if (!string.IsNullOrWhiteSpace(request.BatchItemId))
    {
        var batchItem = await db.ConsignmentBatchItems.FirstOrDefaultAsync(i => i.Id == request.BatchItemId);
        if (batchItem != null)
        {
            batchItem.LinkedListingId = newListing.Id;
            batchItem.Status = "published";
            await db.SaveChangesAsync();
        }
    }

    return Results.Ok(new
    {
        success = true,
        listing = new
        {
            id = newListing.Id,
            title = newListing.Title,
            description = newListing.Description,
            category = newListing.Category,
            image = newListing.Image,
            images = newListing.Images,
            consignmentFormRef = newListing.ConsignmentFormRef,
            startingBid = newListing.StartingBid,
            currentBid = newListing.CurrentBid,
            highBidder = newListing.HighBidderId,
            startTime = newListing.StartTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            endTime = newListing.EndTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            sellerId = newListing.SellerId,
            status = newListing.Status,
            bids = new List<object>(),
            autoBids = new List<object>()
        }
    });
});

// 2b. POST /api/uploads - Upload multi-part image files
api.MapPost("/uploads", async (HttpContext context) =>
{
    if (!context.Request.HasFormContentType)
    {
        return Results.BadRequest(new { error = "Request must be multipart/form-data." });
    }

    var form = await context.Request.ReadFormAsync();
    var files = form.Files;

    if (files.Count == 0)
    {
        return Results.BadRequest(new { error = "No files uploaded." });
    }

    var uploadsFolder = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");
    if (!Directory.Exists(uploadsFolder))
    {
        Directory.CreateDirectory(uploadsFolder);
    }

    var savedUrls = new List<string>();
    var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif" };

    foreach (var file in files)
    {
        if (file.Length == 0) continue;

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowedExtensions.Contains(ext))
        {
            return Results.BadRequest(new { error = $"Unsupported file extension '{ext}'. Allowed: jpg, jpeg, png, webp, gif." });
        }

        var uniqueFileName = $"{Guid.NewGuid():N}_{Path.GetFileNameWithoutExtension(file.FileName)}{ext}";
        var filePath = Path.Combine(uploadsFolder, uniqueFileName);

        using (var stream = new FileStream(filePath, FileMode.Create))
        {
            await file.CopyToAsync(stream);
        }

        savedUrls.Add($"/uploads/{uniqueFileName}");
    }

    return Results.Ok(new { urls = savedUrls });
}).DisableAntiforgery();

// 3. POST /api/auctions/{id}/bid - Place a manual bid or register/update an auto-bid
api.MapPost("/auctions/{id}/bid", async (string id, BidRequest request, BiddingService biddingService, IHubContext<AuctionHub> hubContext, AuctionDbContext db) =>
{
    if (request.Amount <= 0)
    {
        return Results.BadRequest(new { error = "Valid bid amount is required" });
    }

    try
    {
        BidResult result;
        if (request.IsAutoBid)
        {
            result = await biddingService.SetupAutoBidAsync(id, LiveConfig.CurrentUserId, request.Amount);
        }
        else
        {
            result = await biddingService.PlaceBidAsync(id, LiveConfig.CurrentUserId, request.Amount, request.ExpectedVersion);
        }

        if (result.Success)
        {
            // Load up-to-date listing with bids to broadcast
            var lot = await db.Listings
                .Include(l => l.Bids)
                .Include(l => l.AutoBids)
                .FirstOrDefaultAsync(l => l.Id == id);

            if (lot != null)
            {
                var users = await db.Users.ToListAsync();
                var formattedBids = lot.Bids.OrderBy(b => b.Timestamp).Select(b => new
                {
                    userId = b.UserId,
                    userName = users.FirstOrDefault(u => u.Id == b.UserId)?.Name ?? "Unknown Bidder",
                    amount = b.Amount,
                    timestamp = b.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    isAutoBid = b.IsAutoBid
                }).ToList();

                // Broadcast bid to all connected clients
                await hubContext.Clients.All.SendAsync("ReceiveBid", new
                {
                    auctionId = id,
                    highBidder = lot.HighBidderId,
                    currentBid = lot.CurrentBid,
                    bids = formattedBids,
                    endTime = lot.EndTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    sniperTriggered = result.SniperTriggered,
                    version = lot.Version
                });
            }
        }

        return Results.Ok(new
        {
            success = result.Success,
            highBidder = result.HighBidder,
            currentBid = result.CurrentBid,
            sniperTriggered = result.SniperTriggered,
            wasOutbidByAuto = result.WasOutbidByAuto,
            message = result.Message
        });
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Json(new { error = "Conflict: Another bid has been registered. Please refresh." }, statusCode: 409);
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

// 4. POST /api/auctions/{id}/watch - Toggle watchlist for the current user
api.MapPost("/auctions/{id}/watch", async (string id, AuctionDbContext db) =>
{
    try
    {
        var userId = LiveConfig.CurrentUserId;
        var existing = await db.Watchlists.FirstOrDefaultAsync(w => w.UserId == userId && w.ListingId == id);
        bool watched = false;

        if (existing != null)
        {
            db.Watchlists.Remove(existing);
        }
        else
        {
            db.Watchlists.Add(new Watchlist { UserId = userId, ListingId = id });
            watched = true;
        }

        await db.SaveChangesAsync();

        var userWatchlist = await db.Watchlists
            .Where(w => w.UserId == userId)
            .Select(w => w.ListingId)
            .ToListAsync();

        return Results.Ok(new { success = true, watched, watchlist = userWatchlist });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

// 5. GET /api/invoices - Get invoices/payouts for the current user (supporting dual views and snapshot rates)
api.MapGet("/invoices", async (AuctionDbContext db) =>
{
    try
    {
        var currentUser = LiveConfig.CurrentUserId;
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == currentUser);

        if (user == null)
        {
            return Results.NotFound(new { error = "User not found" });
        }

        List<Invoice> userInvoices;
        if (user.Role == "admin")
        {
            userInvoices = await db.Invoices.Include(i => i.Auction).ToListAsync();
        }
        else
        {
            // Non-exclusive: see buyer invoices where they are the buyer OR seller payouts where they are the seller
            userInvoices = await db.Invoices
                .Include(i => i.Auction)
                .Where(i => i.BuyerId == currentUser || i.SellerId == currentUser)
                .ToListAsync();
        }

        var formattedInvoices = userInvoices.Select(i => new
        {
            id = i.Id,
            auctionId = i.AuctionId,
            auctionTitle = i.Auction?.Title ?? "Unknown Auction",
            buyerId = i.BuyerId,
            buyerName = db.Users.FirstOrDefault(u => u.Id == i.BuyerId)?.Name ?? "Unknown Buyer",
            sellerId = i.SellerId ?? i.Auction?.SellerId ?? "",
            sellerName = db.Users.FirstOrDefault(u => u.Id == (i.SellerId ?? i.Auction!.SellerId))?.Name ?? "Unknown Seller",
            invoiceType = i.InvoiceType,
            appliedBuyerRate = i.AppliedBuyerRate,
            appliedSellerRate = i.AppliedSellerRate,
            appliedVatRate = i.AppliedVatRate,
            finalBidPrice = i.FinalBidPrice,
            commission = i.Commission,
            vat = i.Vat,
            totalAmount = i.TotalAmount,
            status = i.Status,
            createdAt = i.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            paidAt = i.PaidAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
        }).ToList();

        return Results.Ok(new { invoices = formattedInvoices });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

// 6. POST /api/invoices - Pay a buyer invoice & automatically settle the corresponding seller payout
api.MapPost("/invoices", async (PayInvoiceRequest request, AuctionDbContext db, IHubContext<AuctionHub> hubContext) =>
{
    if (string.IsNullOrEmpty(request.InvoiceId))
    {
        return Results.BadRequest(new { error = "Invoice ID is required" });
    }

    var invoice = await db.Invoices.Include(i => i.Auction).FirstOrDefaultAsync(i => i.Id == request.InvoiceId);
    if (invoice == null)
    {
        return Results.NotFound(new { error = "Invoice not found" });
    }

    var currentUser = LiveConfig.CurrentUserId;
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == currentUser);

    if (invoice.BuyerId != currentUser && user?.Role != "admin")
    {
        return Results.Json(new { error = "Unauthorized to pay this invoice" }, statusCode: 403);
    }

    invoice.Status = "paid";
    invoice.PaidAt = DateTime.UtcNow;

    // Transition banned buyer to PendingAdminReinstatement upon paying invoice
    var buyerUser = await db.Users.FirstOrDefaultAsync(u => u.Id == invoice.BuyerId);
    if (buyerUser != null && buyerUser.AccountStatus == "Banned")
    {
        buyerUser.AccountStatus = "PendingAdminReinstatement";
        buyerUser.DeactivationReason = "Debt Settled: All overdue invoices paid. Pending manual admin reinstatement review.";
    }

    // Automatic payout settlement upon invoice payment
    Invoice? linkedPayout = null;
    if (invoice.InvoiceType == "buyer_invoice")
    {
        linkedPayout = await db.Invoices.FirstOrDefaultAsync(i => i.AuctionId == invoice.AuctionId && i.InvoiceType == "seller_payout");
        if (linkedPayout != null)
        {
            linkedPayout.Status = "settled";
            linkedPayout.PaidAt = DateTime.UtcNow;
        }
    }

    await db.SaveChangesAsync();

    // Broadcast SignalR updates
    await hubContext.Clients.All.SendAsync("InvoicePaid", new
    {
        invoiceId = invoice.Id,
        status = invoice.Status,
        paidAt = invoice.PaidAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        linkedPayoutId = linkedPayout?.Id,
        linkedPayoutStatus = linkedPayout?.Status
    });

    return Results.Ok(new
    {
        success = true,
        invoice = new
        {
            id = invoice.Id,
            auctionId = invoice.AuctionId,
            buyerId = invoice.BuyerId,
            finalBidPrice = invoice.FinalBidPrice,
            commission = invoice.Commission,
            vat = invoice.Vat,
            totalAmount = invoice.TotalAmount,
            status = invoice.Status,
            createdAt = invoice.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            paidAt = invoice.PaidAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
        }
    });
});

// 6b. GET /api/admin/commission-rates - Get historical audit trail of commission rates
api.MapGet("/admin/commission-rates", async (AuctionDbContext db) =>
{
    var rates = await db.CommissionRateHistories
        .OrderByDescending(r => r.EffectiveFrom)
        .ToListAsync();
    return Results.Ok(new { rates });
});

// 6c. POST /api/admin/commission-rates - Modify global commission rates and record in history
api.MapPost("/admin/commission-rates", async (UpdateCommissionRatesRequest request, AuctionDbContext db) =>
{
    var currentUser = LiveConfig.CurrentUserId;
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == currentUser);

    if (user == null || user.Role != "admin")
    {
        return Results.Json(new { error = "Unauthorized: Only administrators can update commission rates" }, statusCode: 403);
    }

    if (request.BuyerPremiumRate < 0 || request.SellerCommissionRate < 0 || request.VatRate < 0)
    {
        return Results.BadRequest(new { error = "Rates cannot be negative" });
    }

    var newHistoryRecord = new CommissionRateHistory
    {
        BuyerPremiumRate = request.BuyerPremiumRate,
        SellerCommissionRate = request.SellerCommissionRate,
        VatRate = request.VatRate,
        Note = string.IsNullOrEmpty(request.Note) ? "Updated by administrator" : request.Note,
        CreatedByAdminId = currentUser,
        EffectiveFrom = DateTime.UtcNow
    };

    db.CommissionRateHistories.Add(newHistoryRecord);
    await db.SaveChangesAsync();

    return Results.Ok(new { success = true, currentRate = newHistoryRecord });
});

// 7. GET /api/users - Get all simulated users & current user switching details
api.MapGet("/users", async (AuctionDbContext db) =>
{
    var users = await db.Users.ToListAsync();
    var currentUser = users.FirstOrDefault(u => u.Id == LiveConfig.CurrentUserId);
    return Results.Ok(new
    {
        currentUser = currentUser != null ? new
        {
            id = currentUser.Id,
            name = currentUser.Name,
            email = currentUser.Email,
            role = currentUser.Role,
            idNumber = currentUser.IdNumber
        } : null,
        allUsers = users.Select(u => new
        {
            id = u.Id,
            name = u.Name,
            email = u.Email,
            role = u.Role,
            idNumber = u.IdNumber
        }).ToList()
    });
});

// 7b. POST /api/auth/register - Public User Account Registration (Unified Trader Account)
api.MapPost("/auth/register", async (AuctionSystem.Api.DTOs.RegisterUserRequest request, AuctionDbContext db) =>
{
    if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.IdNumber))
    {
        return Results.BadRequest(new { error = "Full Name, Email Address, and SA ID Number are required." });
    }

    var existingEmail = await db.Users.AnyAsync(u => u.Email.ToLower() == request.Email.ToLower().Trim());
    if (existingEmail)
    {
        return Results.BadRequest(new { error = "An account with this email address already exists." });
    }

    var newUser = new User
    {
        Id = Guid.NewGuid().ToString(),
        Name = request.Name.Trim(),
        Email = request.Email.ToLower().Trim(),
        IdNumber = request.IdNumber.Trim(),
        CellPhoneNumber = request.CellPhoneNumber?.Trim() ?? "",
        Address = request.Address?.Trim(),
        BankName = request.BankName?.Trim(),
        AccountHolder = request.AccountHolder?.Trim(),
        AccountNumber = request.AccountNumber?.Trim(),
        Role = "trader",
        IsBuyer = true,
        IsSeller = false,
        IsAdmin = false,
        AccountStatus = "Approved",
        IsAdminApproved = true,
        IsDocumentCertified = true
    };

    db.Users.Add(newUser);
    await db.SaveChangesAsync();

    // Auto log in newly registered user
    LiveConfig.CurrentUserId = newUser.Id;

    return Results.Ok(new
    {
        success = true,
        message = "User account registered successfully.",
        user = new
        {
            id = newUser.Id,
            name = newUser.Name,
            email = newUser.Email,
            role = newUser.Role,
            idNumber = newUser.IdNumber,
            isBuyer = newUser.IsBuyer,
            isSeller = newUser.IsSeller,
            isAdmin = newUser.IsAdmin,
            accountStatus = newUser.AccountStatus
        }
    });
});

// 8. POST /api/users - Switch current simulated user
api.MapPost("/users", async (SwitchUserRequest request, AuctionDbContext db) =>
{
    if (string.IsNullOrEmpty(request.UserId))
    {
        return Results.BadRequest(new { error = "User ID is required" });
    }

    var userExists = await db.Users.AnyAsync(u => u.Id == request.UserId);
    if (!userExists)
    {
        return Results.NotFound(new { error = "User does not exist" });
    }

    LiveConfig.CurrentUserId = request.UserId;

    var currentUserObj = await db.Users.FirstOrDefaultAsync(u => u.Id == request.UserId);
    return Results.Ok(new
    {
        success = true,
        currentUser = new
        {
            id = currentUserObj!.Id,
            name = currentUserObj.Name,
            email = currentUserObj.Email,
            role = currentUserObj.Role,
            idNumber = currentUserObj.IdNumber
        }
    });
});

// 10. GET /api/users/me/seller-qualification - Check current seller qualification status
api.MapGet("/users/me/seller-qualification", async (SellerQualificationService qualificationService) =>
{
    var status = await qualificationService.CheckQualificationAsync(LiveConfig.CurrentUserId);
    return Results.Ok(status);
});

// 10b. GET /api/users/{id}/consignor-profile - Fetch consignor profile for admin auto-lookup
api.MapGet("/users/{id}/consignor-profile", async (string id, AuctionDbContext db, SellerQualificationService qualificationService) =>
{
    var user = await db.Users
        .FirstOrDefaultAsync(u => u.Id == id || u.Name.ToLower() == id.ToLower() || u.Email.ToLower() == id.ToLower());
        
    if (user == null)
    {
        return Results.NotFound(new { error = "Consignor not found" });
    }

    var qual = await qualificationService.CheckQualificationAsync(user.Id);
    var activeLotCount = await db.Listings.CountAsync(l => l.SellerId == user.Id && l.Status == "active");

    var maskedAccount = !string.IsNullOrEmpty(user.AccountNumber) && user.AccountNumber.Length > 4
        ? $"•••• {user.AccountNumber.Substring(user.AccountNumber.Length - 4)}"
        : user.AccountNumber ?? "Not Provided";

    return Results.Ok(new
    {
        id = user.Id,
        name = user.Name,
        email = user.Email,
        idNumber = user.IdNumber,
        bankName = user.BankName ?? "Not Provided",
        accountHolder = user.AccountHolder ?? "Not Provided",
        maskedAccountNumber = maskedAccount,
        sellerAgreementSigned = user.SellerAgreementSigned,
        masterAgreementRef = user.MasterAgreementRef ?? "SIS-2026-001",
        sellerAgreementSignedAt = user.SellerAgreementSignedAt?.ToString("yyyy-MM-dd HH:mm") ?? "Active",
        ficaStatus = user.AccountStatus,
        canSell = qual.CanSell,
        qualificationReason = qual.Reason,
        activeLotCount = activeLotCount
    });
});

// 11. POST /api/users/me/seller-agreement - Submit digital seller agreement with canvas signature
api.MapPost("/users/me/seller-agreement", async (SubmitSellerAgreementRequest request, AuctionDbContext db) =>
{
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == LiveConfig.CurrentUserId);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    if (string.IsNullOrEmpty(request.DigitalSignatureBase64))
    {
        return Results.BadRequest(new { error = "Digital canvas signature is required." });
    }

    if (string.IsNullOrEmpty(request.BankName) || string.IsNullOrEmpty(request.AccountHolder) || string.IsNullOrEmpty(request.AccountNumber))
    {
        return Results.BadRequest(new { error = "Complete banking details are required." });
    }

    user.BankName = request.BankName;
    user.AccountHolder = request.AccountHolder;
    user.AccountNumber = request.AccountNumber;
    user.CellPhoneNumber = request.CellPhoneNumber;
    user.SubmittedSellerForm = true;
    user.SellerAgreementSigned = true;
    user.MasterAgreementRef = $"SIS-{DateTime.UtcNow:yyyyMMdd}-{user.Id}";
    user.SellerAgreementSignedAt = DateTime.UtcNow;

    var agreement = new SellerAgreement
    {
        Id = Guid.NewGuid().ToString(),
        SellerId = user.Id,
        SignedAt = DateTime.UtcNow,
        DigitalSignatureBase64 = request.DigitalSignatureBase64,
        IpAddress = "127.0.0.1",
        AckCommissionAndVat = true,
        AckPayoutWindow = true,
        AckNonReserve = true,
        AckAutoRelistUnsold = true,
        AckUnpaidBuyerRelist = true,
        AckRefundAdminFee = true,
        AckReceivedInfoLetter = true,
        BankName = request.BankName,
        AccountHolder = request.AccountHolder,
        AccountNumber = request.AccountNumber,
        CellPhoneNumber = request.CellPhoneNumber ?? ""
    };

    if (request.InventoryItems != null)
    {
        foreach (var item in request.InventoryItems)
        {
            agreement.InventoryItems.Add(new SellerInventoryItem
            {
                Id = Guid.NewGuid().ToString(),
                SellerAgreementId = agreement.Id,
                Description = item.Description,
                Quantity = item.Quantity,
                ConditionOrFaults = item.ConditionOrFaults
            });
        }
    }

    db.SellerAgreements.Add(agreement);
    await db.SaveChangesAsync();

    return Results.Ok(new { 
        success = true, 
        message = "Master seller agreement signed and submitted successfully.",
        masterAgreementRef = user.MasterAgreementRef
    });
});

// 12. POST /api/users/me/documents - Upload certified document
api.MapPost("/users/me/documents", async (UploadDocumentRequest request, AuctionDbContext db) =>
{
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == LiveConfig.CurrentUserId);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    var doc = new CertifiedDocument
    {
        Id = Guid.NewGuid().ToString(),
        UserId = user.Id,
        DocumentType = request.DocumentType, // "ID" | "ProofOfAddress" | "SellerInfoSheet" | "FICA"
        FilePath = request.FilePath,
        Status = "Pending",
        SubmittedAt = DateTime.UtcNow
    };

    user.AccountStatus = "PendingAdminApproval";
    db.CertifiedDocuments.Add(doc);
    await db.SaveChangesAsync();

    return Results.Ok(new { success = true, message = "Document submitted for admin verification." });
});

// 13. GET /api/admin/pending-approvals - List pending account and document approvals (Admin only)
api.MapGet("/admin/pending-approvals", async (AuctionDbContext db) =>
{
    var pendingUsers = await db.Users
        .Include(u => u.Documents)
        .Include(u => u.SellerAgreements)
        .Where(u => u.AccountStatus == "PendingAdminApproval" || u.AccountStatus == "PendingDocumentSubmission" || u.Documents.Any(d => d.Status == "Pending"))
        .Select(u => new
        {
            u.Id,
            u.Name,
            u.Email,
            u.IdNumber,
            u.AccountStatus,
            u.IsDocumentCertified,
            u.SubmittedSellerForm,
            u.BankName,
            u.AccountHolder,
            u.AccountNumber,
            documents = u.Documents.Select(d => new
            {
                d.Id,
                d.DocumentType,
                d.FilePath,
                d.Status,
                d.SubmittedAt
            })
        }).ToListAsync();

    return Results.Ok(pendingUsers);
});

// 14. POST /api/admin/users/{userId}/approve - Approve user account & documents
api.MapPost("/admin/users/{userId}/approve", async (string userId, AuctionDbContext db) =>
{
    var user = await db.Users.Include(u => u.Documents).FirstOrDefaultAsync(u => u.Id == userId);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    user.AccountStatus = "Approved";
    user.IsAdminApproved = true;
    user.IsDocumentCertified = true;

    foreach (var doc in user.Documents.Where(d => d.Status == "Pending"))
    {
        doc.Status = "Approved";
        doc.ReviewedAt = DateTime.UtcNow;
        doc.ReviewedByUserId = LiveConfig.CurrentUserId;
    }

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = $"User {user.Name} account approved successfully." });
});

// 15. POST /api/admin/users/{userId}/reject - Reject user account
api.MapPost("/admin/users/{userId}/reject", async (string userId, RejectUserRequest request, AuctionDbContext db) =>
{
    var user = await db.Users.Include(u => u.Documents).FirstOrDefaultAsync(u => u.Id == userId);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    user.AccountStatus = "Rejected";
    user.IsAdminApproved = false;
    user.DeactivationReason = request.Reason;

    foreach (var doc in user.Documents.Where(d => d.Status == "Pending"))
    {
        doc.Status = "Rejected";
        doc.AdminNotes = request.Reason;
        doc.ReviewedAt = DateTime.UtcNow;
        doc.ReviewedByUserId = LiveConfig.CurrentUserId;
    }

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = $"User {user.Name} account rejected." });
});

// 15b. POST /api/admin/users/{userId}/reinstate - Manually reinstate a banned or pending reinstatement user (Admin only)
api.MapPost("/admin/users/{userId}/reinstate", async (string userId, AuctionDbContext db) =>
{
    var adminUser = await db.Users.FirstOrDefaultAsync(u => u.Id == LiveConfig.CurrentUserId);
    if (adminUser?.Role != "admin")
    {
        return Results.Json(new { error = "Admin privileges required." }, statusCode: 403);
    }

    var targetUser = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
    if (targetUser == null) return Results.NotFound(new { error = "User not found" });

    // Validate no unpaid overdue invoices remain
    var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);
    var overdueCount = await db.Invoices
        .Where(i => i.BuyerId == userId && i.Status == "unpaid" && i.CreatedAt <= sevenDaysAgo)
        .CountAsync();

    if (overdueCount > 0)
    {
        return Results.BadRequest(new { error = $"Cannot reinstate user: {overdueCount} overdue unpaid invoice(s) exist. Outstanding debt must be paid first." });
    }

    targetUser.AccountStatus = "Approved";
    targetUser.HasLatePayments = false;
    targetUser.IsAdminApproved = true;
    targetUser.DeactivationReason = null;

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = $"User {targetUser.Name} account reinstated successfully." });
});

// 15c. POST /api/admin/users/{userId}/promote-admin - Promote approved trader to Admin status (Admin only)
api.MapPost("/admin/users/{userId}/promote-admin", async (string userId, AuctionDbContext db) =>
{
    var adminUser = await db.Users.FirstOrDefaultAsync(u => u.Id == LiveConfig.CurrentUserId);
    if (adminUser?.Role != "admin")
    {
        return Results.Json(new { error = "Admin privileges required." }, statusCode: 403);
    }

    var targetUser = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
    if (targetUser == null) return Results.NotFound(new { error = "User not found" });

    targetUser.Role = "admin";
    targetUser.IsAdmin = true;
    targetUser.IsBuyer = false; // Enforce Conflict of Interest protection
    targetUser.IsSeller = true;

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = $"User {targetUser.Name} promoted to Administrator successfully." });
});

// 16. GET /api/settings/banking - Retrieve active system trust account and support settings
api.MapGet("/settings/banking", async (AuctionDbContext db) =>
{
    var settings = await db.SystemSettings.FirstOrDefaultAsync();
    if (settings == null)
    {
        settings = new SystemSettings();
        db.SystemSettings.Add(settings);
        await db.SaveChangesAsync();
    }
    return Results.Ok(settings);
});

// 17. PUT /api/admin/settings/banking - Update system trust account & support settings (Admin only)
api.MapPut("/admin/settings/banking", async (UpdateBankingSettingsRequest request, AuctionDbContext db) =>
{
    var currentUser = LiveConfig.CurrentUserId;
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == currentUser);
    if (user?.Role != "admin")
    {
        return Results.Json(new { error = "Admin privileges required." }, statusCode: 403);
    }

    var settings = await db.SystemSettings.FirstOrDefaultAsync();
    if (settings == null)
    {
        settings = new SystemSettings();
        db.SystemSettings.Add(settings);
    }

    if (!string.IsNullOrEmpty(request.BankName)) settings.BankName = request.BankName;
    if (!string.IsNullOrEmpty(request.AccountName)) settings.AccountName = request.AccountName;
    if (!string.IsNullOrEmpty(request.AccountNumber)) settings.AccountNumber = request.AccountNumber;
    if (!string.IsNullOrEmpty(request.BranchCode)) settings.BranchCode = request.BranchCode;
    if (!string.IsNullOrEmpty(request.SwiftCode)) settings.SwiftCode = request.SwiftCode;
    if (!string.IsNullOrEmpty(request.SupportEmail)) settings.SupportEmail = request.SupportEmail;
    if (!string.IsNullOrEmpty(request.SupportPhone)) settings.SupportPhone = request.SupportPhone;
    settings.UpdatedAt = DateTime.UtcNow;

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, settings });
});

// 18. POST /api/consignment-batches - Seller creates a pre-declared consignment batch
api.MapPost("/consignment-batches", async (CreateConsignmentBatchRequest request, AuctionDbContext db) =>
{
    var userId = LiveConfig.CurrentUserId;
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    if (!user.SellerAgreementSigned)
    {
        return Results.BadRequest(new { error = "You must sign the Master Consignment Agreement before creating a consignment batch. Go to Dashboard → Seller Consignment Desk." });
    }

    if (request.Items == null || request.Items.Count == 0)
    {
        return Results.BadRequest(new { error = "At least one item is required in a consignment batch." });
    }

    // Generate unique ref code: D4A-YYYY-####
    var year = DateTime.UtcNow.Year;
    var batchCount = await db.ConsignmentBatches.CountAsync() + 1;
    var refCode = $"D4A-{year}-{batchCount:D4}";

    var batch = new ConsignmentBatch
    {
        SellerId = user.Id,
        RefCode = refCode,
        Status = "pending_dropoff",
        Notes = request.Notes
    };

    foreach (var item in request.Items)
    {
        if (string.IsNullOrWhiteSpace(item.Description)) continue;
        var imagesList = (item.Images != null && item.Images.Count > 0)
            ? item.Images
            : (!string.IsNullOrWhiteSpace(item.ImageUrl) ? new List<string> { item.ImageUrl } : new List<string>());

        batch.Items.Add(new ConsignmentBatchItem
        {
            Description = item.Description.Trim(),
            Quantity = item.Quantity > 0 ? item.Quantity : 1,
            ConditionOrFaults = item.ConditionOrFaults ?? "Not specified",
            EstimatedValue = item.EstimatedValue,
            ImageUrl = imagesList.FirstOrDefault(),
            ImagesJson = imagesList.Count > 0 ? System.Text.Json.JsonSerializer.Serialize(imagesList) : null
        });
    }

    if (batch.Items.Count == 0)
    {
        return Results.BadRequest(new { error = "At least one item with a valid description is required." });
    }

    db.ConsignmentBatches.Add(batch);
    await db.SaveChangesAsync();

    return Results.Ok(new
    {
        success = true,
        refCode = batch.RefCode,
        batchId = batch.Id,
        itemCount = batch.Items.Count,
        message = $"Consignment batch created successfully. Your reference code is: {batch.RefCode}. Present this code to the admin when you deliver your items to the warehouse."
    });
});

// 19. GET /api/consignment-batches/my - Seller views their own consignment batches
api.MapGet("/consignment-batches/my", async (AuctionDbContext db) =>
{
    var userId = LiveConfig.CurrentUserId;
    var batches = await db.ConsignmentBatches
        .Include(cb => cb.Items)
        .Where(cb => cb.SellerId == userId)
        .OrderByDescending(cb => cb.CreatedAt)
        .ToListAsync();

    return Results.Ok(batches.Select(b => new
    {
        id = b.Id,
        refCode = b.RefCode,
        status = b.Status,
        createdAt = b.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        receivedAt = b.ReceivedAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        notes = b.Notes,
        items = b.Items.Select(i => new
        {
            id = i.Id,
            description = i.Description,
            quantity = i.Quantity,
            conditionOrFaults = i.ConditionOrFaults,
            estimatedValue = i.EstimatedValue,
            imageUrl = i.ImageUrl,
            images = i.Images,
            linkedListingId = i.LinkedListingId,
            status = i.Status
        })
    }));
});

// 20. GET /api/consignment-batches/{refCode} - Admin looks up a batch by reference code
api.MapGet("/consignment-batches/{refCode}", async (string refCode, AuctionDbContext db) =>
{
    var batch = await db.ConsignmentBatches
        .Include(cb => cb.Seller)
        .Include(cb => cb.Items)
        .FirstOrDefaultAsync(cb => cb.RefCode.ToLower() == refCode.ToLower());

    if (batch == null)
    {
        return Results.NotFound(new { error = $"No consignment batch found with reference code '{refCode}'. Please verify the code with the seller." });
    }

    return Results.Ok(new
    {
        id = batch.Id,
        refCode = batch.RefCode,
        status = batch.Status,
        createdAt = batch.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        receivedAt = batch.ReceivedAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        notes = batch.Notes,
        seller = new
        {
            id = batch.Seller?.Id,
            name = batch.Seller?.Name,
            email = batch.Seller?.Email,
            masterAgreementRef = batch.Seller?.MasterAgreementRef
        },
        items = batch.Items.Select(i => new
        {
            id = i.Id,
            description = i.Description,
            quantity = i.Quantity,
            conditionOrFaults = i.ConditionOrFaults,
            estimatedValue = i.EstimatedValue,
            imageUrl = i.ImageUrl,
            images = i.Images,
            linkedListingId = i.LinkedListingId,
            status = i.Status
        })
    });
});

// 21. PUT /api/consignment-batches/{id}/receive - Admin marks a batch as physically received
api.MapPut("/consignment-batches/{id}/receive", async (string id, AuctionDbContext db) =>
{
    var adminUserId = LiveConfig.CurrentUserId;
    var adminUser = await db.Users.FirstOrDefaultAsync(u => u.Id == adminUserId);
    if (adminUser == null || adminUser.Role != "admin")
    {
        return Results.Json(new { error = "Admin privileges required to receive consignment batches." }, statusCode: 403);
    }

    var batch = await db.ConsignmentBatches
        .Include(cb => cb.Items)
        .FirstOrDefaultAsync(cb => cb.Id == id);

    if (batch == null) return Results.NotFound(new { error = "Batch not found" });

    batch.Status = "received";
    batch.ReceivedAt = DateTime.UtcNow;
    batch.ReceivedByAdminId = adminUser.Id;

    foreach (var item in batch.Items.Where(i => i.Status == "pending"))
    {
        item.Status = "received";
    }

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = $"Batch {batch.RefCode} marked as received. {batch.Items.Count} items verified." });
});

// 22. PUT /api/consignment-batches/{batchId}/items/{itemId} - Admin updates an item status
api.MapPut("/consignment-batches/{batchId}/items/{itemId}", async (string batchId, string itemId, UpdateBatchItemRequest request, AuctionDbContext db) =>
{
    var item = await db.ConsignmentBatchItems
        .FirstOrDefaultAsync(i => i.Id == itemId && i.BatchId == batchId);

    if (item == null) return Results.NotFound(new { error = "Batch item not found" });

    if (!string.IsNullOrEmpty(request.Status)) item.Status = request.Status;
    if (!string.IsNullOrEmpty(request.Description)) item.Description = request.Description;
    if (!string.IsNullOrEmpty(request.ConditionOrFaults)) item.ConditionOrFaults = request.ConditionOrFaults;

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true });
});

// 23. GET /api/users/{id}/seller-agreements - Admin views a seller's signed agreements (full detail)
api.MapGet("/users/{id}/seller-agreements", async (string id, AuctionDbContext db) =>
{
    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id);
    if (user == null) return Results.NotFound(new { error = "User not found" });

    var agreements = await db.SellerAgreements
        .Include(sa => sa.InventoryItems)
        .Where(sa => sa.SellerId == id)
        .OrderByDescending(sa => sa.SignedAt)
        .ToListAsync();

    return Results.Ok(agreements.Select(a => new
    {
        id = a.Id,
        signedAt = a.SignedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        digitalSignatureBase64 = a.DigitalSignatureBase64,
        ipAddress = a.IpAddress,
        bankName = a.BankName,
        accountHolder = a.AccountHolder,
        accountNumber = a.AccountNumber,
        cellPhoneNumber = a.CellPhoneNumber,
        terms = new
        {
            ackCommissionAndVat = a.AckCommissionAndVat,
            ackPayoutWindow = a.AckPayoutWindow,
            ackNonReserve = a.AckNonReserve,
            ackAutoRelistUnsold = a.AckAutoRelistUnsold,
            ackUnpaidBuyerRelist = a.AckUnpaidBuyerRelist,
            ackRefundAdminFee = a.AckRefundAdminFee,
            ackReceivedInfoLetter = a.AckReceivedInfoLetter
        },
        inventoryItems = a.InventoryItems.Select(i => new
        {
            description = i.Description,
            quantity = i.Quantity,
            conditionOrFaults = i.ConditionOrFaults
        })
    }));
});

app.Run();

// Local Expiration Scheduling & Seeding Functions (Top-level statements nested logic helper)

static (DateTime StartTime, DateTime EndTime) GetWeeklyAuctionWindow(DateTime now)
{
    var day = now.DayOfWeek;
    var hours = now.Hour;

    DateTime startTime = now;
    DateTime endTime = now;

    bool isInside = false;
    if (day == DayOfWeek.Friday && hours >= 17) isInside = true;
    if (day == DayOfWeek.Saturday) isInside = true;
    if (day == DayOfWeek.Sunday && hours < 17) isInside = true;

    if (isInside)
    {
        int daysSinceFriday = day == DayOfWeek.Sunday ? 2 : (int)day - 5;
        startTime = now.Date.AddDays(-daysSinceFriday).AddHours(17);
        int daysToSunday = day == DayOfWeek.Sunday ? 0 : 7 - (int)day;
        endTime = now.Date.AddDays(daysToSunday).AddHours(17);
    }
    else
    {
        int daysToFriday = ((int)DayOfWeek.Friday - (int)day + 7) % 7;
        if (daysToFriday == 0 && hours >= 17) daysToFriday = 7;

        startTime = now.Date.AddDays(daysToFriday).AddHours(17);
        endTime = startTime.AddDays(2);
    }

    return (DateTime.SpecifyKind(startTime, DateTimeKind.Utc), DateTime.SpecifyKind(endTime, DateTimeKind.Utc));
}

static async Task SeedDatabaseAsync(AuctionDbContext db)
{
    await db.Database.EnsureDeletedAsync();
    await db.Database.EnsureCreatedAsync();

    db.CommissionRateHistories.Add(new CommissionRateHistory
    {
        Id = "initial_config",
        BuyerPremiumRate = 0.10m,
        SellerCommissionRate = 0.08m,
        VatRate = 0.15m,
        EffectiveFrom = DateTime.UtcNow.AddDays(-30),
        CreatedByAdminId = "admin",
        Note = "Initial system rates"
    });
    await db.SaveChangesAsync();

    var users = new List<User>
    {
        new User { Id = "buyer_1", Name = "John Doe", Email = "john@auctionstrading.co.za", Role = "trader", IdNumber = "9001015012083", IsBuyer = true, IsSeller = true, AccountStatus = "Approved", IsDocumentCertified = true, SubmittedSellerForm = true, SellerAgreementSigned = true, MasterAgreementRef = "SIS-2026-002", SellerAgreementSignedAt = DateTime.UtcNow.AddDays(-30), BankName = "First National Bank", AccountHolder = "John Doe", AccountNumber = "62012345678" },
        new User { Id = "buyer_2", Name = "Jane Smith", Email = "jane@auctionstrading.co.za", Role = "trader", IdNumber = "9210155099081", IsBuyer = true, IsSeller = true, AccountStatus = "Approved", IsDocumentCertified = true, SubmittedSellerForm = true, BankName = "Standard Bank", AccountHolder = "Jane Smith", AccountNumber = "10987654321" },
        new User { Id = "seller_1", Name = "Alice Vance", Email = "alice@shop.co.za", Role = "trader", IdNumber = "8805205033087", IsBuyer = true, IsSeller = true, AccountStatus = "Approved", IsDocumentCertified = true, SubmittedSellerForm = true, SellerAgreementSigned = true, MasterAgreementRef = "SIS-2026-001", SellerAgreementSignedAt = DateTime.UtcNow.AddDays(-10), BankName = "Capitec Bank", AccountHolder = "Alice Vance", AccountNumber = "1543267890" },
        new User { Id = "user_banned", Name = "Bob Miller (Banned User)", Email = "bob@banned.co.za", Role = "trader", IdNumber = "8503125011082", IsBuyer = true, IsSeller = false, AccountStatus = "Banned", HasLatePayments = true, DeactivationReason = "Permanent Ban: Unpaid buyer invoice INV-9901 overdue by 14 days.", IsDocumentCertified = false, SubmittedSellerForm = false },
        new User { Id = "admin", Name = "Platform Administrator", Email = "admin@auctionsystem.co.za", Role = "admin", IsBuyer = false, IsSeller = true, IsAdmin = true, AccountStatus = "Approved", IsDocumentCertified = true, SubmittedSellerForm = true, SellerAgreementSigned = true, MasterAgreementRef = "SIS-2026-ADMIN", SellerAgreementSignedAt = DateTime.UtcNow.AddDays(-100) }
    };
    db.Users.AddRange(users);
    await db.SaveChangesAsync();

    var weekly = GetWeeklyAuctionWindow(DateTime.UtcNow);

    var lot101 = new Listing
    {
        Id = "lot-101",
        Title = "Industrial Power Generator 5.5KVA",
        Description = "Heavy-duty petrol generator, key start, low noise levels. Ideal for load shedding backups. Brand new in box with 1-year warranty.",
        Category = "Tools & Machinery",
        Image = "generator.jpg",
        StartingBid = 1500,
        CurrentBid = 2800,
        HighBidderId = "buyer_2",
        StartTime = weekly.StartTime,
        EndTime = weekly.EndTime,
        SellerId = "seller_1",
        Status = "active"
    };

    var lot102 = new Listing
    {
        Id = "lot-102",
        Title = "Professional Tool Chest (150 Pieces)",
        Description = "Chrome vanadium steel toolset in heavy-duty rolling chest. Includes socket sets, spanners, screwdrivers, and pliers. Lifetime warranty on hand tools.",
        Category = "Tools & Machinery",
        Image = "toolchest.jpg",
        StartingBid = 800,
        CurrentBid = 0,
        HighBidderId = null,
        StartTime = weekly.StartTime,
        EndTime = weekly.EndTime,
        SellerId = "seller_1",
        Status = "active"
    };

    var lot103 = new Listing
    {
        Id = "lot-103",
        Title = "Smart Home Security Kit (8 Cameras)",
        Description = "4K Ultra-HD wireless outdoor cameras, color night vision, active deterrence sirens, smart motion detection, and 2TB local storage hub.",
        Category = "Gadgets & Electronics",
        Image = "security.jpg",
        StartingBid = 1000,
        CurrentBid = 1200,
        HighBidderId = "buyer_1",
        StartTime = DateTime.UtcNow,
        EndTime = DateTime.UtcNow.AddMinutes(2),
        SellerId = "seller_1",
        Status = "active"
    };

    var lot104 = new Listing
    {
        Id = "lot-104",
        Title = "High-Spec Gaming Laptop RTX 4070",
        Description = "Intel Core i7 13th Gen, 16GB DDR5 RAM, 1TB NVMe SSD, 16-inch 165Hz Display, GeForce RTX 4070 8GB Graphics. Immaculate condition.",
        Category = "Gadgets & Electronics",
        Image = "laptop.jpg",
        StartingBid = 5000,
        CurrentBid = 11500,
        HighBidderId = "buyer_1",
        StartTime = DateTime.UtcNow.AddHours(-2),
        EndTime = DateTime.UtcNow.AddSeconds(-1),
        SellerId = "seller_1",
        Status = "closed"
    };

    db.Listings.AddRange(lot101, lot102, lot103, lot104);
    await db.SaveChangesAsync();

    db.Bids.AddRange(
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-101", UserId = "buyer_1", Amount = 1500, Timestamp = DateTime.UtcNow.AddMinutes(-20) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-101", UserId = "buyer_2", Amount = 1800, Timestamp = DateTime.UtcNow.AddMinutes(-15) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-101", UserId = "buyer_1", Amount = 2200, Timestamp = DateTime.UtcNow.AddMinutes(-10) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-101", UserId = "buyer_2", Amount = 2800, Timestamp = DateTime.UtcNow.AddMinutes(-5) }
    );

    db.Bids.AddRange(
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-103", UserId = "buyer_1", Amount = 1000, Timestamp = DateTime.UtcNow.AddMinutes(-10) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-103", UserId = "buyer_2", Amount = 1100, Timestamp = DateTime.UtcNow.AddMinutes(-5) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-103", UserId = "buyer_1", Amount = 1200, Timestamp = DateTime.UtcNow.AddMinutes(-1) }
    );

    db.Bids.AddRange(
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-104", UserId = "buyer_1", Amount = 6000, Timestamp = DateTime.UtcNow.AddHours(-1.5) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-104", UserId = "buyer_2", Amount = 8000, Timestamp = DateTime.UtcNow.AddHours(-1) },
        new Bid { Id = Guid.NewGuid().ToString(), ListingId = "lot-104", UserId = "buyer_1", Amount = 11500, Timestamp = DateTime.UtcNow.AddMinutes(-10) }
    );

    var finalBidPrice = 11500m;
    var commission = Math.Round(finalBidPrice * 0.10m, 2);
    var vat = Math.Round(commission * 0.15m, 2);
    var totalAmount = Math.Round(finalBidPrice + commission + vat, 2);

    db.Invoices.Add(new Invoice
    {
        Id = "INV-1001",
        AuctionId = "lot-104",
        BuyerId = "buyer_1",
        SellerId = "seller_1",
        InvoiceType = "buyer_invoice",
        AppliedBuyerRate = 0.10m,
        AppliedSellerRate = 0.08m,
        AppliedVatRate = 0.15m,
        FinalBidPrice = finalBidPrice,
        Commission = commission,
        Vat = vat,
        TotalAmount = totalAmount,
        Status = "unpaid",
        CreatedAt = DateTime.UtcNow.AddSeconds(-1)
    });

    var sellerFee = Math.Round(finalBidPrice * 0.08m, 2);
    var sellerVat = Math.Round(sellerFee * 0.15m, 2);
    var sellerTotal = Math.Round(finalBidPrice - sellerFee - sellerVat, 2);

    db.Invoices.Add(new Invoice
    {
        Id = "PAY-1001",
        AuctionId = "lot-104",
        BuyerId = "buyer_1",
        SellerId = "seller_1",
        InvoiceType = "seller_payout",
        AppliedBuyerRate = 0.10m,
        AppliedSellerRate = 0.08m,
        AppliedVatRate = 0.15m,
        FinalBidPrice = finalBidPrice,
        Status = "pending_buyer_payment",
        CreatedAt = DateTime.UtcNow.AddSeconds(-1)
    });

    db.Invoices.Add(new Invoice
    {
        Id = "INV-9901",
        AuctionId = "lot-104",
        BuyerId = "user_banned",
        SellerId = "seller_1",
        InvoiceType = "buyer_invoice",
        AppliedBuyerRate = 0.10m,
        AppliedSellerRate = 0.08m,
        AppliedVatRate = 0.15m,
        FinalBidPrice = 4500m,
        Commission = 450m,
        Vat = 67.50m,
        TotalAmount = 5017.50m,
        Status = "unpaid",
        CreatedAt = DateTime.UtcNow.AddDays(-14)
    });

    db.Watchlists.AddRange(
        new Watchlist { UserId = "buyer_1", ListingId = "lot-101" },
        new Watchlist { UserId = "buyer_1", ListingId = "lot-103" },
        new Watchlist { UserId = "buyer_2", ListingId = "lot-101" }
    );

    await db.SaveChangesAsync();
}

// ================= TYPE DECLARATIONS (Must be at the very bottom) =================

public static class LiveConfig
{
    public static string CurrentUserId = "buyer_1";
}

public record CreateListingRequest(
    string Title,
    string Description,
    string Category,
    decimal StartingBid,
    string DurationMinutes,
    string? SellerId,
    List<string>? Images,
    string? ConsignmentFormRef,
    string? BatchItemId
);

public record BidRequest(
    decimal Amount,
    bool IsAutoBid,
    int? ExpectedVersion
);

public record PayInvoiceRequest(string InvoiceId);

public record SwitchUserRequest(string UserId);

public record UpdateCommissionRatesRequest(
    decimal BuyerPremiumRate,
    decimal SellerCommissionRate,
    decimal VatRate,
    string Note
);

public record InventoryItemDto(
    string Description,
    int Quantity,
    string ConditionOrFaults
);

public record SubmitSellerAgreementRequest(
    string DigitalSignatureBase64,
    string BankName,
    string AccountHolder,
    string AccountNumber,
    string? CellPhoneNumber,
    List<InventoryItemDto>? InventoryItems
);

public record UploadDocumentRequest(
    string DocumentType,
    string FilePath
);

public record RejectUserRequest(
    string Reason
);

public record UpdateBankingSettingsRequest(
    string? BankName,
    string? AccountName,
    string? AccountNumber,
    string? BranchCode,
    string? SwiftCode,
    string? SupportEmail,
    string? SupportPhone
);

public record CreateConsignmentBatchRequest(
    List<ConsignmentBatchItemDto> Items,
    string? Notes
);

public record ConsignmentBatchItemDto(
    string Description,
    int Quantity,
    string? ConditionOrFaults,
    decimal EstimatedValue,
    string? ImageUrl,
    List<string>? Images
);

public record UpdateBatchItemRequest(
    string? Status,
    string? Description,
    string? ConditionOrFaults
);
