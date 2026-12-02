'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatAuctionPrice, formatCrore } from '@/lib/currency';
import type { AuctionSnapshot } from '@/types/auction';

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportAuctionCsv(snapshot: AuctionSnapshot) {
  const rows: string[][] = [
    ['Section', 'Team', 'Captain', 'Player', 'Year', 'Department', 'Role', 'Category', 'Amount (INR)', 'Amount (Crore)', 'Status/Timestamp'],
  ];

  snapshot.teams.forEach((team) => {
    const teamPurchases = snapshot.purchases.filter((p) => p.team_id === team.id);
    const spent = team.starting_purse - team.remaining_purse;
    rows.push([
      'TEAM_SUMMARY',
      team.name,
      team.captain_name,
      `${teamPurchases.length} Players`,
      '',
      '',
      '',
      '',
      String(spent),
      `${formatCrore(spent)} spent / ${formatCrore(team.remaining_purse)} left`,
      'ACTIVE',
    ]);

    teamPurchases.forEach((purchase) => {
      const player = snapshot.players.find((pl) => pl.id === purchase.player_id);
      if (!player) return;
      rows.push([
        'PURCHASED_PLAYER',
        team.name,
        team.captain_name,
        player.name,
        player.academic_year,
        player.department,
        player.cricket_role,
        player.category ?? '',
        String(purchase.final_price),
        formatCrore(purchase.final_price),
        purchase.created_at,
      ]);
    });
  });

  snapshot.players
    .filter((p) => p.auction_status === 'unsold')
    .forEach((player) => {
      rows.push([
        'UNSOLD_PLAYER',
        '',
        '',
        player.name,
        player.academic_year,
        player.department,
        player.cricket_role,
        player.category ?? '',
        String(player.base_price),
        formatCrore(player.base_price),
        'UNSOLD',
      ]);
    });

  const csvContent = rows.map((row) => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tsl-season-3-auction-results-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportAuctionPdf(snapshot: AuctionSnapshot) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(18);
  doc.text('TSL Season 3 — Official Auction Results', 40, 44);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 40, 62);

  // Team Summary Table
  autoTable(doc, {
    startY: 78,
    head: [['Team', 'Captain', 'Squad', 'Total Spent', 'Remaining Purse']],
    body: snapshot.teams.map((team) => {
      const count = snapshot.purchases.filter((p) => p.team_id === team.id).length;
      const spent = team.starting_purse - team.remaining_purse;
      return [
        team.name,
        team.captain_name,
        String(count),
        formatAuctionPrice(spent),
        formatAuctionPrice(team.remaining_purse),
      ];
    }),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  // Squad Details per Team
  snapshot.teams.forEach((team) => {
    const teamPurchases = snapshot.purchases.filter((p) => p.team_id === team.id);
    const startY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
    const nextY = startY + 24;

    if (nextY > 740) {
      doc.addPage();
    }

    const headerY = nextY > 740 ? 44 : nextY;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`${team.name} (Captain: ${team.captain_name})`, 40, headerY);

    autoTable(doc, {
      startY: headerY + 8,
      head: [['Player', 'Year', 'Dept', 'Role', 'Cat', 'Final Price']],
      body:
        teamPurchases.length > 0
          ? teamPurchases.map((p) => {
              const pl = snapshot.players.find((x) => x.id === p.player_id);
              return [
                pl?.name ?? 'Unknown',
                pl?.academic_year ?? '',
                pl?.department ?? '',
                pl?.cricket_role ?? '',
                pl?.category ?? '-',
                formatAuctionPrice(p.final_price),
              ];
            })
          : [['No players purchased yet', '', '', '', '', '-']],
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [30, 41, 59] },
    });
  });

  doc.save(`tsl-season-3-auction-results-${new Date().toISOString().slice(0, 10)}.pdf`);
}
