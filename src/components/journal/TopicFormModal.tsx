import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { TOPIC_COLORS, TOPIC_ICONS, type JournalTopic, type TopicIcon } from '../../types/journal';
import { colors, spacing, font } from '../../theme';

interface Props {
  visible: boolean;
  /** The topic being edited; undefined creates a new one. */
  topic?: JournalTopic;
  onClose: () => void;
  /** Persists the topic. Resolves to the topic id (new or existing). */
  onSave: (data: { name: string; icon: TopicIcon; color: string }) => Promise<unknown>;
}

/** Create / edit form for a journal topic. */
export function TopicFormModal({ visible, topic, onClose, onSave }: Props) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<TopicIcon>(TOPIC_ICONS[0]);
  const [color, setColor] = useState(TOPIC_COLORS[0]);
  const [saving, setSaving] = useState(false);

  // Reset the fields every time the form opens.
  useEffect(() => {
    if (!visible) return;
    setName(topic?.name ?? '');
    setIcon(topic?.icon ?? TOPIC_ICONS[0]);
    setColor(topic?.color ?? TOPIC_COLORS[0]);
    setSaving(false);
  }, [visible, topic]);

  async function save() {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), icon, color });
      onClose();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not save topic.');
      setSaving(false);
    }
  }

  return (
    <Modal title={topic ? 'Edit topic' : 'New topic'} visible={visible} onClose={onClose}>
      <View style={styles.body}>
        <View style={styles.preview}>
          <View style={[styles.previewIcon, { backgroundColor: `${color}22` }]}>
            <MaterialIcons name={icon} size={28} color={color} />
          </View>
          <Text style={[styles.previewName, { color }]}>{name.trim() || 'Topic name'}</Text>
        </View>

        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Work" autoFocus={!topic} />

        <View style={styles.field}>
          <Text style={styles.label}>Colour</Text>
          <View style={styles.wrap}>
            {TOPIC_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchActive]}
              >
                {color === c && <MaterialIcons name="check" size={18} color="#fff" />}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Icon</Text>
          <View style={styles.wrap}>
            {TOPIC_ICONS.map((i) => {
              const active = icon === i;
              return (
                <Pressable
                  key={i}
                  onPress={() => setIcon(i)}
                  style={[styles.iconOption, active && { borderColor: color, backgroundColor: `${color}22` }]}
                >
                  <MaterialIcons name={i} size={22} color={active ? color : colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.row}>
          <Button label="Cancel" onPress={onClose} style={styles.flex1} disabled={saving} />
          <Button
            label={topic ? 'Save' : 'Create'}
            variant="primary"
            onPress={save}
            disabled={!name.trim() || saving}
            style={styles.flex1}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg, paddingBottom: spacing.sm },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  previewIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  previewName: { fontSize: font.lg, fontWeight: '700', flexShrink: 1 },
  field: { gap: spacing.xs },
  label: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  swatchActive: { borderColor: colors.text },
  iconOption: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  flex1: { flex: 1 },
});
