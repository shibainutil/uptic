import { useCallback, useState } from 'react';
import { AppState, View, Text, ScrollView, RefreshControl, StyleSheet, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StepsRing } from '../../src/components/steps/StepsRing';
import { StepsHistory } from '../../src/components/steps/StepsHistory';
import { Modal } from '../../src/components/ui/Modal';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import { ActionBtn } from '../../src/components/habits/ActionBtn';
import { colors, spacing, font, radius } from '../../src/theme';
import { readActivity, useHealthStatus, type DayActivity } from '../../src/lib/healthConnect';
import { useAuth } from '../../src/context/AuthContext';
import { useStepDays, useStepGoal, saveStepGoal } from '../../src/store/stepsStore';
import { localDate } from '../../src/store/waterStore';

/**
 * Steps from the Garmin watch. Prefers what the Uptic Steps watch app sends from the
 * watch's own counter (stored in Firestore); falls back to Health Connect, where Garmin
 * Connect exports them, when the watch app hasn't sent anything.
 */
export default function StepsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { status, connect } = useHealthStatus();
  const goal = useStepGoal(user?.uid);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalText, setGoalText] = useState('');
  const { width } = useWindowDimensions();
  const todayDate = localDate();
  const { days: watchDays } = useStepDays(user?.uid, todayDate);
  const fromWatch = watchDays.length > 0;
  const [hcToday, setHcToday] = useState<DayActivity | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setHcToday((await readActivity(1))[0] ?? null);
    } catch {
      setHcToday(null);
    }
  }, []);

  // Garmin Connect writes to Health Connect whenever the watch syncs, so read again each
  // time the tab is opened and whenever the app comes back to the foreground (this also
  // moves "Today" on after midnight).
  useFocusEffect(useCallback(() => {
    if (status !== 'connected' || fromWatch) return;
    load();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') load(); });
    return () => sub.remove();
  }, [status, load, fromWatch]));

  const w = watchDays.find((d) => d.date === todayDate);
  const today: DayActivity | null = fromWatch
    ? { date: todayDate, steps: w?.steps ?? 0, distanceKm: (w?.metres ?? 0) / 1000, activeKcal: w?.kcal ?? 0, activeMin: (w?.moderateMin ?? 0) + (w?.vigorousMin ?? 0) }
    : hcToday;

  if (!fromWatch && status === null) return <View style={styles.container} />;

  if (!fromWatch && status !== 'connected') {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyIcon}>👟</Text>
        <Text style={styles.emptyTitle}>Connect your Garmin</Text>
        <Text style={styles.emptyText}>
          {status === 'unsupported'
            ? 'This version of the app was built without Health Connect. Install the latest build.'
            : 'Uptic reads your steps from Health Connect, where Garmin Connect saves them after each watch sync.'}
        </Text>
        <View style={styles.emptyActions}>
          {status === 'no-permission' && <ActionBtn label="Connect" icon="link" scheme="blue" onPress={connect} />}
          <ActionBtn label="Paired devices" icon="settings" scheme="grey" onPress={() => router.push('/settings')} />
        </View>
      </View>
    );
  }

  const todaySteps = today?.steps ?? 0;
  const ringSize = Math.floor((width - spacing.lg * 2 - spacing.md) / 2);

  function openGoal() {
    setGoalText(String(goal));
    setGoalOpen(true);
  }
  function submitGoal() {
    const n = Math.round(Number(goalText.replace(/[^\d]/g, '')));
    if (!(n >= 100) || !user) return;
    saveStepGoal(user.uid, n).catch(() => {});
    setGoalOpen(false);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.body}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.accent}
          colors={[colors.accent]}
          onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
        />
      }
    >
      <View style={styles.hero}>
        <StepsRing steps={todaySteps} goal={goal} size={ringSize} strokeWidth={8} onGoalPress={openGoal} />
        <View style={[styles.stats, { height: ringSize }]}>
          <Stat emoji="📏" label="Distance" value={today ? `${today.distanceKm.toFixed(2)} km` : '—'} />
          <Stat
            emoji="🔥"
            label={fromWatch ? 'Total calories' : 'Active calories'}
            value={today ? `${Math.round(today.activeKcal).toLocaleString()} kcal` : '—'}
          />
          <Stat emoji="⏱️" label="Active minutes" value={fromWatch && today ? `${today.activeMin ?? 0} min` : '—'} />
        </View>
      </View>
      <Text style={styles.hint}>
        {fromWatch
          ? "Tap the goal to change it. Distance is the watch's estimate from steps and stride length. Calories are everything burned today (resting + activity). Active minutes are the watch's moderate + vigorous activity minutes."
          : "Tap the goal to change it. Distance is Garmin Connect's. Calories are activity only, without resting calories. Active minutes need the Uptic Steps watch app."}
      </Text>

      <StepsHistory uid={user?.uid} goal={goal} healthStatus={status} />

      <Modal title="Daily step goal" visible={goalOpen} onClose={() => setGoalOpen(false)}>
        <View style={styles.modalBody}>
          <Input label="Steps per day" value={goalText} onChangeText={setGoalText} keyboardType="number-pad" autoFocus />
          <Button label="Save" variant="primary" onPress={submitGoal} />
        </View>
      </Modal>
    </ScrollView>
  );
}

function Stat({ emoji, label, value }: { emoji: string; label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statEmoji}>{emoji}</Text>
      <View style={styles.statText}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.lg, gap: spacing.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stats: { flex: 1, justifyContent: 'space-between', gap: spacing.sm },
  stat: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
  },
  statEmoji: { fontSize: 22 },
  statText: { flex: 1 },
  modalBody: { gap: spacing.lg, paddingBottom: spacing.md },
  statValue: { color: colors.text, fontSize: font.md, fontWeight: '700' },
  statLabel: { color: colors.textMuted, fontSize: font.sm },
  hint: { color: colors.textDim, fontSize: font.sm, textAlign: 'center' },
  empty: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { color: colors.text, fontSize: font.lg, fontWeight: '600' },
  emptyText: { color: colors.textMuted, fontSize: font.md, textAlign: 'center' },
  emptyActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
