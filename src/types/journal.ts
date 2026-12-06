import type { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type TopicIcon = ComponentProps<typeof MaterialIcons>['name'];

/**
 * A recurring subject you keep coming back to in the journal (Work, Family, Sleep, …).
 * Every entry can hold separate thoughts for any number of topics.
 */
export interface JournalTopic {
  id: string;
  name: string;
  icon: TopicIcon;
  color: string;       // hex
  order: number;       // display position, ascending
  archivedAt?: string; // ISO datetime; archived topics stay on old entries but can't be added to new ones
  createdAt: string;
}

/** One journal entry: a day, plus what you thought about each topic (topicId → text). */
export interface JournalEntry {
  id: string;
  date: string;                       // local day, YYYY-MM-DD
  thoughts: Record<string, string>;   // only topics with text are stored
  createdAt: string;
  updatedAt: string;
}

export const TOPIC_COLORS = [
  '#3B82F6', '#22C55E', '#EAB308', '#F97316',
  '#EF4444', '#EC4899', '#A855F7', '#14B8A6',
];

export const TOPIC_ICONS: TopicIcon[] = [
  'work', 'people', 'favorite', 'home', 'fitness-center', 'savings',
  'school', 'self-improvement', 'psychology', 'bedtime', 'palette', 'travel-explore',
  'restaurant', 'pets', 'music-note', 'lightbulb', 'sentiment-satisfied', 'star',
];

/** Offered as a one-tap starting set when there are no topics yet. */
export const SUGGESTED_TOPICS: Omit<JournalTopic, 'id' | 'createdAt' | 'order'>[] = [
  { name: 'Work',          icon: 'work',             color: '#3B82F6' },
  { name: 'Relationships', icon: 'people',           color: '#EC4899' },
  { name: 'Health',        icon: 'favorite',         color: '#22C55E' },
  { name: 'Mindset',       icon: 'self-improvement', color: '#A855F7' },
  { name: 'Ideas',         icon: 'lightbulb',        color: '#EAB308' },
];
