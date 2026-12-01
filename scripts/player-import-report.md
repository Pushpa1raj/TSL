# TSL Season 3 PDF Import Verification Report

- **Source Document**: `AUCTION PLAYER LIST TSL season 3` (5 pages)
- **Claimed Grand Total**: `114`
- **Verified Parsed Total**: **114** (`7 + 24 + 39 + 6 + 4 + 15 + 19 = 114`)

## Section Heading Count Verification

| Section | Heading Claimed | Actual Rows Verified | Notes |
| :--- | :--- | :--- | :--- |
| 4th Year Players | 7 | **7** | Page 1 includes a stray `3rd Year Players (24)` subheading directly above the 4th Year table. |
| 3rd Year Players | 23 (table heading) / 24 (top heading) | **24** | Table numbering runs `1..16` (Page 1) and `17..24` (Page 2) — all **24** preserved. |
| 2nd Year Players | 39 | **39** | Table numbering runs `1..21` (Page 2) and `22..39` (Page 3) — all **39** preserved. |
| 1st Year — Category A+ | 6 | **6** | Page 3 includes a stray `Category B (19)` subheading directly above the Category A+ table. |
| 1st Year — Category A | 4 | **4** | Verified on Page 4 (`1..4`). |
| 1st Year — Category B+ | 15 | **15** | Verified on Page 4 (`1..15`). |
| 1st Year — Category B | 20 (Page 4 heading) / 19 (Page 3 stray heading) | **19** | Table numbering runs `1..6` (Page 4) and `7..19` (Page 5) — **19** actual entries (`6 + 4 + 15 + 19 = 44`, matching `1st Year Players — Category Wise (44)`). |

## Duplicate / Overlapping Names Detected

1. **Mayank Jha** appears twice:
   - `3rd Year` (#17) — `CSE`, `Batsman`
   - `2nd Year` (#22) — `EE`, `Batsman`
   *(Both distinct students preserved with separate records.)*
2. **Pratyush Raj** appears as primary name in `3rd Year` (#18, `CSE`, `Wicketkeeper Batsman`) and as alternative name for **Pratyush Ranjan / Pratyush Raj** in `1st Year Category A+` (#3, `CSE`, `Bowler`). *(Both preserved.)*

## Missing / Placeholder (`—`) Fields Flagged for Admin Review

- **4th Year** (7 players): `Ankit Bhaiya`, `Aarav Bhaiya`, `Raushan Bhaiya`, `Aman Bhaiya`, `Aadity Bhaiya`, `Ashish Bhaiya`, `Harshit Bhaiya` — `Department` and `Role in Cricket` are listed as `—`.
- **3rd Year**: `Jeet Bhaiya` (#13) — `Department` is `—`.
- **2nd Year**: `Arthav Ranjan` (#10), `Avik Raj` (#12), `Tanveer Ansari` (#38) — `Department` and `Role in Cricket` are `—`.
- **1st Year Category B+**: `Hariom Kumar` (#8) — `Role in Cricket` is `—`; `Aantrip Mahto` (#9) — `Department` is `—`.
- **1st Year Category B**: `Mohit Paswan` (#10) — `Department` is `—`.

All 114 records are preserved verbatim in `scripts/parsed-players.json` and `supabase/migrations/005_seed_players.sql` and can be updated anytime from the `/admin` Player Management panel.
