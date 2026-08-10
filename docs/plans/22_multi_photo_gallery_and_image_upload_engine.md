# Implementation Plan 22: Multi-Photo Gallery & Image Upload Engine

This plan records the technical specifications for **Plan 22: Multi-Photo Gallery & Image Upload Engine**, supporting static asset storage, multipart image uploading, database schema extensions for image arrays, admin multi-photo upload form controls, and an interactive frontend image gallery with thumbnail selection and full-screen lightbox modal preview.

---

## 1. Domain & Business Model Overview

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin User
    participant API as ASP.NET Core API
    participant Disk as backend/wwwroot/uploads/
    participant DB as SQLite DB
    participant Client as Next.js React Client

    Admin->>API: POST /api/uploads (multipart/form-data files)
    API->>Disk: Save files with unique GUID filenames
    API-->>Admin: Return JSON { urls: ["/uploads/img1.jpg", "/uploads/img2.jpg"] }
    Admin->>API: POST /api/auctions (title, category, images: ["/uploads/..."])
    API->>DB: Save Listing (Image = img1, ImagesJson = "[\"/uploads/...\"]")
    Client->>API: GET /api/auctions
    API-->>Client: Return listings with images array
    Client->>Client: Render MultiPhotoGallery (Main Stage + Thumbnails + Lightbox)
```

---

## 2. Technical Specifications

### A. Backend Static Asset Serving & Upload Endpoint (`backend/`)
- Enable static files in `backend/Program.cs` via `app.UseStaticFiles()`.
- Serve assets from `backend/wwwroot/uploads/` at endpoint `/uploads/{filename}`.
- Create `POST /api/uploads` API route:
  - Accepts `IFormFileCollection` from `multipart/form-data`.
  - Filters allowed image extensions (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`).
  - Limits file size to 10MB per image.
  - Generates sanitized, GUID-prefixed filenames: `{guid}_{filename}`.
  - Returns `Results.Ok(new { urls = savedUrls })`.

### B. Relational Schema Update (`backend/Models/Listing.cs`)
- Add `public string? ImagesJson { get; set; }` to `Listing.cs`.
- Expose `[NotMapped] public List<string> Images` helper property.
- Update `CreateAuctionRequest` DTO with `public List<string>? Images { get; set; }`.
- Update `POST /api/auctions` handler in `backend/Program.cs` to serialize `Images` into `ImagesJson` and default `Image` to `Images.FirstOrDefault()`.

### C. Seed Data Enhancement (`backend/Data/AuctionDbContext.cs`)
- Enhance default seed listings with sample multi-photo JSON arrays for high-spec laptops, diesel generators, and furniture.

### D. Interactive Multi-Photo Gallery Component (`src/components/MultiPhotoGallery.jsx`)
- Main stage featured image with hover zoom preview.
- Horizontal thumbnail strip with active outline selection.
- Full-screen Lightbox modal preview when main image is clicked.
- Category icon placeholder fallback when no images exist.

### E. Admin Consignment Manager Enhancement (`src/app/admin/lots/page.js`)
- Add drag-and-drop / file picker dropzone to Admin Consignment Lot Manager form.
- Real-time uploaded image preview thumbnails with instant delete buttons prior to listing publication.
