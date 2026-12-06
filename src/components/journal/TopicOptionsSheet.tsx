import { Alert } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useJournalEntries, useJournalTopics } from '../../store/journalStore';
import { ActionSheet, type ActionSheetItem } from '../ui/ActionSheet';
import type { JournalTopic } from '../../types/journal';

interface Props {
  /** The topic whose options are shown; null hides the sheet. */
  topic: JournalTopic | null;
  onClose: () => void;
  onEdit: (topic: JournalTopic) => void;
}

function errorAlert(e: unknown) {
  Alert.alert('Error', e instanceof Error ? e.message : 'Something went wrong.');
}

/** ☰ menu for a topic: Edit, Archive / Unarchive, Delete (only while no entry uses it). */
export function TopicOptionsSheet({ topic, onClose, onEdit }: Props) {
  const { user } = useAuth();
  const { setArchived, remove } = useJournalTopics(user?.uid);
  const { entries } = useJournalEntries(user?.uid);

  const items: ActionSheetItem[] = [];
  if (topic) {
    const used = entries.filter((e) => e.thoughts[topic.id]).length;

    items.push({ label: 'Edit', icon: 'edit', onPress: () => onEdit(topic) });

    if (topic.archivedAt) {
      items.push({ label: 'Unarchive', icon: 'unarchive', onPress: () => setArchived(topic.id, false).catch(errorAlert) });
    } else {
      items.push({
        label: 'Archive',
        icon: 'archive',
        onPress: () => Alert.alert(
          'Archive topic',
          `Stop offering "${topic.name}" in new entries? Past thoughts are kept and you can unarchive it any time.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Archive', onPress: () => setArchived(topic.id, true).catch(errorAlert) },
          ],
        ),
      });
    }

    items.push({
      label: 'Delete',
      icon: 'delete-outline',
      destructive: true,
      muted: used > 0,
      onPress: () => {
        if (used > 0) {
          Alert.alert(
            "Can't delete",
            `"${topic.name}" has thoughts in ${used} entr${used === 1 ? 'y' : 'ies'}. Archive it instead to keep them.`,
          );
          return;
        }
        Alert.alert('Delete topic', `Remove "${topic.name}"? This can't be undone.`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => remove(topic.id).catch(errorAlert) },
        ]);
      },
    });
  }

  return <ActionSheet visible={!!topic} title={topic?.name} items={items} onClose={onClose} />;
}
