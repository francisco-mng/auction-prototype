# Auction System Prototype

A premium, full-stack real-time liquidation and commercial auction platform built with Next.js 16 (App Router), React 19, and an ASP.NET Core SignalR backend.

---

## 🚀 Technology Stack

### Frontend & UI
- **Framework**: [Next.js 16](https://nextjs.org/) (App Router, Turbopack) & [React 19](https://react.dev/)
- **State & Data Fetching**: [@tanstack/react-query v5](https://tanstack.com/query) & React Context
- **Real-Time WebSockets**: [@microsoft/signalr v10](https://learn.microsoft.com/en-us/aspnet/core/signalr/)
- **Styling**: Modern Vanilla CSS with dark/light themes, CSS variables, glassmorphism, and responsive layouts
- **Fonts**: Geist Sans & Geist Mono

### Backend (.NET API)
- **Framework**: ASP.NET Core Minimal APIs (.NET 9)
- **Real-Time Hub**: `AuctionHub` SignalR WebSocket stream
- **Data Access**: Entity Framework Core with SQLite / Relational DB
- **Workers**: `AuctionExpirationWorker` continuous expiration background service

### Testing & Code Quality
- **Unit & Integration Testing**: [Vitest 4](https://vitest.dev/) & `@testing-library/react`
- **End-to-End Testing**: [Playwright](https://playwright.dev/)
- **Linting & Formatting**: ESLint 9 with `eslint-config-next`

---

## ✨ Key Features

- ⚡ **Real-Time Bidding Engine**: Instant bid updates broadcasted via SignalR WebSockets with flash notifications and UI card highlights.
- 🤖 **Proxy Auto-Bidding**: Automated maximum bid placement with dynamic minimum increment calculations.
- ⏱️ **Anti-Sniping Protection**: Automatic lot time extensions when bids are placed in the closing minutes of an auction.
- 📄 **Invoice & Payout Generation**: Printable HTML/CSS invoice modals and seller payout sheets with VAT and buyer's commission breakdowns.
- 👥 **Multi-Role Dashboard**: Tailored UI views for **Buyers** (watchlists, active bids, won lots), **Sellers** (lot submission, payout history), and **Admins** (commission rates, system banking settings, lot approvals).
- 🎨 **Modern Modern Design System**: Responsive glassmorphism interface with dark mode preference toggling.

---

## 🛠️ Getting Started

### Prerequisites
- **Node.js**: v18.17+ or v20+
- **npm**: v9+ or v10+
- **.NET SDK**: .NET 9.0 / 10.0 SDK

### Installation

1. Clone the repository and navigate to the project directory:
   ```bash
   git clone [<repository-url>](https://github.com/francisco-mng/auction-prototype)
   cd "auction prototype"
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

3. Restore backend packages:
   ```bash
   cd backend
   dotnet restore
   cd ..
   ```

---

### 🚀 Running the Application

#### 1. Backend ASP.NET Core API & SignalR Server
To start the backend server (REST API, WebSockets SignalR Hub, SQLite Database, Expiration Worker):
```bash
cd backend
dotnet run
```
- **REST API Base URL**: `http://localhost:5000` / `https://localhost:5001`
- **SignalR WebSocket Hub**: `http://localhost:5000/hubs/auction`
- **OpenAPI Endpoint**: `http://localhost:5000/openapi/v1.json`

*(Note: SQLite database file `auction.db` will be initialized automatically in the `backend/` directory upon first launch).*

#### 2. Frontend Development Server (Next.js)
In a separate terminal window, start the local Next.js development server with Turbopack:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 🧪 Testing & Code Quality Commands

| Script / Tool | Command | Description |
| :--- | :--- | :--- |
| **Backend Dev** | `dotnet run --project backend` | Starts the ASP.NET Core Minimal API & SignalR hub |
| **Backend Unit Tests** | `dotnet test backend.tests` | Runs xUnit backend unit & integration tests (25 test cases) |
| **Frontend Dev** | `npm run dev` | Starts the Next.js development server with Turbopack |
| **Frontend Build** | `npm run build` | Compiles an optimized production build via Turbopack |
| **Start Production** | `npm start` | Runs the compiled production server |
| **Frontend Tests** | `npm test` | Runs frontend unit tests with Vitest |
| **ESLint Check** | `npm run lint` | Validates code style and React Compiler rules |

---

## 📁 Project Structure

```
.
├── backend/                  # ASP.NET Core API endpoints & SignalR Hub
├── backend.tests/            # C# unit & integration tests
├── src/
│   ├── app/                  # Next.js App Router pages (auctions, dashboard, APIs)
│   ├── components/           # UI Modals, Navbar, Bidding buttons, Timers, Invoices
│   ├── context/              # AuctionContext Provider & SignalR connection logic
│   ├── hooks/                # Custom React Query hooks (use-auction-queries)
│   └── lib/                  # Local DB state, helper functions, formatters
├── SystemDesign.md           # Architectural documentation & ERD diagrams
├── vitest.config.js          # Vitest testing configuration
└── next.config.mjs           # Next.js configuration
```

---

## 🔒 Security & Dependency Maintenance

All project dependencies use pinned security overrides for transitive dependencies (`postcss`, `sharp`) to guarantee zero vulnerabilities reported by `npm audit`:
```bash
npm audit
# Output: found 0 vulnerabilities
```
