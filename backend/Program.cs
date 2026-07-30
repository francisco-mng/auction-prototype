using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Hubs;
using AuctionSystem.Api.Models;
using AuctionSystem.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container
builder.Services.AddDbContext<AuctionDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=auction.db"));

builder.Services.AddScoped<BiddingService>();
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

    var formattedListings = listings.Select(l => new
    {
        id = l.Id,
        title = l.Title,
        description = l.Description,
        category = l.Category,
        image = l.Image,
        reservePrice = l.ReservePrice,
        startingBid = l.StartingBid,
        currentBid = l.CurrentBid,
        highBidder = l.HighBidderId,
        bids = l.Bids.OrderBy(b => b.Timestamp).Select(b => new
        {
            userId = b.UserId,
            userName = users.FirstOrDefault(u => u.Id == b.UserId)?.Name ?? "Unknown Bidder",
            amount = b.Amount,
            timestamp = b.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            isAutoBid = b.IsAutoBid
        }).ToList(),
        startTime = l.StartTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        endTime = l.EndTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
        sellerId = l.SellerId,
        status = l.Status,
        autoBids = l.AutoBids.Select(ab => new
        {
            userId = ab.UserId,
            maxAmount = ab.MaxAmount
        }).ToList()
    }).ToList();

    return Results.Ok(new
    {
        listings = formattedListings,
        currentUser = LiveConfig.CurrentUserId,
        watchlists = watchlistsDict,
        users = users.Select(u => new
        {
            id = u.Id,
            name = u.Name,
            email = u.Email,
            role = u.Role,
            idNumber = u.IdNumber
        }).ToList()
    });
});

// 2. POST /api/auctions - Create a new auction listing (Seller only)
api.MapPost("/auctions", async (CreateListingRequest request, AuctionDbContext db) =>
{
    if (string.IsNullOrEmpty(request.Title) || string.IsNullOrEmpty(request.Description) ||
        string.IsNullOrEmpty(request.Category) || request.ReservePrice <= 0 || request.StartingBid <= 0 ||
        string.IsNullOrEmpty(request.DurationMinutes))
    {
        return Results.BadRequest(new { error = "All fields are required" });
    }

    var seller = await db.Users.FirstOrDefaultAsync(u => u.Id == LiveConfig.CurrentUserId);
    if (seller == null || (seller.Role != "seller" && seller.Role != "admin"))
    {
        return Results.Json(new { error = "Unauthorized: Only sellers can list items" }, statusCode: 403);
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

    var newListing = new Listing
    {
        Id = newLotId,
        Title = request.Title,
        Description = request.Description,
        Category = request.Category,
        Image = "generic-item.jpg",
        ReservePrice = request.ReservePrice,
        StartingBid = request.StartingBid,
        CurrentBid = 0,
        HighBidderId = null,
        StartTime = startTime,
        EndTime = endTime,
        SellerId = LiveConfig.CurrentUserId,
        Status = "active"
    };

    db.Listings.Add(newListing);
    await db.SaveChangesAsync();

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
            reservePrice = newListing.ReservePrice,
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

// 9. POST /api/reset - Flush database and re-seed database with default mockup seed
api.MapPost("/reset", async (AuctionDbContext db) =>
{
    try
    {
        await SeedDatabaseAsync(db);
        return Results.Ok(new { success = true, message = "Database reset successfully" });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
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
        new User { Id = "buyer_1", Name = "John Doe (Buyer)", Email = "john@deals.co.za", Role = "buyer", IdNumber = "9001015012083", IsBuyer = true, IsSeller = true },
        new User { Id = "buyer_2", Name = "Jane Smith (Buyer)", Email = "jane@deals.co.za", Role = "buyer", IdNumber = "9210155099081", IsBuyer = true, IsSeller = true },
        new User { Id = "seller_1", Name = "Alice Vance (Seller)", Email = "alice@shop.co.za", Role = "seller", IsBuyer = true, IsSeller = true },
        new User { Id = "admin", Name = "Platform Admin", Email = "admin@auctionsystem.co.za", Role = "admin", IsBuyer = true, IsSeller = true }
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
        ReservePrice = 8500,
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
        ReservePrice = 4500,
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
        ReservePrice = 6200,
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
        ReservePrice = 18000,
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
        Commission = sellerFee,
        Vat = sellerVat,
        TotalAmount = sellerTotal,
        Status = "pending_buyer_payment",
        CreatedAt = DateTime.UtcNow.AddSeconds(-1)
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
    decimal ReservePrice,
    decimal StartingBid,
    string DurationMinutes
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
