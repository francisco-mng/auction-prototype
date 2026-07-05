# System Design & Architecture: Deals4Africa Prototype

This document provides a detailed overview of the system architecture, data models, workflows, and core business logic for the **Deals4Africa Clone Prototype** (a premium real-time liquidation auction platform).

---

## 1. High-Level Architectural Overview

The application is structured as a **monolithic serverless application** built using **Next.js (App Router)** and **React**. It utilizes a simplified mock data layer simulating a transactional database, combined with a client-side polling context that emulates real-time updates.

### System Components & Data Flow

```mermaid
graph TD
    subgraph Client Layer (React / Next.js)
        UI[Pages & Custom Components] --> |Consumes Context| AC[AuctionContext Provider]
        AC --> |Short Polls 1.5s / Triggers Actions| API_Gate[Next.js API Routes]
    end

    subgraph Backend API Layer (Next.js Serverless)
        API_Gate --> |GET /api/auctions| R_Auctions[auctions/route.js]
        API_Gate --> |POST /api/auctions| R_Auctions
        API_Gate --> |POST /api/auctions/[id]/bid| R_Bid[bid/route.js]
        API_Gate --> |POST /api/auctions/[id]/watch| R_Watch[watch/route.js]
        API_Gate --> |GET/POST /api/invoices| R_Invoices[invoices/route.js]
        API_Gate --> |POST /api/users| R_Users[users/route.js]
        API_Gate --> |POST /api/reset| R_Reset[reset/route.js]
    end

    subgraph Data & Business Logic Layer
        R_Auctions & R_Bid & R_Watch & R_Invoices & R_Users & R_Reset --> |Call Functions| DB_JS[db.js Utility]
        DB_JS --> |Lazy Status Check & Close| UpdateStatus[updateAuctionStatuses()]
        DB_JS --> |Read / Write JSON Synchronously| JSON_DB[(db.json File)]
        UpdateStatus --> |Generate Invoices| JSON_DB
    end
```

---

## 2. Data Models & Database Schema

The system state is persisted inside `src/lib/db.json`. Below is the logical data schema representing the mock database:

```mermaid
classDiagram
    class Database {
        +User[] users
        +Listing[] listings
        +Invoice[] invoices
        +Map watchlists
        +String currentUser
    }
    class User {
        +String id
        +String name
        +String email
        +String role ("buyer" | "seller" | "admin")
        +String idNumber
    }
    class Listing {
        +String id
        +String title
        +String description
        +String category
        +String image
        +Number reservePrice
        +Number startingBid
        +Number currentBid
        +String highBidder
        +Bid[] bids
        +String startTime
        +String endTime
        +String sellerId
        +String status ("active" | "closed")
        +AutoBid[] autoBids
    }
    class Bid {
        +String userId
        +String userName
        +Number amount
        +String timestamp
        +Boolean isAutoBid
    }
    class AutoBid {
        +String userId
        +Number maxAmount
    }
    class Invoice {
        +String id
        +String auctionId
        +String auctionTitle
        +String buyerId
        +String buyerName
        +String sellerId
        +Number finalBidPrice
        +Number commission
        +Number vat
        +Number totalAmount
        +String status ("unpaid" | "paid")
        +String createdAt
    }

    Database --> User : contains
    Database --> Listing : contains
    Database --> Invoice : contains
    Listing --> Bid : nested array
    Listing --> AutoBid : nested array
```

### Schema Fields Detail

1. **`listings`**: Holds the metadata for individual auction lots.
   * `currentBid` tracks the current highest bid amount. If R0, no bids have been placed and the `startingBid` is the entry point.
   * `highBidder` stores the ID of the current winning user.
   * `autoBids` stores active automatic proxy bids for this specific lot.
2. **`invoices`**: Created dynamically when an active auction crosses its `endTime`.
   * `commission` represents the 10% buyer premium.
   * `vat` is calculated at 15% on top of the commission (1.5% of the final bid price).
   * `status` is set to `unpaid` by default and can be marked as `paid` via the buyer console or admin overrides.
3. **`watchlists`**: A key-value dictionary mapping `userId` to an array of watched `listingId`s.
4. **`currentUser`**: Tracks the simulated logged-in user profile (`buyer_1`, `buyer_2`, `seller_1`, or `admin`).

---

## 3. Core Business Logic & Algorithms

All central business rules are implemented within [db.js](file:///d:/antigravity/auction%20prototype/src/lib/db.js).

### A. Dynamic Bid Increments
Bidders cannot place arbitrary amounts; bids must satisfy the current bid plus a minimum increment dependent on the valuation of the lot. Calculated via `getMinIncrement(currentBid)`:

| Current Bid Value Range | Minimum Required Increment |
| :--- | :--- |
| **R 0 – R 499** | **R 50** |
| **R 500 – R 1,999** | **R 100** |
| **R 2,000 – R 9,999** | **R 250** |
| **R 10,000 and above** | **R 500** |

*Note: For an auction with no bids, the minimum required bid is the `startingBid` itself.*

---

### B. Sniper Protection
To prevent bidders from placing bids at the last millisecond to win without competition (sniping), the system extends the auction timeline if a bid is placed in the final window:
* **Trigger Window**: Less than or equal to **2 minutes** (`120,000 ms`) remaining before `endTime`.
* **Scope**: Only the specific listing receiving a bid in this final window has its `endTime` extended by 2 minutes. All other listings on the site continue to close at their original scheduled time.
* **Action**: Extends `endTime` to exactly **2 minutes** from the current timestamp.
* **Impact**: Ensures other bidders always have at least 2 minutes to respond to a new bid on that specific item.

---

### C. Weekly Auction Schedule
By default, standard auctions follow a recurring weekly timeline:
* **Start Time**: Friday at **5:00 PM** (`17:00` local time).
* **End Time**: Sunday at **5:00 PM** (`17:00` local time).
* **Operation**: All items scheduled for a given weekly cycle open for bidding simultaneously on Friday at 5:00 PM and close on Sunday at 5:00 PM (unless individually extended by sniper protection).

---

### D. Proxy Auto-Bidding Engine
Proxy bidding allows a user to input the maximum amount they are willing to pay for a lot. The system then automatically bids on their behalf, incrementing the price only as much as necessary to outbid competitors up to their maximum limit.

#### The Proxy Matching Algorithm Flowchart

```mermaid
flowchart TD
    Start[User A sets Auto-Bid with Max Amount] --> CheckRole{Is User A High Bidder?}
    CheckRole -->|Yes| SaveMax[Save/Update Max Amount. End]
    CheckRole -->|No| TriggerBid[Trigger Auto-Bid Immediate Direct Bid]

    TriggerBid --> PlaceBid[PlaceBid Function Called]
    PlaceBid --> GetActiveAuto{Get active Auto-Bids on lot from others User B}

    GetActiveAuto -->|No active Auto-Bids| RegularBid[Record User A Bid. User A becomes High Bidder]
    GetActiveAuto -->|Active Auto-Bid User B exists| CompareMax{User A Bid vs User B Max}

    CompareMax -->|User A Bid < User B Max| Outbid[User A is immediately outbid by User B]
    Outbid --> SystemCounterBid[System places counter-bid for User B at User A Bid + Increment]
    SystemCounterBid --> HighBidderB[User B remains High Bidder]

    CompareMax -->|User A Bid >= User B Max| Win[User A outbids User B]
    Win --> FinalBidB[Record User B's Max Amount as their final bid history entry]
    FinalBidB --> HighBidderA[Record User A's bid. User A becomes High Bidder]
    HighBidderA --> RemoveB[Remove User B's auto-bid configuration]
```

---

### E. Lazy Expiry & Invoice Generation
Instead of running a heavy persistent background worker to close auctions, the system resolves listing expirations **lazily** inside `updateAuctionStatuses()`.
1. Every GET/POST request going through [db.js](file:///d:/antigravity/auction%20prototype/src/lib/db.js) triggers a scan of the listings database.
2. Any listing with a status of `active` whose `endTime` has elapsed is transitioned to `closed`.
3. If there is an active `highBidder` and `currentBid > 0`, the system automatically computes commission fees and appends an `Invoice` object to the invoices table.

#### Fee Calculation Formula
$$\text{Commission} = \text{Final Bid Price} \times 0.10$$
$$\text{VAT} = \text{Commission} \times 0.15$$
$$\text{Total Amount} = \text{Final Bid Price} + \text{Commission} + \text{VAT}$$

---

## 4. Frontend & Component Architecture

### Page Routes & Views

1. **Home Page (`/`)**:
   * Displays an interactive catalog of active and closed listings.
   * Includes live status indicators, categorized filter buttons, and search inputs.
   * Leverages the `CountdownTimer` component for live time updates.
   * Shows user status badges ("Winning" vs "Outbid") on listings where the active user has participated.
2. **Auction Detail Page (`/auction/[id]`)**:
   * Contains detailed lot listings, product descriptions, and a platform fee calculator.
   * Displays a chronological audit log table of all placed bids (manual and automated proxy bids).
   * Provides twin forms for submitting standard direct bids and setting up automated proxy bids.
   * Emits live alert popups if sniper protection extensions are triggered.
3. **Control Dashboard (`/dashboard`)**:
   * Divided into three user-focused consoles:
     * **Buyer Console**: Displays active watchlist lots, a summary of bid outcomes (won/winning/outbid), and outstanding invoices with simulated EFT payments.
     * **Seller Desk**: A listing submission form enabling sellers to launch new lots with customized duration inputs (1 min, 3 min, 10 min, 24 hours).
     * **Admin Settings**: A platform KPI dashboard displaying total revenue collected, outstanding accounts receivable, a ledger audit log of all system invoices, and database flush tools.

### Shared UI Components
* **`Header.js`**: Houses global navigation, a user profile selector (role switcher), watchlist count badges, and system reset buttons.
* **`ThemeToggle.js`**: Reads/writes custom dark-mode selectors to `localStorage` and toggles custom variables in `globals.css` with hydration safety.
* **`CountdownTimer.js`**: Handles localized calculations of time remaining down to the second, rendering special styling classes and icons ("Ending soon" warning glow 🔥) if remaining time falls below 2 minutes.

---

## 5. Architectural Evaluation & Recommendations

### Strengths
* **Encapsulated Domain Logic**: Bidding restrictions, auto-bids, sniper protection, and invoice mathematics are unified in backend modules rather than scattered across API endpoints or UI actions.
* **Synchronized State**: The client context polling strategy prevents stale client configurations by forcing fresh updates on critical mutations.
* **Diagnostic Friendly**: Seed configuration controls (Reset DB) and flexible duration filters (1 min fast-close testing) provide rapid feedback for developers and testers.

### Limitations & Bottlenecks
1. **Concurrency and File I/O Lockups**:
   * Reading and writing to `db.json` synchronously (`fs.writeFileSync`) blocks the Node.js event loop.
   * Concurrent bid requests will result in race conditions, where one bid overwrites another because transactions are not isolated.
2. **Short Polling Client Overhead**:
   * Polling `/api/auctions` every 1.5 seconds creates massive HTTP request overhead. As concurrent user numbers scale, this layout will overload server capabilities and exhaust network bandwidth.
3. **Session Spoofing & Auth Vulnerabilities**:
   * The application handles role switching purely via client selector requests that mutate `db.currentUser`. There are no cryptographic tokens (JWTs) or password authentication methods.
4. **Lazy Resolution Latency**:
   * Because status updates run lazily on database calls, if there is no site traffic, an expired auction will remain logically "active" and its invoice will not generate until a user refreshes the page or places a request.

### Production-Ready Roadmap Recommendations

```mermaid
gantt
    title Transitioning to Production Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Database
    Migrate to MongoDB/Postgres :active, p1, 2026-07-02, 7d
    Implement ACID Transactions :p2, after p1, 4d
    section Phase 2: Live Sync
    Integrate WebSockets / SSE :p3, 2026-07-09, 6d
    section Phase 3: Auth & Security
    NextAuth.js Integration    :p4, 2026-07-13, 5d
    section Phase 4: Workers
    Add Redis + BullMQ Background Worker :p5, 2026-07-16, 5d
```

1. **Database Migration**:
   * Migrate from `db.json` to a transactional database (e.g., **PostgreSQL** or **MongoDB**).
   * Utilize database transactions (`SELECT ... FOR UPDATE` or atomic document modifications) when executing `placeBid` logic to block simultaneous race conditions.
2. **Real-time Engine**:
   * Replace short-polling with **WebSockets** (using Socket.io) or **Server-Sent Events (SSE)**.
   * Broadcast updates to clients only when listing fields actually change, reducing API server loads by over 95%.
3. **Robust Expiration Handlers**:
   * Replace lazy status updates with scheduled events using a message queue like **Redis + BullMQ** or a cron scheduler.
   * When an auction is published, register an execution event scheduled at `endTime` to cleanly close the listing and email invoices immediately.
4. **Secure User Session State**:
   * Replace the simulation user switcher with **NextAuth.js** (Auth.js) combined with cryptographically signed session tokens.
