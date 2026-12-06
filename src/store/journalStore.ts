import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  updateDoc,
  deleteField,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useState, useCallback } from 'react';
import { db } from '../firebase';
import type { JournalEntry, JournalTopic } from '../types/journal';

const TOPICS_COL = 'journalTopics';
const ENTRIES_COL = 'journalEntries';

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function stripUndefined(obj: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/** Drops topics with no text, so an entry only stores what was actually written. */
export function cleanThoughts(thoughts: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [topicId, text] of Object.entries(thoughts)) {
    if (text.trim()) out[topicId] = text.trim();
  }
  return out;
}

export function useJournalTopics(userId: string | null | undefined) {
  const [topics, setTopics] = useState<JournalTopic[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!userId) {
      setTopics([]);
      setLoaded(false);
      return;
    }
    setLoaded(false);
    return onSnapshot(collection(db, 'users', userId, TOPICS_COL), (snap) => {
      const list = snap.docs.map((d) => d.data() as JournalTopic);
      list.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
      setTopics(list);
      setLoaded(true);
    });
  }, [userId]);

  const topicDoc = useCallback((id: string) => doc(db, 'users', userId!, TOPICS_COL, id), [userId]);

  const nextOrder = useCallback(
    () => (topics.length ? Math.max(...topics.map((t) => t.order)) + 1 : 0),
    [topics],
  );

  const add = useCallback(async (data: Omit<JournalTopic, 'id' | 'createdAt' | 'order'>): Promise<string> => {
    const id = uid();
    const docData: JournalTopic = { ...data, id, order: nextOrder(), createdAt: new Date().toISOString() };
    await setDoc(topicDoc(id), stripUndefined(docData));
    return id;
  }, [topicDoc, nextOrder]);

  /** Adds several topics in one write, appended in the given order. */
  const addMany = useCallback(async (items: Omit<JournalTopic, 'id' | 'createdAt' | 'order'>[]) => {
    const batch = writeBatch(db);
    const start = nextOrder();
    const now = new Date().toISOString();
    items.forEach((item, i) => {
      const id = uid();
      batch.set(topicDoc(id), stripUndefined({ ...item, id, order: start + i, createdAt: now }));
    });
    await batch.commit();
  }, [topicDoc, nextOrder]);

  const update = useCallback(async (id: string, data: Partial<Pick<JournalTopic, 'name' | 'icon' | 'color'>>) => {
    await updateDoc(topicDoc(id), stripUndefined(data));
  }, [topicDoc]);

  const setArchived = useCallback(async (id: string, archived: boolean) => {
    await updateDoc(topicDoc(id), { archivedAt: archived ? new Date().toISOString() : deleteField() });
  }, [topicDoc]);

  // Callers must check first: a topic that entries still use should be archived, not deleted.
  const remove = useCallback(async (id: string) => {
    await deleteDoc(topicDoc(id));
  }, [topicDoc]);

  return { topics, loaded, add, addMany, update, setArchived, remove };
}

export function useJournalEntries(userId: string | null | undefined) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!userId) {
      setEntries([]);
      setLoaded(false);
      return;
    }
    setLoaded(false);
    return onSnapshot(collection(db, 'users', userId, ENTRIES_COL), (snap) => {
      const list = snap.docs.map((d) => d.data() as JournalEntry);
      // Newest day first; within a day, most recently created first.
      list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      setEntries(list);
      setLoaded(true);
    });
  }, [userId]);

  const entryDoc = useCallback((id: string) => doc(db, 'users', userId!, ENTRIES_COL, id), [userId]);

  const add = useCallback(async (data: Pick<JournalEntry, 'date' | 'thoughts'>): Promise<string> => {
    const id = uid();
    const now = new Date().toISOString();
    const entry: JournalEntry = { id, date: data.date, thoughts: cleanThoughts(data.thoughts), createdAt: now, updatedAt: now };
    await setDoc(entryDoc(id), entry);
    return id;
  }, [entryDoc]);

  // updateDoc replaces the whole `thoughts` map (only dotted paths merge), so a cleared topic is removed.
  const update = useCallback(async (id: string, data: Pick<JournalEntry, 'date' | 'thoughts'>) => {
    await updateDoc(entryDoc(id), {
      date: data.date,
      thoughts: cleanThoughts(data.thoughts),
      updatedAt: new Date().toISOString(),
    });
  }, [entryDoc]);

  const remove = useCallback(async (id: string) => {
    await deleteDoc(entryDoc(id));
  }, [entryDoc]);

  return { entries, loaded, add, update, remove };
}
