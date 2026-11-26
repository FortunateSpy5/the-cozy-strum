import { useState, useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import type { Instrument } from '../../lib/types';
import { subscribeToAuth } from '../../lib/firebase/auth';
import type { UserProfile, SongPracticePreference } from '../../lib/firebase/types';
import {
  toggleFavoriteTab,
  saveSongPracticePreferences,
  onUserProfileChanged,
} from '../../lib/firebase/userService';

interface UsePerSongPracticeMemoryProps {
  tabId: string;
  currentSemitones: number;
  currentSpeed: number;
  currentInstrument: Instrument;
  onRestorePreferences?: (prefs: SongPracticePreference) => void;
}

interface UsePerSongPracticeMemoryReturn {
  user: User | null;
  profile: UserProfile | null;
  isFavorited: boolean;
  isSavingPrefs: boolean;
  toggleFavorite: () => Promise<void>;
}

export function usePerSongPracticeMemory({
  tabId,
  currentSemitones,
  currentSpeed,
  currentInstrument,
  onRestorePreferences,
}: UsePerSongPracticeMemoryProps): UsePerSongPracticeMemoryReturn {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState<boolean>(false);
  const hasRestoredRef = useRef<boolean>(false);
  // Last preferences known to be stored, so unchanged values never trigger a write.
  const lastSavedKeyRef = useRef<string>(
    JSON.stringify({ transpose: currentSemitones, scrollSpeed: currentSpeed, instrumentView: currentInstrument })
  );
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const onRestorePreferencesRef = useRef(onRestorePreferences);
  onRestorePreferencesRef.current = onRestorePreferences;
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    // Recently played is kept locally (recentSongsStorage); no per-view Firestore write.
    const unsubAuth = subscribeToAuth((currentUser, currentProfile) => {
      setUser(currentUser);
      setProfile(currentProfile);
    });

    const unsubProfile = onUserProfileChanged((updatedProfile) => {
      setProfile(updatedProfile);
    });

    return () => {
      unsubAuth();
      unsubProfile();
    };
  }, [tabId]);

  // Restore saved preferences on initial load
  useEffect(() => {
    if (profile && tabId && !hasRestoredRef.current && onRestorePreferencesRef.current) {
      const saved = profile.songPreferences?.[tabId];
      if (saved) {
        hasRestoredRef.current = true;
        lastSavedKeyRef.current = JSON.stringify({
          transpose: saved.transpose, scrollSpeed: saved.scrollSpeed, instrumentView: saved.instrumentView,
        });
        onRestorePreferencesRef.current(saved);
      }
    }
  }, [profile, tabId]);

  // Debounce saving song preferences (2500ms)
  useEffect(() => {
    if (!user || !tabId) return;
    const prefs = { transpose: currentSemitones, scrollSpeed: currentSpeed, instrumentView: currentInstrument };
    const key = JSON.stringify(prefs);
    if (key === lastSavedKeyRef.current) return; // nothing changed: no write

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        if (isMountedRef.current) setIsSavingPrefs(true);
        await saveSongPracticePreferences(user.uid, tabId, prefs);
        lastSavedKeyRef.current = key;
      } catch {
        // silent sync fallback
      } finally {
        if (isMountedRef.current) setIsSavingPrefs(false);
      }
    }, 2500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [user, tabId, currentSemitones, currentSpeed, currentInstrument]);

  const isFavorited = Boolean(tabId && profile?.favoriteTabIds?.includes(tabId));

  const toggleFavorite = async (): Promise<void> => {
    if (!user) {
      alert('Please sign in from the top bar to save songs to your Favorites.');
      return;
    }
    if (!tabId) return;
    try {
      await toggleFavoriteTab(user.uid, tabId);
    } catch (err) {
      console.warn('[The Cozy Strum] Toggle favorite failed:', err);
    }
  };

  return {
    user,
    profile,
    isFavorited,
    isSavingPrefs,
    toggleFavorite,
  };
}
