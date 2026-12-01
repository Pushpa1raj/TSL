# TSL Season 3 — PDF vs. Database Discrepancy & Integrity Report

> Preserves all 114 source player records untouched pending organizer verification.

## 1. Count Summary (`111` vs `114` Investigation)

- **PDF Header**: `Total Players: 114`
- **Actual Rows in PDF Tables**: **114** (`7` 4th Year + `24` 3rd Year + `39` 2nd Year + `44` 1st Year)
- **Supabase `players` Count**: **114** (matches PDF table rows 1:1)

### Heading vs. Table Discrepancies in Source PDF
1. **4th Year (`7`)**: Correct (`7` rows), but Page 1 contains a stray `3rd Year Players (24)` label directly above the 4th Year table.
2. **3rd Year (`24`)**: Top summary label says `24`; table subheading says `(23)`. Actual numbered rows `1..24` = **24** (all 24 preserved).
3. **2nd Year (`39`)**: Exact match (`1..39`).
4. **1st Year Category A+ (`6`)**: Exact match (`1..6`), preceded by a stray `Category B (19)` label on Page 3.
5. **1st Year Category A (`4`)**: Exact match (`1..4`).
6. **1st Year Category B+ (`15`)**: Exact match (`1..15`).
7. **1st Year Category B (`19`)**: Page 4 heading says `Category B (20)`, Page 3 stray heading says `Category B (19)`, actual rows `1..19` = **19** (`6 + 4 + 15 + 19 = 44`, matching `1st Year Players — Category Wise (44)`).

## 2. Specific Records Flagged for Verification

- **`Soumadip Bar` (`sort_order: 65`)**: Listed in the PDF's **2nd Year Players** table (`S. No. 34`, Page 3, `Electrical`, `Bowling & Batting Allrounder`). Preserved in `2nd Year`; verify with organizers before moving to 3rd Year if misclassified in the PDF.
- **`Soumadip Roy / Soumyadip Roy` (`sort_order: 113`)**: Distinct `1st Year Category B` player (`IT`, `Batsman, Wicketkeeper`).
- **Duplicate Name — `Mayank Jha`**: Appears in `3rd Year` (`CSE`, `Batsman`, `sort_order: 24`) and `2nd Year` (`EE`, `Batsman`, `sort_order: 53`).
- **Overlapping Name — `Pratyush Raj` / `Pratyush Ranjan`**: `Pratyush Raj` (`3rd Year`, `CSE`, `Wicketkeeper Batsman`, `sort_order: 25`) and `Pratyush Ranjan / Pratyush Raj` (`1st Year A+`, `CSE`, `Bowler`, `sort_order: 73`).
- **13 Players with `—` Missing Fields**:
  - 4th Year (7): `Ankit Bhaiya`, `Aarav Bhaiya`, `Raushan Bhaiya`, `Aman Bhaiya`, `Aadity Bhaiya`, `Ashish Bhaiya`, `Harshit Bhaiya` (missing Dept & Role)
  - 3rd Year (1): `Jeet Bhaiya` (missing Dept)
  - 2nd Year (3): `Arthav Ranjan`, `Avik Raj`, `Tanveer Ansari` (missing Dept & Role)
  - 1st Year B+ (2): `Hariom Kumar` (missing Role), `Aantrip Mahto` (missing Dept)
  - 1st Year B (1): `Mohit Paswan` (missing Dept)

## 3. Pre-Event Test Data Found in Supabase (`xdinrfjqwihrswgnsevy`)
- All 6 teams hold `₹100 Cr` (`1000000000` rupees; `₹600 Cr` combined), `0` bids, and `0` purchases.
- **Test Artifacts Detected** (`2026-12-01 22:05–22:09 UTC`):
  - `9` test events on `Ankit Bhaiya` (`PLAYER_SELECTED`, `BIDDING_OPENED`, `BIDDING_PAUSED`, `CONFIG_UPDATED`, `PLAYER_UNSOLD`, `AUCTION_UNDO` reason `"accidental"`).
  - `auction_config.auction_phase` is `'live'` and `Ankit Bhaiya.base_price` is `20000000` (`₹2 Cr`).
- Use **Admin → Rules & Config → Reset Test Auction Data** (confirmation `RESET TSL3`) before starting the live event if you want to clear test logs and reset `auction_phase` to `not_started`.
