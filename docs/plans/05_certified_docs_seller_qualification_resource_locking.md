# Implementation Plan: Certified Documents, Digital Seller Agreement, ERD Reserve Price Removal & Resource Locking

This document details the architectural updates for user document certification, digital **Seller Information Sheet & Agreement** processing for **Auctions Trading SA** (with digital canvas signature), complete removal of **Reserve Prices** from the ERD schema & logic, admin account approval workflows, unified non-mutually exclusive user roles (Buyer & Seller), resource locking for self-bidding prevention, seller qualification policies (deactivation on late payments), and a structured plan archiving system under `docs/plans/`.

---

## Domain Policies (Auctions Trading SA)

1. **Commission Structure**: 15% commission fee plus VAT on commission deducted from gross selling price.
2. **Payout Schedule**: Seller payouts processed strictly on the **7th working day** post-auction conclusion.
3. **Non-Reserve Policy**: All items listed non-reserve; unsold items auto-relist once. If unsold after relist, seller has 5 working days to collect before item is discarded. Reserve prices are completely removed platform-wide.
4. **Unpaid Buyer Items**: If a buyer fails to pay for a lot, it is marked "Not Sold", deducted from seller payout, and auto-relisted in the next auction.
5. **Refunds, Repairs & Admin Fees**: 15% admin fee charged to seller on items refunded due to inaccurate descriptions/condition. Courier and repair costs are auto-deducted from the seller's next payout.
6. **Account Hold Policy**: If a user's account is placed on hold / deactivated due to an outstanding unpaid invoice, goods cannot be sold on their behalf.
7. **Drop-Off Business Hours**: Receiving allowed Mon–Wed 08:00–17:00, Thu 08:00–12:00, Sat 08:00–14:00. No drop-offs accepted Thursday after 12:00 or anytime Friday.
8. **Digital Canvas Signature & Direct Bank Details**: Sellers complete the form online and draw a digital signature. Banking details update directly to the user profile without requiring manual admin re-verification.
9. **Resource Locking**: Self-bidding prevention is enforced via `ResourceLockManager` and pessimistic DB locks (`SELECT FOR UPDATE`), guaranteeing race-free evaluation under high concurrency.
