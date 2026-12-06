import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useAuth } from '../../../src/context/AuthContext';
import { cleanThoughts, useJournalEntries, useJournalTopics } from '../../../src/store/journalStore';
import { Button } from '../../../src/components/ui/Button';
import { DatePicker } from '../../../src/components/ui/DatePicker';
import { Input } from '../../../src/components/ui/Input';
import { TopicFormModal } from '../../../src/components/journal/TopicFormModal';
import { todayISO } from '../../../src/lib/schedule';
import type { JournalEntry, JournalTopic } from '../../../src/types/journal';
import { colors, spacing, font, radius } from '../../../src/theme';

export default function JournalEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { entries, loaded } = useJournalEntries(user?.uid);
  const { topics, loaded: topicsLoaded } = useJournalTopics(user?.uid);

  const isNew = id === 'new';
  const existing = isNew ? undefined : entries.find((e) => e.id === id);

  // Wait for Firestore before mounting the form so initial state isn't empty defaults.
  if (!topicsLoaded || (!isNew && (!loaded || !existing))) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <Header title="Entry" onBack={() => router.back()} />
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{topicsLoaded && loaded ? 'Entry not found.' : 'Loading…'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return <EntryForm key={existing?.id ?? 'new'} existing={existing} topics={topics} />;
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} style={styles.back}><Text style={styles.backText}>‹ Back</Text></Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 48 }} />
    </View>
  );
}

function EntryForm({ existing, topics }: { existing?: JournalEntry; topics: JournalTopic[] }) {
  const router = useRouter();
  const { user } = useAuth();
  const { add, update, remove } = useJournalEntries(user?.uid);
  const { add: addTopic } = useJournalTopics(user?.uid);
  const isNew = !existing;

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [thoughts, setThoughts] = useState<Record<string, string>>(existing?.thoughts ?? {});
  // Topics whose box is showing: those with text already, plus any added while editing.
  const [openIds, setOpenIds] = useState<string[]>(Object.keys(existing?.thoughts ?? {}));
  const [topicFormOpen, setTopicFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const byId = new Map(topics.map((t) => [t.id, t]));
  // Shown in topic order. A topic archived after being written on still shows, so its text stays editable.
  const openTopics = topics.filter((t) => openIds.includes(t.id));
  const available = topics.filter((t) => !t.archivedAt && !openIds.includes(t.id));
  const hasText = Object.values(thoughts).some((t) => t.trim());

  async function save() {
    if (!hasText || saving) return;
    setSaving(true);
    try {
      // Only keep text for topics that still exist.
      const kept = Object.fromEntries(Object.entries(thoughts).filter(([topicId]) => byId.has(topicId)));
      if (isNew) await add({ date, thoughts: kept });
      else await update(existing!.id, { date, thoughts: kept });
      router.back();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not save entry.');
      setSaving(false);
    }
  }

  function confirmRemove(topic: JournalTopic) {
    if (!thoughts[topic.id]?.trim()) {
      closeTopic(topic.id);
      return;
    }
    Alert.alert('Remove from entry', `Discard what you wrote about ${topic.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => closeTopic(topic.id) },
    ]);
  }

  function closeTopic(topicId: string) {
    setOpenIds((ids) => ids.filter((i) => i !== topicId));
    setThoughts((t) => cleanThoughts({ ...t, [topicId]: '' }));
  }

  function confirmDelete() {
    Alert.alert('Delete entry', "Delete this entry and everything in it? This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove(existing!.id).then(
          () => router.back(),
          (e: unknown) => Alert.alert('Error', e instanceof Error ? e.message : 'Could not delete entry.'),
        ),
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Header title={isNew ? 'New entry' : 'Edit entry'} onBack={() => router.back()} />

      <KeyboardAwareScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <DatePicker label="Date" value={date} onChange={setDate} maxDate={todayISO()} />

        {openTopics.map((t) => (
          <View key={t.id} style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={[styles.sectionIcon, { backgroundColor: `${t.color}22` }]}>
                <MaterialIcons name={t.icon} size={16} color={t.color} />
              </View>
              <Text style={[styles.sectionName, { color: t.color }]}>{t.name}</Text>
              <Pressable onPress={() => confirmRemove(t)} hitSlop={10} accessibilityLabel={`Remove ${t.name}`}>
                <MaterialIcons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <Input
              value={thoughts[t.id] ?? ''}
              onChangeText={(text) => setThoughts((prev) => ({ ...prev, [t.id]: text }))}
              placeholder={`What's on your mind about ${t.name.toLowerCase()}?`}
              multiline
              textAlignVertical="top"
              style={styles.thoughtInput}
              autoFocus={!existing?.thoughts[t.id] && openIds[openIds.length - 1] === t.id}
            />
          </View>
        ))}

        <View style={styles.addBlock}>
          <Text style={styles.addLabel}>{openTopics.length === 0 ? "What's on your mind?" : 'Add another topic'}</Text>
          <View style={styles.chips}>
            {available.map((t) => (
              <Pressable
                key={t.id}
                style={[styles.chip, { backgroundColor: `${t.color}22` }]}
                onPress={() => setOpenIds((ids) => [...ids, t.id])}
              >
                <MaterialIcons name={t.icon} size={14} color={t.color} />
                <Text style={[styles.chipText, { color: t.color }]}>{t.name}</Text>
              </Pressable>
            ))}
            <Pressable style={[styles.chip, styles.chipNew]} onPress={() => setTopicFormOpen(true)}>
              <MaterialIcons name="add" size={14} color={colors.textMuted} />
              <Text style={[styles.chipText, { color: colors.textMuted }]}>New topic</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.formRow}>
          <Button label="Cancel" onPress={() => router.back()} style={styles.flex1} disabled={saving} />
          <Button
            label={isNew ? 'Save entry' : 'Save'}
            variant="primary"
            onPress={save}
            disabled={!hasText || saving}
            style={styles.flex1}
          />
        </View>

        {!isNew && <Button label="Delete entry" variant="danger" onPress={confirmDelete} disabled={saving} />}
      </KeyboardAwareScrollView>

      <TopicFormModal
        visible={topicFormOpen}
        onClose={() => setTopicFormOpen(false)}
        // A topic created from here is opened right away, ready to type in.
        onSave={async (data) => {
          const topicId = await addTopic(data);
          setOpenIds((ids) => [...ids, topicId]);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  back: { width: 48, paddingVertical: spacing.xs },
  backText: { color: colors.accent, fontSize: font.lg },
  headerTitle: { color: colors.text, fontSize: font.lg, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textDim, fontSize: font.md },
  body: { padding: spacing.lg, gap: spacing.lg },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sectionName: { flex: 1, fontSize: font.md, fontWeight: '700' },
  thoughtInput: { minHeight: 120, borderRadius: radius.sm },
  addBlock: { gap: spacing.sm },
  addLabel: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 16 },
  chipNew: { borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  chipText: { fontSize: font.sm, fontWeight: '600' },
  formRow: { flexDirection: 'row', gap: spacing.md },
  flex1: { flex: 1 },
});
