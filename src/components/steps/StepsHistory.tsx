import { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { StepBar } from './StepBar';
import { StepsBarChart } from './StepsBarChart';
import { WeightDateFilterModal } from '../weight/WeightDateFilterModal';
import { colors, font, radius, spacing } from '../../theme';
import { addDays, diffDays, fromISO, todayISO } from '../../lib/schedule';
import { bucketSteps, monthsAgo, type StepAgg, type StepDayValue } from '../../lib/stepPeriods';
import { useStepDays } from '../../store/stepsStore';
import { readDailyRange, type HealthStatus } from '../../lib/healthConnect';

type Range =
  | { kind: 'week' }
  | { kind: 'months'; months: number; label: string }
  | { kind: 'custom'; from: string; to: string };

const PRESETS: { months: number; label: string }[] = [
  { months: 1, label: '1M' }, { months: 3, label: '3M' }, { months: 6, label: '6M' }, { months: 12, label: '1Y' },
];
const AGGS: { agg: StepAgg; label: string }[] = [
  { agg: 'day', label: 'Daily' }, { agg: 'week', label: 'Weekly' }, { agg: 'month', label: 'Monthly' },
];

function resolve(range: Range): { from: string; to: string } {
  const today = todayISO();
  if (range.kind === 'week') return { from: addDays(today, -7), to: addDays(today, -1) };
  if (range.kind === 'months') return { from: monthsAgo(today, range.months), to: today };
  return { from: range.from, to: range.to };
}

function defaultAgg(from: string, to: string): StepAgg {
  return diffDays(to, from) <= 45 ? 'day' : 'week';
}

const fmtDate = (iso: string, withYear = false) =>
  fromISO(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
const fmtRowDate = (iso: string) =>
  fromISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function bucketLabel(startISO: string, endISO: string, agg: StepAgg) {
  if (agg === 'day') return fmtRowDate(startISO);
  if (agg === 'month') return fromISO(startISO).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return `${fmtDate(startISO)} – ${fmtDate(endISO)}`;
}

interface Props {
  uid: string | null | undefined;
  goal: number;
  healthStatus: HealthStatus | null;
}

/** Past steps: the previous 7 days as progress bars, or a bar chart over a month to a year or custom dates. */
export function StepsHistory({ uid, goal, healthStatus }: Props) {
  const [range, setRange] = useState<Range>({ kind: 'week' });
  const [agg, setAgg] = useState<StepAgg>('day');
  const [filterOpen, setFilterOpen] = useState(false);
  const { from, to } = resolve(range);
  const { days: watchDays } = useStepDays(uid, from);
  const [hcDays, setHcDays] = useState<StepDayValue[]>([]);

  useEffect(() => {
    if (healthStatus !== 'connected') { setHcDays([]); return; }
    let live = true;
    readDailyRange(from, to).then((d) => { if (live) setHcDays(d); }).catch(() => {});
    return () => { live = false; };
  }, [healthStatus, from, to]);

  function pick(r: Range) {
    setRange(r);
    const { from: f, to: t } = resolve(r);
    setAgg(r.kind === 'week' ? 'day' : defaultAgg(f, t));
  }

  // The watch's own totals win; Health Connect fills the days the watch app never sent.
  const merged = useMemo<StepDayValue[]>(() => {
    const map = new Map<string, StepDayValue>();
    for (const d of hcDays) map.set(d.date, { date: d.date, steps: d.steps, distanceKm: d.distanceKm });
    for (const d of watchDays) map.set(d.date, { date: d.date, steps: d.steps, distanceKm: d.metres / 1000 });
    return [...map.values()].filter((d) => d.date >= from && d.date <= to);
  }, [hcDays, watchDays, from, to]);

  const isWeek = range.kind === 'week';
  const buckets = useMemo(() => bucketSteps(merged, isWeek ? 'day' : agg, from, to), [merged, isWeek, agg, from, to]);
  const withData = buckets.filter((b) => b.days > 0);
  const totalSteps = merged.reduce((a, d) => a + d.steps, 0);
  const totalKm = merged.reduce((a, d) => a + d.distanceKm, 0);
  const dayCount = merged.filter((d) => d.steps > 0).length;
  const unit = agg === 'day' ? 'day' : agg === 'week' ? 'week' : 'month';

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{isWeek ? 'Previous 7 days' : `${fmtDate(from, true)} – ${fmtDate(to, true)}`}</Text>

      <View style={styles.chipRow}>
        <Chip label="7D" active={isWeek} onPress={() => pick({ kind: 'week' })} />
        {PRESETS.map((p) => (
          <Chip key={p.months} label={p.label} active={range.kind === 'months' && range.months === p.months}
            onPress={() => pick({ kind: 'months', months: p.months, label: p.label })} />
        ))}
        <Pressable onPress={() => setFilterOpen(true)} style={[styles.chip, styles.chipIcon, range.kind === 'custom' && styles.chipActive]}>
          <MaterialIcons name="tune" size={14} color={range.kind === 'custom' ? '#fff' : colors.textMuted} />
        </Pressable>
      </View>

      {!isWeek && (
        <View style={styles.chipRow}>
          {AGGS.map((a) => <Chip key={a.agg} label={a.label} active={agg === a.agg} onPress={() => setAgg(a.agg)} />)}
        </View>
      )}

      <View style={styles.card}>
        {isWeek ? (
          [...buckets].reverse().map((b) => (
            <View key={b.key} style={styles.row}>
              <Text style={styles.rowLabel}>{fmtRowDate(b.startISO)}</Text>
              <StepBar steps={b.value} goal={goal} />
              <Text style={styles.rowValue}>{b.value.toLocaleString()}</Text>
            </View>
          ))
        ) : withData.length === 0 ? (
          <Text style={styles.empty}>No steps recorded in this period.</Text>
        ) : (
          <StepsBarChart
            bars={buckets.map((b) => ({ key: b.key, value: b.value, label: bucketLabel(b.startISO, b.endISO, agg) }))}
            goal={goal}
            firstLabel={fmtDate(buckets[0].startISO)}
            lastLabel={fmtDate(buckets[buckets.length - 1].endISO > to ? to : buckets[buckets.length - 1].endISO)}
          />
        )}
        {!isWeek && agg !== 'day' && withData.length > 0 && <Text style={styles.note}>Each bar is the average steps per day in that {unit}.</Text>}
        <Text style={styles.note}>Bar end / dashed line = your goal ({goal.toLocaleString()}). Dark green: above goal. Gold: 200 %.</Text>
      </View>

      {!isWeek && dayCount > 0 && (
        <View style={styles.stats}>
          <Stat value={totalSteps.toLocaleString()} label="Total steps" />
          <Stat value={`${totalKm.toFixed(1)} km`} label="Total distance" />
          <Stat value={Math.round(totalSteps / dayCount).toLocaleString()} label="Avg daily" />
        </View>
      )}

      <WeightDateFilterModal
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={range.kind === 'custom' ? { from: range.from, to: range.to } : null}
        onApply={(r) => pick({ kind: 'custom', from: r.from, to: r.to > todayISO() ? todayISO() : r.to })}
        onClear={() => pick({ kind: 'week' })}
      />
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  title: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: spacing.md },
  chipRow: { flexDirection: 'row', gap: spacing.xs },
  chip: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 5,
    borderRadius: radius.sm - 2, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipIcon: { flex: 0.7 },
  chipText: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  chipTextActive: { color: '#fff' },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: spacing.lg, gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowLabel: { color: colors.textMuted, fontSize: font.sm, width: 84 },
  rowValue: { color: colors.text, fontSize: font.sm, width: 56, textAlign: 'right' },
  note: { color: colors.textDim, fontSize: 11 },
  empty: { color: colors.textDim, fontSize: font.sm, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
  },
  statValue: { color: colors.text, fontSize: font.md, fontWeight: '700' },
  statLabel: { color: colors.textMuted, fontSize: font.sm },
});
