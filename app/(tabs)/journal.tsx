import { useState } from 'react';
import { View, Text, Pressable, ScrollView, FlatList, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useJournalEntries, useJournalTopics } from '../../src/store/journalStore';
import { SUGGESTED_TOPICS, type JournalEntry, type JournalTopic } from '../../src/types/journal';
import { Button } from '../../src/components/ui/Button';
import { DragHandle } from '../../src/components/ui/DragHandle';
import { Segmented } from '../../src/components/ui/Segmented';
import { TopicFormModal } from '../../src/components/journal/TopicFormModal';
import { TopicOptionsSheet } from '../../src/components/journal/TopicOptionsSheet';
import { useBottomBarAction } from '../../src/store/bottomBarStore';
import { fromISO } from '../../src/lib/schedule';
import { colors, spacing, font, radius } from '../../src/theme';

type View_ = 'entries' | 'topics';

function formatDay(iso: string) {
  return fromISO(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export default function JournalScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { topics, loaded: topicsLoaded, add, addMany, update } = useJournalTopics(user?.uid);
  const { entries, loaded: entriesLoaded } = useJournalEntries(user?.uid);

  const [view, setView] = useState<View_>('entries');
  const [filterId, setFilterId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<JournalTopic | undefined>();
  const [menuTopic, setMenuTopic] = useState<JournalTopic | null>(null);

  const openTopicForm = (topic?: JournalTopic) => { setEditing(topic); setFormOpen(true); };

  useBottomBarAction(
    view === 'entries' ? 'New entry' : 'New topic',
    'add',
    () => (view === 'entries' ? router.push('/journal/entry/new') : openTopicForm()),
  );

  const topicById = new Map(topics.map((t) => [t.id, t]));
  const active = topics.filter((t) => !t.archivedAt);
  const archived = topics.filter((t) => t.archivedAt);
  const countFor = (topicId: string) => entries.filter((e) => e.thoughts[topicId]).length;

  // With a topic selected, show only entries that have thoughts on it.
  const shown = filterId ? entries.filter((e) => e.thoughts[filterId]) : entries;
  const filterTopic = filterId ? topicById.get(filterId) : undefined;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <View style={styles.switcher}>
        <Segmented
          options={[{ value: 'entries', label: 'Entries' }, { value: 'topics', label: 'Topics' }]}
          value={view}
          onChange={setView}
        />
      </View>

      {view === 'entries' ? (
        <>
          {topics.length > 0 && (
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <Chip label="All" active={!filterId} onPress={() => setFilterId(null)} />
                {topics.map((t) => (
                  <Chip
                    key={t.id}
                    label={t.name}
                    color={t.color}
                    icon={t.icon}
                    active={filterId === t.id}
                    onPress={() => setFilterId(filterId === t.id ? null : t.id)}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          <FlatList
            data={shown}
            keyExtractor={(e) => e.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <EntryCard
                entry={item}
                topicById={topicById}
                onlyTopic={filterTopic}
                onPress={() => router.push(`/journal/entry/${item.id}`)}
              />
            )}
            ListEmptyComponent={
              entriesLoaded && topicsLoaded ? (
                <View style={styles.empty}>
                  <MaterialIcons name="menu-book" size={48} color={colors.textDim} />
                  <Text style={styles.emptyTitle}>{filterTopic ? `Nothing on ${filterTopic.name} yet` : 'No entries yet'}</Text>
                  <Text style={styles.emptyText}>
                    {filterTopic
                      ? 'Entries where you wrote about this topic will show up here.'
                      : 'Write down what is on your mind, topic by topic.'}
                  </Text>
                  {!filterTopic && <Button label="Write your first entry" variant="primary" onPress={() => router.push('/journal/entry/new')} />}
                </View>
              ) : null
            }
          />
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {topicsLoaded && topics.length === 0 ? (
            <View style={styles.empty}>
              <MaterialIcons name="label-outline" size={48} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No topics yet</Text>
              <Text style={styles.emptyText}>
                Topics are the recurring subjects you want to think about.{'\n'}Each entry can cover any of them separately.
              </Text>
              <View style={styles.suggestions}>
                {SUGGESTED_TOPICS.map((t) => (
                  <View key={t.name} style={[styles.suggestion, { backgroundColor: `${t.color}22` }]}>
                    <MaterialIcons name={t.icon} size={14} color={t.color} />
                    <Text style={[styles.suggestionText, { color: t.color }]}>{t.name}</Text>
                  </View>
                ))}
              </View>
              <Button label="Start with these five" variant="primary" onPress={() => addMany(SUGGESTED_TOPICS)} />
              <Pressable onPress={() => openTopicForm()} hitSlop={8}>
                <Text style={styles.link}>or create your own</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {active.map((t) => (
                <TopicRow
                  key={t.id}
                  topic={t}
                  count={countFor(t.id)}
                  onPress={() => { setFilterId(t.id); setView('entries'); }}
                  onMenu={() => setMenuTopic(t)}
                />
              ))}
              {archived.length > 0 && (
                <View style={styles.archived}>
                  <Pressable style={styles.archivedToggle} onPress={() => setShowArchived((v) => !v)} hitSlop={6}>
                    <MaterialIcons name={showArchived ? 'expand-less' : 'expand-more'} size={20} color={colors.textMuted} />
                    <Text style={styles.archivedTitle}>Archived ({archived.length})</Text>
                  </Pressable>
                  {showArchived && archived.map((t) => (
                    <TopicRow
                      key={t.id}
                      topic={t}
                      count={countFor(t.id)}
                      onPress={() => { setFilterId(t.id); setView('entries'); }}
                      onMenu={() => setMenuTopic(t)}
                      dimmed
                    />
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      <TopicFormModal
        visible={formOpen}
        topic={editing}
        onClose={() => setFormOpen(false)}
        onSave={(data) => (editing ? update(editing.id, data) : add(data))}
      />
      <TopicOptionsSheet
        topic={menuTopic}
        onClose={() => setMenuTopic(null)}
        onEdit={(t) => { setMenuTopic(null); openTopicForm(t); }}
      />
    </SafeAreaView>
  );
}

function Chip({
  label, active, onPress, color = colors.accent, icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  color?: string;
  icon?: JournalTopic['icon'];
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: `${color}22`, borderColor: color }]}
    >
      {icon ? <MaterialIcons name={icon} size={14} color={active ? color : colors.textMuted} /> : null}
      <Text style={[styles.chipText, active && { color }]}>{label}</Text>
    </Pressable>
  );
}

function EntryCard({
  entry, topicById, onlyTopic, onPress,
}: {
  entry: JournalEntry;
  topicById: Map<string, JournalTopic>;
  /** When set, the card previews this topic's thoughts instead of every topic's. */
  onlyTopic?: JournalTopic;
  onPress: () => void;
}) {
  const ids = onlyTopic ? [onlyTopic.id] : Object.keys(entry.thoughts);
  // Keep the topics' own display order rather than the object's key order.
  const sorted = ids
    .map((id) => topicById.get(id))
    .filter((t): t is JournalTopic => !!t)
    .sort((a, b) => a.order - b.order);

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Text style={styles.cardDate}>{formatDay(entry.date)}</Text>
      {sorted.length === 0 ? (
        <Text style={styles.cardEmpty}>Empty entry</Text>
      ) : (
        sorted.map((t) => (
          <View key={t.id} style={styles.cardThought}>
            <View style={styles.cardTopic}>
              <MaterialIcons name={t.icon} size={14} color={t.color} />
              <Text style={[styles.cardTopicName, { color: t.color }]}>{t.name}</Text>
            </View>
            <Text style={styles.cardText} numberOfLines={onlyTopic ? 6 : 2}>{entry.thoughts[t.id]}</Text>
          </View>
        ))
      )}
    </Pressable>
  );
}

function TopicRow({
  topic, count, onPress, onMenu, dimmed,
}: {
  topic: JournalTopic;
  count: number;
  onPress: () => void;
  onMenu: () => void;
  dimmed?: boolean;
}) {
  return (
    <Pressable style={[styles.row, dimmed && styles.dimmed]} onPress={onPress}>
      <View style={[styles.iconWrap, { backgroundColor: `${topic.color}22` }]}>
        <MaterialIcons name={topic.icon} size={22} color={topic.color} />
      </View>
      <View style={styles.rowMain}>
        <Text style={styles.rowName}>{topic.name}</Text>
        <Text style={styles.rowMeta}>{count === 0 ? 'No entries yet' : `${count} entr${count === 1 ? 'y' : 'ies'}`}</Text>
      </View>
      <DragHandle onPress={onMenu} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  switcher: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  chips: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md, paddingVertical: 6,
    borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipText: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600' },
  list: { padding: spacing.lg, gap: 8, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  emptyTitle: { color: colors.text, fontSize: font.lg, fontWeight: '600' },
  emptyText: { color: colors.textDim, fontSize: font.md, textAlign: 'center', lineHeight: 22 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm, marginVertical: spacing.sm },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 4 },
  suggestionText: { fontSize: font.sm, fontWeight: '600' },
  link: { color: colors.accent, fontSize: font.sm },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.surface2,
    padding: spacing.lg, gap: spacing.md,
  },
  cardDate: { color: colors.text, fontSize: font.md, fontWeight: '700' },
  cardEmpty: { color: colors.textDim, fontSize: font.sm },
  cardThought: { gap: 2 },
  cardTopic: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardTopicName: { fontSize: font.sm, fontWeight: '600' },
  cardText: { color: colors.textMuted, fontSize: font.md, lineHeight: 20 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.surface2,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  dimmed: { opacity: 0.6 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rowMain: { flex: 1, gap: 2 },
  rowName: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  rowMeta: { color: colors.textMuted, fontSize: font.sm },
  archived: { marginTop: spacing.lg, gap: 8 },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  archivedTitle: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600' },
});
