import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { AcademicYear, PlayerCategory } from '../src/types/auction';

interface ParsedPlayer {
  name: string;
  alt_name: string | null;
  department: string;
  academic_year: AcademicYear;
  cricket_role: string;
  category: PlayerCategory | null;
  base_price: number;
  sort_order: number;
  raw_line: string;
  issues: string[];
}

function findPdfFile(explicitPath?: string): string | null {
  if (explicitPath) {
    return fs.existsSync(explicitPath) ? explicitPath : null;
  }
  const files = fs.readdirSync(process.cwd()).filter((f) => f.toLowerCase().endsWith('.pdf'));
  return files.length > 0 ? path.join(process.cwd(), files[0]) : null;
}

function parseYearHeading(line: string): AcademicYear | null {
  const lower = line.toLowerCase();
  if (/4th\s*year/i.test(lower)) return '4th Year';
  if (/3rd\s*year/i.test(lower)) return '3rd Year';
  if (/2nd\s*year/i.test(lower)) return '2nd Year';
  if (/1st\s*year/i.test(lower)) return '1st Year';
  return null;
}

function parseCategoryHeading(line: string): PlayerCategory | null {
  const m = line.match(/(?:category|cat|tier)?\s*\b(A\+|B\+|A|B)\b/i);
  if (!m) return null;
  const val = m[1].toUpperCase();
  if (val === 'A+' || val === 'A' || val === 'B+' || val === 'B') return val;
  return null;
}

function extractAltName(rawName: string): { name: string; alt_name: string | null } {
  const paren = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (paren) {
    return { name: paren[1].trim(), alt_name: paren[2].trim() };
  }
  const slash = rawName.match(/^(.*?)\s*\/\s*(.+)$/);
  if (slash) {
    return { name: slash[1].trim(), alt_name: slash[2].trim() };
  }
  return { name: rawName.trim(), alt_name: null };
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const pdfArgIdx = args.indexOf('--pdf');
  const explicitPdf = pdfArgIdx !== -1 ? args[pdfArgIdx + 1] : undefined;

  const pdfPath = findPdfFile(explicitPdf);
  if (!pdfPath) {
    console.error(
      'No player list PDF found. Place the supplied PDF in /Users/pushpraj/Documents/TSL or pass --pdf <path>.'
    );
    process.exit(1);
  }

  // Dynamic import for pdf-parse (CJS/ESM compatibility)
  const pdfParseMod = await import('pdf-parse');
  const pdfParse = (pdfParseMod as unknown as { default?: (b: Buffer) => Promise<{ text: string }> }).default ??
    (pdfParseMod as unknown as (b: Buffer) => Promise<{ text: string }>);

  const buffer = fs.readFileSync(pdfPath);
  const parsedPdf = await pdfParse(buffer);
  const lines = parsedPdf.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let currentYear: AcademicYear | null = null;
  let currentCategory: PlayerCategory | null = null;
  const claimedHeadingCounts: { section: string; claimed: number; actual: number }[] = [];
  let activeClaim: { section: string; claimed: number; startCount: number } | null = null;

  const players: ParsedPlayer[] = [];
  const defaultBasePrice = 10_000_000; // ₹1 Cr default unless overridden by admin

  for (const line of lines) {
    const yearMatch = parseYearHeading(line);
    if (yearMatch) {
      if (activeClaim) {
        claimedHeadingCounts.push({
          section: activeClaim.section,
          claimed: activeClaim.claimed,
          actual: players.length - activeClaim.startCount,
        });
        activeClaim = null;
      }
      currentYear = yearMatch;
      currentCategory = yearMatch === '1st Year' ? currentCategory : null;

      const countMatch = line.match(/\((\d+)\s*(?:players?)?\)/i);
      if (countMatch) {
        activeClaim = {
          section: line,
          claimed: Number(countMatch[1]),
          startCount: players.length,
        };
      }
      continue;
    }

    if (currentYear === '1st Year' && /^(?:category|cat|tier)?\s*(A\+|B\+|A|B)\b/i.test(line) && line.length < 40) {
      const cat = parseCategoryHeading(line);
      if (cat) {
        if (activeClaim) {
          claimedHeadingCounts.push({
            section: activeClaim.section,
            claimed: activeClaim.claimed,
            actual: players.length - activeClaim.startCount,
          });
        }
        currentCategory = cat;
        const countMatch = line.match(/\((\d+)\s*(?:players?)?\)/i);
        activeClaim = countMatch
          ? { section: `${currentYear} ${cat}`, claimed: Number(countMatch[1]), startCount: players.length }
          : null;
        continue;
      }
    }

    // Parse tabular or numbered player lines (e.g. "1. Name - Dept - Role" or pipe/comma/tab separated)
    const numbered = line.replace(/^\d+[\.)]\s*/, '');
    const parts = numbered.split(/\s*(?:\||–|—|-|,|\t)\s*/).map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2 && currentYear) {
      const { name, alt_name } = extractAltName(parts[0]);
      const department = parts[1] || 'TBD';
      const cricket_role = parts[2] || 'TBD';
      const issues: string[] = [];
      if (!name) issues.push('Missing player name');
      if (department === 'TBD') issues.push('Missing department');
      if (cricket_role === 'TBD') issues.push('Missing cricket role');

      const category = currentYear === '1st Year' ? currentCategory : null;
      const categoryBasePrice =
        category === 'B'
          ? 1_000_000
          : category === 'B+'
            ? 2_000_000
            : category === 'A'
              ? 5_000_000
              : category === 'A+'
                ? 10_000_000
                : defaultBasePrice;

      players.push({
        name,
        alt_name,
        department,
        academic_year: currentYear,
        cricket_role,
        category,
        base_price: categoryBasePrice,
        sort_order: players.length + 1,
        raw_line: line,
        issues,
      });
    }
  }

  if (activeClaim) {
    claimedHeadingCounts.push({
      section: activeClaim.section,
      claimed: activeClaim.claimed,
      actual: players.length - activeClaim.startCount,
    });
  }

  // Detect duplicate names
  const nameCounts = new Map<string, number>();
  for (const p of players) {
    const key = p.name.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  const duplicates = Array.from(nameCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([name, count]) => `${name} (${count}x)`);

  const incomplete = players.filter((p) => p.issues.length > 0);
  const mismatches = claimedHeadingCounts.filter((c) => c.claimed !== c.actual);

  const reportLines = [
    `# TSL Season 3 PDF Import Verification Report`,
    `Source PDF: \`${path.basename(pdfPath)}\``,
    `Total Parsed Entries: **${players.length}**`,
    ``,
    `## Section Heading Count Checks`,
    ...(mismatches.length > 0
      ? mismatches.map((m) => `- ⚠️ **${m.section}**: Heading claimed ${m.claimed}, parsed ${m.actual}`)
      : ['- No section heading count mismatches detected (or headings lacked numeric totals).']),
    ``,
    `## Duplicate Player Names`,
    ...(duplicates.length > 0 ? duplicates.map((d) => `- ⚠️ ${d}`) : ['- None detected']),
    ``,
    `## Incomplete / Missing Fields`,
    ...(incomplete.length > 0
      ? incomplete.map((p) => `- ⚠️ **${p.name}** (${p.academic_year}): ${p.issues.join(', ')} [Raw: \`${p.raw_line}\`]`)
      : ['- All parsed players have Name, Department, Year, and Role populated.']),
  ];

  fs.writeFileSync(path.join(process.cwd(), 'scripts', 'player-import-report.md'), reportLines.join('\n'));
  fs.writeFileSync(path.join(process.cwd(), 'scripts', 'parsed-players.json'), JSON.stringify(players, null, 2));

  console.log(`Parsed ${players.length} players. Wrote scripts/player-import-report.md and scripts/parsed-players.json.`);

  if (!apply) {
    console.log('Dry run complete. Review scripts/player-import-report.md then re-run with --apply to insert into Supabase.');
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required with --apply.');
    process.exit(1);
  }

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });
  const rows = players.map((p) => ({
    name: p.name,
    alt_name: p.alt_name,
    department: p.department,
    academic_year: p.academic_year,
    cricket_role: p.cricket_role,
    category: p.category,
    base_price: p.base_price,
    sort_order: p.sort_order,
    auction_status: 'pending' as const,
  }));

  const { error } = await adminClient.from('players').insert(rows);
  if (error) {
    console.error('Failed to insert players:', error.message);
    process.exit(1);
  }
  console.log(`Successfully imported ${rows.length} players into Supabase!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
