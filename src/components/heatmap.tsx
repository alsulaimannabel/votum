import React from 'react';
import { View } from 'react-native';
import { HeatmapCell } from '@/core/streaks';
import { useColors } from '@/theme';

export function Heatmap({ cells }: { cells: HeatmapCell[] }) {
  const c = useColors();
  // Spalten = Wochen, Zeilen = Wochentage (Mo bis So)
  const weeks: HeatmapCell[][] = [];
  let col: HeatmapCell[] = [];
  for (const cell of cells) {
    col.push(cell);
    const [y, m, d] = cell.date.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() === 0) {
      weeks.push(col);
      col = [];
    }
  }
  if (col.length) weeks.push(col);
  const color = (cell: HeatmapCell) => {
    if (cell.scheduled === 0) return c.surfaceAlt;
    const r = cell.done / cell.scheduled;
    if (r === 0) return c.border;
    if (r < 0.5) return 'rgba(217,184,106,0.35)';
    if (r < 1) return 'rgba(217,184,106,0.65)';
    return c.accent;
  };
  return (
    <View accessibilityLabel="Heatmap der letzten Wochen" style={{ flexDirection: 'row', gap: 4 }}>
      {weeks.map((w, i) => (
        <View key={i} style={{ gap: 4 }}>
          {w.map((cell) => (
            <View key={cell.date} style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: color(cell) }} />
          ))}
        </View>
      ))}
    </View>
  );
}
