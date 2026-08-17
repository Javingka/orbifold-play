// SPDX-License-Identifier: AGPL-3.0-only
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SkiaReady } from '@/components/async-skia';
import { HarmonyCaptureDialog } from '@/components/harmony-capture-dialog';
import { LibraryConfirmDialog } from '@/components/library-confirm-dialog';
import {
  LibraryMetadataSheet,
  type LibraryMetadataDraft,
} from '@/components/library-metadata-sheet';
import { LibrarySection } from '@/components/library-section';
import { MorphLoader } from '@/components/morph-loader';
import { ParallaxCarousel } from '@/components/parallax-carousel';
import { ParallaxHeaderScroll } from '@/components/parallax-header-scroll';
import { RhythmCaptureDialog } from '@/components/rhythm-capture-dialog';
import { RhythmSoundDialog } from '@/components/rhythm-sound-dialog';
import type { ScaleCarouselOption } from '@/components/scale-blur-carousel';
import { ScaleDialog } from '@/components/scale-dialog';
import { StackedChips } from '@/components/stacked-chips';
import {
  useLibrary,
  type LibrarySaveInput,
  type LibrarySaveMetadata,
  type LibraryStatus,
  type LibraryWriteFailure,
} from '@/components/use-library';
import { SwipeHintText } from '@/components/swipe-hint-text';
import { ViewModeIndicator } from '@/components/view-mode-indicator';
import type { RhythmOrbitLayer } from '@/components/rhythm-orbits';
import {
  getStrudelCycle,
  getStrudelPhase,
  pauseStrudel,
  playStrudel,
  prepareStrudelAudio,
  previewRhythmSound,
  stopStrudel,
} from '@/packages/audio/src/strudel-engine';
import { bjorklund } from '@/packages/music-core/src/euclidean';
import {
  createFiniteTonnetz,
  type FiniteTonnetzFace,
  type TonnetzQuality,
} from '@/packages/music-core/src/finite-tonnetz';
import type { HarmonyDuration } from '@/packages/music-core/src/harmony-duration';
import {
  createHarmonySequenceEntry,
  type HarmonySequenceEntry,
} from '@/packages/music-core/src/harmony-sequence';
import type { HarmonyCaptureAnalysis } from '@/packages/music-core/src/harmony-capture';
import { describeUnreadableLoss } from '@/packages/music-core/src/library-loss';
import type {
  HarmonyPayloadV1,
  LibraryRecord,
  LibraryResourceType,
  RhythmPayloadV1,
} from '@/packages/music-core/src/library-record';
import {
  librarySnapshotsEqual,
  normalizeHarmonySnapshot,
  normalizeRhythmSnapshot,
} from '@/packages/music-core/src/library-snapshot';
import {
  buildPlayablePattern,
  type PlayableRhythmLayer,
} from '@/packages/music-core/src/playable-code';
import type { RhythmCaptureAnalysis } from '@/packages/music-core/src/rhythm-capture';
import { getRhythmSoundOption, type RhythmSoundId } from '@/packages/music-core/src/rhythm-sounds';
import { resolveActiveRowId } from '@/packages/ui-core/src/library-active-row';

const TonnetzArtifact = React.lazy(async () => {
  const module = await import('@/components/tonnetz-artifact');
  return { default: module.TonnetzArtifact };
});
const HarmonySequence = React.lazy(async () => {
  const module = await import('@/components/harmony-sequence');
  return { default: module.HarmonySequence };
});
const GooeyViewSwitch = React.lazy(async () => {
  const module = await import('@/components/gooey-view-switch');
  return { default: module.GooeyViewSwitch };
});
const RhythmOrbits = React.lazy(async () => {
  const module = await import('@/components/rhythm-orbits');
  return { default: module.RhythmOrbits };
});

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
const INITIAL_BPM = 120;
const MAX_SEQUENCE_LENGTH = 16;
const SCALE_OPTIONS: readonly ScaleCarouselOption[] = [
  { id: 'c-major', rootPc: 0, mode: 'major', title: 'C MAJOR', subtitle: 'IONIAN' },
  { id: 'c-minor', rootPc: 0, mode: 'minor', title: 'C MINOR', subtitle: 'AEOLIAN' },
  { id: 'c-dorian', rootPc: 0, mode: 'dorian', title: 'C DORIAN', subtitle: '♭3 · ♮6' },
  { id: 'c-phrygian', rootPc: 0, mode: 'phrygian', title: 'C PHRYGIAN', subtitle: '♭2 · ♭3' },
  { id: 'c-lydian', rootPc: 0, mode: 'lydian', title: 'C LYDIAN', subtitle: '♯4' },
  { id: 'c-mixolydian', rootPc: 0, mode: 'mixolydian', title: 'C MIXOLYD.', subtitle: '♭7' },
  { id: 'c-locrian', rootPc: 0, mode: 'locrian', title: 'C LOCRIAN', subtitle: '♭2 · ♭5' },
  {
    id: 'c-harmonic-minor',
    rootPc: 0,
    mode: 'harmonic:minor',
    title: 'C HARMONIC',
    subtitle: 'MINOR · ♮7',
  },
];

// The bands below the stage — readout, view-mode indicator, and on harmony the
// sequence strip — are measured, not assumed: together with the stage they form
// the collapsing parallax header, and a wrong height puts the collapse
// threshold in the wrong place. These are first-frame estimates only, replaced
// by the measured height as soon as the bands lay out (step 02.3). They were
// the shipped constants through Phase 01, and `phase-02-inventory.md` §3 records
// the heights they produced at 320 and 390.
const HARMONY_BANDS_ESTIMATE = 126;
const RHYTHM_BANDS_ESTIMATE = 78;

/**
 * Why a store can refuse to save, in the two registers the bar needs: a word
 * small enough to sit where the button would, and a sentence a screen reader
 * can read. `null` means the store is ready and SAVE is a real control.
 *
 * On native the store answers `unsupported`, and the bar says so instead of
 * offering a button that would do nothing (§7.4).
 */
interface SaveUnavailable {
  short: string;
  detail: string;
}

function saveUnavailability(status: LibraryStatus): SaveUnavailable | null {
  if (status === 'ready') return null;
  if (status === 'loading') {
    return { short: 'CHECKING…', detail: 'The library is still being read from this device.' };
  }
  if (status === 'unsupported') {
    return {
      short: 'UNAVAILABLE',
      detail: 'This device has no store for saved resources, so saving is unavailable here.',
    };
  }
  return {
    short: 'UNAVAILABLE',
    detail: 'The library could not be read, so saving is unavailable until that is resolved.',
  };
}

/**
 * The collapsed bar over the instrument: the library's identity for the side,
 * and what that side is currently playing from (OD-2, resolved 2026-08-04).
 *
 * `count` is null until the store answers, and stays null when it cannot: a
 * `· 0` on an unsupported or failed store would claim an empty library.
 *
 * `loaded` is the record this side was loaded from, or null. Once the header is
 * collapsed the instrument is off screen, so the bar is the only thing left
 * that can say which saved resource is open; without it the user scrolls a list
 * with no way to tell which row they are already in. SAVE is deliberately not
 * here — it stays on the pinned transport row, reachable at every scroll
 * position (§13.1 recorded exception).
 *
 * The name is clipped to one line for now. The marquee that lets a long name
 * read in full is step 02.4.
 */
function LibraryBar({
  count,
  label,
  loaded,
}: {
  count: number | null;
  label: string;
  loaded: LibraryRecord | null;
}) {
  return (
    <View style={styles.libraryBar}>
      <Text numberOfLines={1} style={styles.libraryBarText}>
        {label}
        {count === null ? '' : ` · ${count}`}
      </Text>
      {loaded ? (
        <View style={styles.libraryBarLoaded}>
          <Text numberOfLines={1} style={styles.libraryBarName}>
            {loaded.name}
          </Text>
          <Text style={[styles.libraryBarText, styles.libraryBarBpm]}>· {loaded.bpm} BPM</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * SAVE for the side that is on screen, beside the transport.
 *
 * It lives here rather than in the collapsed library bar because that bar only
 * fades in at the very end of the scroll: with an empty library — the first-run
 * case, where saving is the whole point — the control existed but was
 * effectively invisible. The transport row is on screen at every scroll
 * position and on both pages, so the action that turns work into a saved
 * resource is always one tap away.
 */
function SaveControl({
  onSave,
  type,
  unavailable,
}: {
  onSave: (type: LibraryResourceType) => void;
  type: LibraryResourceType;
  unavailable: SaveUnavailable | null;
}) {
  if (unavailable !== null) {
    // Not a disabled button: a control that cannot act is not offered at all,
    // and the reason is stated where the control would have been.
    return (
      <View
        accessibilityLabel={`Saving unavailable. ${unavailable.detail}`}
        accessibilityRole="text"
        style={styles.librarySaveOff}
      >
        <Text numberOfLines={1} style={styles.librarySaveOffLabel}>
          {unavailable.short}
        </Text>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityLabel={`Save ${type}`}
      accessibilityRole="button"
      hitSlop={8}
      onPress={() => onSave(type)}
      style={({ pressed }) => [styles.librarySave, pressed && styles.librarySavePressed]}
    >
      <Text style={styles.librarySaveLabel}>SAVE</Text>
    </Pressable>
  );
}

/**
 * The unsaved-changes indicator (§01.9). It sits next to SAVE, where the
 * remedy is, and it is always on screen — the collapsed library bar is only
 * visible after scrolling, which is exactly where an indicator is of no use.
 *
 * It is its own accessible element rather than a suffix on the SAVE label: the
 * button's job is to say what it does, and a screen reader that reaches it
 * meets this sentence first.
 */
function UnsavedIndicator({ type }: { type: LibraryResourceType }) {
  return (
    <View
      accessibilityLabel={`This ${type} has unsaved changes.`}
      accessibilityRole="text"
      style={styles.unsaved}
    >
      <View style={styles.unsavedDot} />
      <Text style={styles.unsavedLabel}>UNSAVED</Text>
    </View>
  );
}

/**
 * What the flow is trying to achieve, which decides the sheet's title, what the
 * confirmation asks, and which write runs when it is confirmed. Kept separate
 * from `stage` because the same form serves three different outcomes.
 */
type MetadataIntent = 'new' | 'save-as-new' | 'overwrite' | 'edit-metadata';

/**
 * The metadata sheet and its dialogs are one flow, not five components with
 * five open flags: the confirmation is a step *inside* editing, and cancelling
 * it must return to the form with the user's typing intact rather than close
 * everything (§7.3).
 *
 * `error` is a stage of its own rather than a banner because a storage failure
 * must not be dismissable by a stray tap, and because returning from it has to
 * land back on the form the user had filled in, untouched (§7.2).
 *
 * `discard-loss` is a stage for the same two reasons (ADR 0037): it is the one
 * time the user is told that entries the app could never show them are about to
 * stop existing, and cancelling it must land back on the form with their typing
 * intact, because nothing was written and nothing was lost.
 */
interface MetadataFlow {
  draft: LibraryMetadataDraft | null;
  error: string | null;
  intent: MetadataIntent;
  /** Unreadable entries the pending write would destroy; survives the exit. */
  loss: number | null;
  record: LibraryRecord | null;
  side: LibraryResourceType;
  stage: 'closed' | 'choose' | 'form' | 'confirm' | 'delete' | 'error' | 'discard-loss';
}

const CLOSED_METADATA_FLOW: MetadataFlow = {
  draft: null,
  error: null,
  intent: 'new',
  loss: null,
  record: null,
  side: 'harmony',
  stage: 'closed',
};

/**
 * Where dismissing a failure returns to. An overwrite is decided in a dialog
 * with no form behind it, so it returns to that dialog; everything else has the
 * sheet open underneath and returns there.
 */
function returnStageFor(intent: MetadataIntent): MetadataFlow['stage'] {
  return intent === 'overwrite' ? 'choose' : 'form';
}

/** Prefill for a resource that has never been saved (§7.1). */
const DEFAULT_METADATA_DRAFT: LibraryMetadataDraft = {
  name: 'Idea',
  category: { name: 'SKETCHES', colorToken: 'sky' },
};

type InstrumentView = 'harmony' | 'rhythm';
type TransportState = 'idle' | 'loading' | 'playing' | 'error';
type AppRhythmLayer = RhythmOrbitLayer & Omit<PlayableRhythmLayer, 'steps'>;

const INITIAL_RHYTHM_LAYERS: readonly AppRhythmLayer[] = [
  {
    id: 'pulse',
    label: 'Pulse',
    color: '#f3b15a',
    steps: bjorklund(4, 16),
    role: 'pulse',
    soundId: 'kit',
    audioOrbit: 2,
  },
  {
    id: 'click',
    label: 'Click',
    color: '#56cfc4',
    steps: bjorklund(5, 12),
    role: 'click',
    soundId: 'kit',
    audioOrbit: 3,
  },
  {
    id: 'air',
    label: 'Air',
    color: '#e87bac',
    steps: bjorklund(3, 8),
    role: 'air',
    soundId: 'kit',
    audioOrbit: 4,
  },
];

/**
 * The rhythm the app starts on, in the shape dirty-state comparisons use. It is
 * the answer to "has this side been touched at all?" for a rhythm that was
 * never saved: unlike harmony, which starts empty, the rhythm page opens on a
 * default pattern that is the app's, not the user's.
 */
const INITIAL_RHYTHM_PAYLOAD = normalizeRhythmSnapshot({
  bpm: INITIAL_BPM,
  layers: INITIAL_RHYTHM_LAYERS.map((layer) => ({
    role: layer.role,
    steps: layer.steps,
    soundId: layer.soundId,
  })),
}).payload;

const TONNETZ_FACES = createFiniteTonnetz();

/**
 * The face for a saved chord identity. The cut contains all 24 major/minor
 * identities exactly once (`createFiniteTonnetz`), and the codec only accepts
 * `rootPc` 0..11 with `maj`/`min`, so every stored chord resolves — the
 * `undefined` branch exists for the caller to refuse loudly if that ever stops
 * being true, not because it is expected.
 */
function faceFor(rootPc: number, quality: TonnetzQuality): FiniteTonnetzFace | undefined {
  return TONNETZ_FACES.find((face) => face.rootPc === rootPc && face.quality === quality);
}

/**
 * A saved harmony as the editor and the engine both understand it, or `null` if
 * a stored chord has no face in this build. Loading and quick-play share it so
 * that what is heard from a row and what is put in the editor can never be
 * built by two different rules.
 */
function sequenceFromPayload(payload: HarmonyPayloadV1): HarmonySequenceEntry[] | null {
  const entries: HarmonySequenceEntry[] = [];
  for (const entry of payload.entries) {
    const face = faceFor(entry.rootPc, entry.quality);
    if (face === undefined) return null;
    entries.push({ duration: entry.duration, face, muted: entry.muted });
  }
  return entries;
}

/**
 * A saved rhythm mapped onto the app's three orbits by role. The identity of an
 * orbit — colour, label, audio orbit — comes from the app; its music comes
 * entirely from the record, and a role the record does not carry falls silent
 * rather than keeping whatever was there.
 */
function layersFromPayload(payload: RhythmPayloadV1): AppRhythmLayer[] {
  const saved = new Map(payload.layers.map((layer) => [layer.role, layer]));
  return INITIAL_RHYTHM_LAYERS.map((layer) => {
    const match = saved.get(layer.role);
    if (match === undefined) return { ...layer, steps: layer.steps.map(() => 0) };
    return { ...layer, soundId: match.soundId, steps: [...match.steps] };
  });
}

/**
 * What the one engine is currently sounding (§10). There is a single Strudel
 * instance, so without an explicit source a quick-playing row and the editor
 * are indistinguishable: an edit made while a row is sounding would silently
 * replace that row's audio with the editor's, and the transport would still
 * describe the editor. Every live re-apply is therefore gated on the editor
 * actually being the source, and the row feedback reads from the same value.
 */
type AudioSource = { kind: 'editor' } | { kind: 'record'; id: string; name: string };

const EDITOR_SOURCE: AudioSource = { kind: 'editor' };

/**
 * What a side would lose if its content were replaced.
 *
 * `dirty` is the phase's unsaved-changes state: the editor has drifted from the
 * resource it was loaded from. `unsaved-new` is content that was never saved at
 * all, so it has no baseline to have drifted from — invisible to the dirty
 * computation, but destroyed by a load just as completely.
 */
type SideRisk = 'clean' | 'dirty' | 'unsaved-new';

/** One postponed replacement, with the sentence that explains what it costs. */
interface PendingDiscard {
  message: string;
  run: () => void;
  title: string;
}

/**
 * The discard question as one value: the dialog animates out over ~190 ms and
 * would lose its text on the first frame of the exit if closing cleared it.
 */
interface DiscardFlow {
  open: boolean;
  pending: PendingDiscard | null;
}

const CLOSED_DISCARD_FLOW: DiscardFlow = { open: false, pending: null };

/**
 * A library write held back until the user answers for it — today only the
 * `would-discard` refusal (ADR 0037). It keeps the operation and its success
 * sentence together so the retry is the same write, not a rebuilt one.
 */
interface PendingLibraryWrite {
  operation: () => Promise<LibraryWriteOutcome>;
  side: LibraryResourceType;
  success: string;
}

/**
 * What every library write reports back; the shape both controller results
 * already have. `reason` is typed rather than a bare string so a misspelled
 * `would-discard` fails to compile instead of silently never matching.
 */
type LibraryWriteOutcome =
  | { ok: true }
  | { ok: false; discarded?: number; message: string; reason: LibraryWriteFailure };

interface PlaybackSnapshot {
  /**
   * The tempo travels with the snapshot instead of being read from state, so
   * quick-play can sound a record at its saved BPM without the editor's BPM
   * being changed to achieve it (§01.10).
   */
  bpm: number;
  sequence: readonly HarmonySequenceEntry[];
  harmonyIncluded: boolean;
  rhythmIncluded: boolean;
  layers: readonly AppRhythmLayer[];
  source: AudioSource;
}

function hasPlayableAudio(snapshot: PlaybackSnapshot): boolean {
  const hasHarmony = snapshot.harmonyIncluded && snapshot.sequence.some((entry) => !entry.muted);
  const hasRhythm =
    snapshot.rhythmIncluded && snapshot.layers.some((layer) => layer.steps.some(Boolean));
  return hasHarmony || hasRhythm;
}

function chordLabel(face: FiniteTonnetzFace): string {
  return `${NOTE_NAMES[face.rootPc]}${face.quality === 'min' ? 'm' : ''}`;
}

export default function Page() {
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const rhythmStageHeight = Math.max(270, Math.min(360, screenHeight * 0.43));
  const harmonyStageHeight = Math.max(284, Math.min(420, screenHeight * 0.5));
  // Measured band heights behind each side's collapsing header. The bands sit
  // inside a header whose height is derived from them, but they are content-
  // sized and never stretch, so the measurement settles after one pass rather
  // than feeding back into itself.
  const [harmonyBandsHeight, setHarmonyBandsHeight] = useState(HARMONY_BANDS_ESTIMATE);
  const [rhythmBandsHeight, setRhythmBandsHeight] = useState(RHYTHM_BANDS_ESTIMATE);
  const measureHarmonyBands = useCallback((event: LayoutChangeEvent): void => {
    setHarmonyBandsHeight(event.nativeEvent.layout.height);
  }, []);
  const measureRhythmBands = useCallback((event: LayoutChangeEvent): void => {
    setRhythmBandsHeight(event.nativeEvent.layout.height);
  }, []);
  const [view, setView] = useState<InstrumentView>('harmony');
  const [selected, setSelected] = useState<FiniteTonnetzFace | null>(null);
  const [sequence, setSequence] = useState<readonly HarmonySequenceEntry[]>([]);
  const [rhythmLayers, setRhythmLayers] = useState(INITIAL_RHYTHM_LAYERS);
  const [harmonyIncluded, setHarmonyIncluded] = useState(true);
  const [rhythmIncluded, setRhythmIncluded] = useState(true);
  const [selectedScale, setSelectedScale] = useState<ScaleCarouselOption>(
    SCALE_OPTIONS[0] as ScaleCarouselOption,
  );
  const [scaleDialogOpen, setScaleDialogOpen] = useState(false);
  const [rhythmSoundDialogOpen, setRhythmSoundDialogOpen] = useState(false);
  const [harmonyCaptureDialogOpen, setHarmonyCaptureDialogOpen] = useState(false);
  const [rhythmCaptureDialogOpen, setRhythmCaptureDialogOpen] = useState(false);
  const [bpm, setBpm] = useState(INITIAL_BPM);
  const [transport, setTransport] = useState<TransportState>('idle');
  // The H/R tray belongs to the editor's transport, not to the press count of
  // its trigger: playback also starts and stops from the library rows, so the
  // page owns the open state and `StackedChips` follows it.
  const [channelTrayOpen, setChannelTrayOpen] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const playbackRequest = useRef(0);
  const playingRef = useRef(false);
  // Rendered state for the transport label and the row feedback, plus a ref for
  // the handlers that have to read it synchronously — the same pairing
  // `playingRef` already uses, and for the same reason.
  const [audioSource, setAudioSource] = useState<AudioSource | null>(null);
  const audioSourceRef = useRef<AudioSource | null>(null);
  const viewRef = useRef<InstrumentView>('harmony');
  const library = useLibrary();
  const [libraryNotice, setLibraryNotice] = useState<{
    type: LibraryResourceType;
    message: string;
  } | null>(null);
  const harmonyCount = library.records.filter((record) => record.type === 'harmony').length;
  const rhythmCount = library.records.filter((record) => record.type === 'rhythm').length;
  // What the collapsed bar names, per OD-2: the resource this side was loaded
  // from. Null when nothing is loaded — the bar then carries identity alone
  // rather than naming something that is not there.
  const loadedHarmony =
    library.records.find((record) => record.id === library.harmony.loadedId) ?? null;
  const loadedRhythm =
    library.records.find((record) => record.id === library.rhythm.loadedId) ?? null;
  // The metadata flow as one value, so the sheet and its two dialogs can never
  // disagree about which record is being edited. `record` survives closing on
  // purpose: the sheet animates out over ~180 ms and would otherwise resize and
  // lose its title on the first frame of the exit.
  const [metadataFlow, setMetadataFlow] = useState<MetadataFlow>(CLOSED_METADATA_FLOW);
  const metadataRecord = metadataFlow.record;
  const metadataIntent = metadataFlow.intent;
  // One write at a time. Two taps on SAVE before the first promise settles
  // would otherwise store the same idea twice under two different ids.
  const writeInFlight = useRef(false);
  // A write the store refused because it would destroy entries it could not
  // read (ADR 0037). The operation is parked whole rather than reconstructed
  // from the flow: by the time the question is answered the flow may describe
  // something else, and the write the user agreed to is this one.
  const refusedWrite = useRef<PendingLibraryWrite | null>(null);
  // Memoized because the sheet restores these values whenever it opens: a new
  // object every render would reset the form under the user's typing.
  const metadataInitial = useMemo<LibraryMetadataDraft>(
    () =>
      metadataRecord === null || metadataIntent === 'new'
        ? DEFAULT_METADATA_DRAFT
        : { name: metadataRecord.name, category: metadataRecord.category },
    [metadataIntent, metadataRecord],
  );

  useEffect(() => {
    prepareStrudelAudio();
    return () => stopStrudel();
  }, []);

  const setSounding = useCallback((next: AudioSource | null): void => {
    audioSourceRef.current = next;
    setAudioSource(next);
  }, []);

  /** True only while the editor's own content is what the engine is playing. */
  const editorIsSounding = useCallback(
    (): boolean => playingRef.current && audioSourceRef.current?.kind === 'editor',
    [],
  );

  const stopPlayback = useCallback((): void => {
    playbackRequest.current += 1;
    stopStrudel();
    playingRef.current = false;
    setSounding(null);
    setAudioError(null);
    setTransport('idle');
    // The channel tray describes what the editor is playing, so it closes with
    // the sound — from every stop path, not only from the transport chip.
    setChannelTrayOpen(false);
  }, [setSounding]);

  const applyPlayback = useCallback(
    async (snapshot: PlaybackSnapshot): Promise<void> => {
      const request = ++playbackRequest.current;
      const code = buildPlayablePattern({
        ...(snapshot.harmonyIncluded && snapshot.sequence.length > 0
          ? {
              chords: snapshot.sequence.map((entry) => ({
                duration: entry.duration,
                muted: entry.muted,
                rootPc: entry.face.rootPc,
                quality: entry.face.quality,
              })),
            }
          : {}),
        ...(snapshot.rhythmIncluded
          ? {
              rhythmLayers: snapshot.layers.map((layer) => ({
                steps: layer.steps,
                soundId: layer.soundId,
                role: layer.role,
                audioOrbit: layer.audioOrbit,
              })),
            }
          : {}),
      });

      if (code === 'silence') {
        stopStrudel();
        playingRef.current = false;
        setSounding(null);
        setAudioError('NO SOUNDS AVAILABLE · ADD NOTES OR ACTIVE RHYTHM');
        setTransport('idle');
        return;
      }

      const wasPlaying = playingRef.current;
      setAudioError(null);
      // Claimed before the engine answers, so the row a user just tapped shows
      // feedback during the load rather than after it. A request that loses the
      // token below never gets this far a second time.
      setSounding(snapshot.source);
      if (!wasPlaying) setTransport('loading');
      const result = await playStrudel(code, snapshot.bpm);
      if (request !== playbackRequest.current) return;

      if (result.ok) {
        playingRef.current = true;
        setTransport('playing');
      } else {
        stopStrudel();
        playingRef.current = false;
        setSounding(null);
        setAudioError(result.error ?? 'Unknown audio error');
        setTransport('error');
        // Nothing is sounding and nothing will: the tray has nothing to mix.
        setChannelTrayOpen(false);
      }
    },
    [setSounding],
  );

  const currentSnapshot = useCallback(
    (overrides?: Partial<PlaybackSnapshot>): PlaybackSnapshot => ({
      bpm,
      sequence,
      harmonyIncluded,
      rhythmIncluded,
      layers: rhythmLayers,
      source: EDITOR_SOURCE,
      ...overrides,
    }),
    [bpm, harmonyIncluded, rhythmIncluded, rhythmLayers, sequence],
  );

  // The musical identity of each side in the shape the library compares and
  // stores. Both the save flow and the dirty computation read these, so the two
  // can never disagree about what "the harmony in the editor" means.
  const harmonySnapshot = useMemo(
    () =>
      normalizeHarmonySnapshot({
        bpm,
        rootPc: selectedScale.rootPc,
        mode: selectedScale.mode,
        entries: sequence.map((entry) => ({
          rootPc: entry.face.rootPc,
          quality: entry.face.quality,
          duration: entry.duration,
          muted: entry.muted,
        })),
      }),
    [bpm, selectedScale, sequence],
  );
  const rhythmSnapshot = useMemo(
    () =>
      normalizeRhythmSnapshot({
        bpm,
        layers: rhythmLayers.map((layer) => ({
          role: layer.role,
          steps: layer.steps,
          soundId: layer.soundId,
        })),
      }),
    [bpm, rhythmLayers],
  );
  // Computed, never flagged from an edit event: a user who edits and undoes
  // back to the saved state is not dirty (inventory §8). BPM is global and part
  // of both snapshots, so changing it can mark both loaded sides dirty at once.
  // That is intended and deliberately not special-cased.
  const harmonyDirty = library.isDirty('harmony', harmonySnapshot);
  const rhythmDirty = library.isDirty('rhythm', rhythmSnapshot);

  const riskFor = useCallback(
    (type: LibraryResourceType): SideRisk => {
      if (type === 'harmony') {
        if (library.harmony.loadedId !== null) return harmonyDirty ? 'dirty' : 'clean';
        return sequence.length > 0 ? 'unsaved-new' : 'clean';
      }
      if (library.rhythm.loadedId !== null) return rhythmDirty ? 'dirty' : 'clean';
      // Compared at the current BPM on purpose: tempo alone is not rhythm work,
      // and the starting pattern is the app's suggestion, not the user's.
      return librarySnapshotsEqual(rhythmSnapshot, {
        bpm: rhythmSnapshot.bpm,
        payload: INITIAL_RHYTHM_PAYLOAD,
      })
        ? 'clean'
        : 'unsaved-new';
    },
    [
      harmonyDirty,
      library.harmony.loadedId,
      library.rhythm.loadedId,
      rhythmDirty,
      rhythmSnapshot,
      sequence.length,
    ],
  );

  const [discardFlow, setDiscardFlow] = useState<DiscardFlow>(CLOSED_DISCARD_FLOW);

  /**
   * Runs `action`, or asks first when the side would lose work that is not in
   * the library. Every whole-payload replacement goes through here so the
   * protection cannot be forgotten by one call site (§01.9): loading another
   * resource, clearing, and applying a capture.
   *
   * `subject` names the operation as the subject of a sentence — "Loading “X”",
   * "Clearing the sequence" — so the warning says what is about to happen
   * rather than asking an abstract question.
   */
  const guardDiscard = useCallback(
    (type: LibraryResourceType, subject: string, action: () => void): void => {
      const risk = riskFor(type);
      if (risk === 'clean') {
        action();
        return;
      }
      const loadedId = type === 'harmony' ? library.harmony.loadedId : library.rhythm.loadedId;
      const loaded = library.records.find((record) => record.id === loadedId) ?? null;
      setDiscardFlow({
        open: true,
        pending: {
          message:
            risk === 'dirty' && loaded !== null
              ? `“${loaded.name}” has changes you have not saved. ${subject} replaces them, and they cannot be recovered.`
              : `The ${type} in the editor has never been saved. ${subject} replaces it, and it cannot be recovered.`,
          run: action,
          title: risk === 'dirty' ? 'Discard unsaved changes?' : 'Discard unsaved content?',
        },
      });
    },
    [library.harmony.loadedId, library.records, library.rhythm.loadedId, riskFor],
  );

  const handleDiscardConfirm = useCallback((): void => {
    const pending = discardFlow.pending;
    setDiscardFlow((flow) => ({ ...flow, open: false }));
    pending?.run();
  }, [discardFlow.pending]);

  /** CANCEL changes nothing: not the editor, not the library, not playback. */
  const handleDiscardCancel = useCallback((): void => {
    setDiscardFlow((flow) => ({ ...flow, open: false }));
  }, []);

  const handleTransportToggle = (): void => {
    if (playingRef.current || transport === 'loading') {
      stopPlayback();
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      return;
    }
    const snapshot = currentSnapshot();
    if (!hasPlayableAudio(snapshot)) {
      stopStrudel();
      playingRef.current = false;
      setAudioError('NO SOUNDS AVAILABLE · ADD NOTES OR ACTIVE RHYTHM');
      setTransport('idle');
      // Opened even though nothing sounds: muting both channels is one way to
      // get here, and the toggles that undo it live inside this tray.
      setChannelTrayOpen(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setChannelTrayOpen(true);
    void applyPlayback(snapshot);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handleChordSelect = (face: FiniteTonnetzFace): void => {
    const entry = createHarmonySequenceEntry(face);
    const nextSequence =
      sequence.length >= MAX_SEQUENCE_LENGTH ? [...sequence.slice(1), entry] : [...sequence, entry];
    setSelected(face);
    setSequence(nextSequence);
    void Haptics.selectionAsync();
    if (editorIsSounding() && harmonyIncluded) {
      void applyPlayback(currentSnapshot({ sequence: nextSequence }));
    }
  };

  const handleRemoveChord = (index: number): void => {
    const nextSequence = sequence.filter((_, currentIndex) => currentIndex !== index);
    setSequence(nextSequence);
    setSelected(nextSequence.at(-1)?.face ?? null);
    if (editorIsSounding() && harmonyIncluded) {
      void applyPlayback(currentSnapshot({ sequence: nextSequence }));
    }
  };

  const handleChordDurationChange = (index: number, duration: HarmonyDuration): void => {
    const nextSequence = sequence.map((entry, currentIndex) =>
      currentIndex === index ? { ...entry, duration } : entry,
    );
    setSequence(nextSequence);
    if (editorIsSounding() && harmonyIncluded) {
      void applyPlayback(currentSnapshot({ sequence: nextSequence }));
    }
  };

  const handleChordMuteToggle = (index: number): void => {
    const nextSequence = sequence.map((entry, currentIndex) =>
      currentIndex === index ? { ...entry, muted: !entry.muted } : entry,
    );
    setSequence(nextSequence);
    if (editorIsSounding() && harmonyIncluded) {
      void applyPlayback(currentSnapshot({ sequence: nextSequence }));
    }
  };

  const clearSequence = (): void => {
    setSequence([]);
    setSelected(null);
    if (editorIsSounding() && harmonyIncluded) {
      void applyPlayback(currentSnapshot({ sequence: [] }));
    }
  };

  const handleClearSequence = (): void => {
    guardDiscard('harmony', 'Clearing the sequence', clearSequence);
  };

  const handleToggleStep = (layerIndex: number, stepIndex: number): void => {
    const nextLayers = rhythmLayers.map((layer, currentLayerIndex) => {
      if (currentLayerIndex !== layerIndex) return layer;
      const steps = [...layer.steps];
      steps[stepIndex] = steps[stepIndex] === 1 ? 0 : 1;
      return { ...layer, steps };
    });

    setRhythmLayers(nextLayers);
    void Haptics.selectionAsync();
    if (editorIsSounding() && rhythmIncluded) {
      void applyPlayback(currentSnapshot({ layers: nextLayers }));
    }
  };

  const handleChannelToggle = (channel: InstrumentView): void => {
    if (channel === 'harmony') {
      const next = !harmonyIncluded;
      setHarmonyIncluded(next);
      if (editorIsSounding()) {
        void applyPlayback(currentSnapshot({ harmonyIncluded: next }));
      }
    } else {
      const next = !rhythmIncluded;
      setRhythmIncluded(next);
      if (editorIsSounding()) {
        void applyPlayback(currentSnapshot({ rhythmIncluded: next }));
      }
    }
    void Haptics.selectionAsync();
  };

  const handleViewChange = useCallback((nextView: InstrumentView): void => {
    if (viewRef.current === nextView) return;
    viewRef.current = nextView;
    setView(nextView);
    setScaleDialogOpen(false);
    setRhythmSoundDialogOpen(false);
    setHarmonyCaptureDialogOpen(false);
    setRhythmCaptureDialogOpen(false);
    void Haptics.selectionAsync();
  }, []);

  /**
   * Replaces one side with a saved resource. Replaces — never appends: the
   * sequence and the layers are rebuilt from the payload alone, so a load can
   * neither concatenate onto what is there nor inherit a sound from it.
   *
   * Playback stops before the state changes, because the engine is driven from
   * a pattern built out of that state and would otherwise keep sounding the
   * previous resource for the rest of its cycle. The saved BPM is restored
   * unconditionally: BPM is part of the resource, and this phase has no "apply
   * tempo" choice (§01.9, inventory §16).
   */
  const loadRecord = useCallback(
    (record: LibraryRecord): void => {
      const payload = record.payload;
      if ('entries' in payload) {
        const nextSequence = sequenceFromPayload(payload);
        if (nextSequence === null) {
          setLibraryNotice({
            type: record.type,
            message: `“${record.name}” contains a chord this build cannot show. Nothing was loaded.`,
          });
          return;
        }
        // Scale identity is stored, not a carousel id (ADR 0036 §2), so it is
        // resolved here. Every mode has an option; only a root this build has
        // no option for can fail to match exactly, and that is said out loud
        // rather than restored as a different key in silence.
        const exact = SCALE_OPTIONS.find(
          (option) => option.rootPc === payload.rootPc && option.mode === payload.mode,
        );
        const fallback = SCALE_OPTIONS.find((option) => option.mode === payload.mode);
        const scale = exact ?? fallback;
        stopPlayback();
        setBpm(record.bpm);
        setSequence(nextSequence);
        setSelected(nextSequence.at(-1)?.face ?? null);
        if (scale !== undefined) setSelectedScale(scale);
        library.markLoaded(record);
        setLibraryNotice({
          type: 'harmony',
          message:
            exact === undefined && scale !== undefined
              ? `Loaded “${record.name}”. Its key is not available in this build, so the mode was restored at ${scale.title}.`
              : `Loaded “${record.name}”.`,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }

      const nextLayers = layersFromPayload(payload);
      stopPlayback();
      setBpm(record.bpm);
      setRhythmLayers(nextLayers);
      library.markLoaded(record);
      setLibraryNotice({ type: 'rhythm', message: `Loaded “${record.name}”.` });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    [library, stopPlayback],
  );

  const handleLibraryLoad = useCallback(
    (record: LibraryRecord): void => {
      setLibraryNotice(null);
      guardDiscard(record.type, `Loading “${record.name}”`, () => loadRecord(record));
    },
    [guardDiscard, loadRecord],
  );

  /**
   * Hears a saved resource without loading it (§10). The snapshot is built from
   * the record alone — its own side, its own BPM — so nothing of the editor is
   * mixed in and nothing of the editor is changed: not the harmony, the rhythm,
   * the scale, the loaded ids, the baselines or the dirty state. It goes
   * through `applyPlayback`, so it takes the same `playbackRequest` token as
   * every other playback and cannot be overtaken by a Stop or a second row.
   *
   * The channel toggles are deliberately ignored. They are the editor's mix; a
   * row that refused to sound because HARMONY is switched off in the tray would
   * be answering a question the user did not ask of it.
   */
  const handleLibraryQuickPlay = useCallback(
    (record: LibraryRecord): void => {
      setLibraryNotice(null);
      const sounding = audioSourceRef.current;
      // The same row again stops it (§10). Without this the only way to silence
      // a row is the global transport, which is across the screen.
      if (sounding?.kind === 'record' && sounding.id === record.id) {
        stopPlayback();
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
        return;
      }

      const payload = record.payload;
      const source: AudioSource = { kind: 'record', id: record.id, name: record.name };
      let snapshot: PlaybackSnapshot;
      if ('entries' in payload) {
        const sequenceToPlay = sequenceFromPayload(payload);
        if (sequenceToPlay === null) {
          setLibraryNotice({
            type: record.type,
            message: `“${record.name}” contains a chord this build cannot play. Nothing was played.`,
          });
          return;
        }
        snapshot = {
          bpm: record.bpm,
          harmonyIncluded: true,
          layers: [],
          rhythmIncluded: false,
          sequence: sequenceToPlay,
          source,
        };
      } else {
        snapshot = {
          bpm: record.bpm,
          harmonyIncluded: false,
          layers: layersFromPayload(payload),
          rhythmIncluded: true,
          sequence: [],
          source,
        };
      }

      // A resource can be saved with nothing that would sound — every chord
      // muted, every step off. Said out loud, because the alternative is a row
      // that looks like it is playing silence.
      if (!hasPlayableAudio(snapshot)) {
        setLibraryNotice({
          type: record.type,
          message: `“${record.name}” has nothing that would sound, so nothing was played.`,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }

      // Closed on purpose: H/R are the editor's mix and a quick-played record
      // ignores them (§10), so showing them beside a sounding row would offer a
      // control that does nothing to what is playing.
      setChannelTrayOpen(false);
      void applyPlayback(snapshot);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    [applyPlayback, stopPlayback],
  );

  const handleLibraryMetadata = useCallback((record: LibraryRecord): void => {
    setLibraryNotice(null);
    setMetadataFlow({
      draft: null,
      error: null,
      intent: 'edit-metadata',
      loss: null,
      record,
      side: record.type,
      stage: 'form',
    });
  }, []);

  const handleMetadataClose = useCallback((): void => {
    setMetadataFlow((flow) => ({ ...flow, stage: 'closed' }));
  }, []);

  /** CONTINUE never writes: it only asks (§7.1 step 5). */
  const handleMetadataContinue = useCallback((draft: LibraryMetadataDraft): void => {
    setMetadataFlow((flow) => ({ ...flow, draft, stage: 'confirm' }));
  }, []);

  const handleMetadataDeleteRequest = useCallback((): void => {
    setMetadataFlow((flow) => ({ ...flow, stage: 'delete' }));
  }, []);

  /** Cancelling a dialog returns to the form, not out of it. */
  const handleMetadataBackToForm = useCallback((): void => {
    setMetadataFlow((flow) => ({ ...flow, stage: 'form' }));
  }, []);

  /**
   * A failure is dismissed back to whatever the user was doing, with the form
   * and the editor exactly as they were. Nothing was written, so there is
   * nothing to reconcile — only a decision to retry or abandon (§7.2, V-10).
   */
  const handleMetadataErrorDismiss = useCallback((): void => {
    setMetadataFlow((flow) => ({ ...flow, error: null, stage: returnStageFor(flow.intent) }));
  }, []);

  /**
   * The musical identity of a side in the shape the library stores. Built at
   * the moment of writing rather than when the flow opened: what is saved is
   * what is in the editor, and the two can differ by a whole form's worth of
   * typing time.
   */
  const buildSaveInput = useCallback(
    (type: LibraryResourceType, metadata: LibrarySaveMetadata): LibrarySaveInput =>
      type === 'harmony'
        ? { ...metadata, type: 'harmony', snapshot: harmonySnapshot }
        : { ...metadata, type: 'rhythm', snapshot: rhythmSnapshot },
    [harmonySnapshot, rhythmSnapshot],
  );

  /**
   * Payload validation accepts an empty harmony, so nothing downstream would
   * stop a silent record from being stored. A row that plays nothing is not a
   * resource, so the refusal belongs here, before the flow even opens.
   */
  const saveRefusal = useCallback(
    (type: LibraryResourceType): string | null => {
      if (type === 'harmony' && sequence.length === 0) {
        return 'Add at least one chord before saving this harmony.';
      }
      if (type === 'rhythm' && rhythmLayers.every((layer) => layer.steps.every((step) => !step))) {
        return 'Turn on at least one step before saving this rhythm.';
      }
      return null;
    },
    [rhythmLayers, sequence.length],
  );

  /**
   * Every write goes through here so that the three rules the phase is strict
   * about hold in one place: only a confirmed write reports success, a failure
   * changes nothing but the message on screen, and a write that would destroy
   * entries the library could not read stops to ask first (ADR 0037).
   *
   * The `would-discard` refusal is handled here rather than at each call site
   * precisely because it applies to all four of them — saving, overwriting,
   * renaming and deleting all rewrite the whole document.
   */
  const runLibraryWrite = useCallback(
    async (
      side: LibraryResourceType,
      operation: () => Promise<LibraryWriteOutcome>,
      success: string,
    ): Promise<void> => {
      if (writeInFlight.current) return;
      writeInFlight.current = true;
      try {
        const result = await operation();
        if (!result.ok && result.reason === 'would-discard') {
          // Not an error: nothing failed and nothing was written. The user is
          // being asked a question no earlier step could have asked, because
          // only the store knows what the stored document still holds.
          refusedWrite.current = { operation, side, success };
          setMetadataFlow((flow) => ({
            ...flow,
            loss: result.discarded ?? 0,
            stage: 'discard-loss',
          }));
          return;
        }
        if (!result.ok) {
          setMetadataFlow((flow) => ({ ...flow, error: result.message, stage: 'error' }));
          return;
        }
        setLibraryNotice({ type: side, message: success });
        // The record and draft stay put: the sheet animates out over ~190 ms
        // and would lose its title on the first frame of the exit without them.
        setMetadataFlow((flow) => ({ ...flow, stage: 'closed' }));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } finally {
        writeInFlight.current = false;
      }
    },
    [],
  );

  /**
   * The question has been read and answered. Consent is recorded on the store
   * rather than passed into the retry: the store is what refused, and one
   * confirmation covers this document only — a fresh read revokes it.
   */
  const handleUnreadableLossConfirm = useCallback((): void => {
    const pending = refusedWrite.current;
    refusedWrite.current = null;
    // Closed before the retry rather than after it: the write is now going to
    // happen, and leaving the question on screen while it runs would ask it
    // twice. A failure from the retry raises the error stage on its own.
    setMetadataFlow((flow) => ({ ...flow, stage: 'closed' }));
    if (pending === null) return;
    library.acknowledgeUnreadableLoss();
    void runLibraryWrite(pending.side, pending.operation, pending.success);
  }, [library, runLibraryWrite]);

  /**
   * Cancelled: nothing was written, nothing was consented to, and the next save
   * asks the same question again. Returns to the form the user filled in, for
   * the same reason a failure does (§7.2) — they have lost nothing, including
   * their typing.
   */
  const handleUnreadableLossCancel = useCallback((): void => {
    refusedWrite.current = null;
    setMetadataFlow((flow) => ({ ...flow, stage: returnStageFor(flow.intent) }));
  }, []);

  const handleSavePress = useCallback(
    (type: LibraryResourceType): void => {
      const refusal = saveRefusal(type);
      if (refusal !== null) {
        setLibraryNotice({ type, message: refusal });
        return;
      }
      setLibraryNotice(null);
      const loadedId = type === 'harmony' ? library.harmony.loadedId : library.rhythm.loadedId;
      const loaded =
        loadedId === null ? null : (library.records.find((item) => item.id === loadedId) ?? null);
      if (loaded === null) {
        setMetadataFlow({
          draft: null,
          error: null,
          intent: 'new',
          loss: null,
          record: null,
          side: type,
          stage: 'form',
        });
        return;
      }
      // Already saved: replacing or branching is decided first, so the form is
      // only asked for by the branch that actually needs one (§7.1).
      setMetadataFlow({
        draft: null,
        error: null,
        intent: 'overwrite',
        loss: null,
        record: loaded,
        side: type,
        stage: 'choose',
      });
    },
    [library.harmony.loadedId, library.records, library.rhythm.loadedId, saveRefusal],
  );

  /** Overwrite is confirmed by this dialog itself: no second question (§7.1). */
  const handleOverwriteConfirm = useCallback((): void => {
    const record = metadataFlow.record;
    if (record === null) return;
    void runLibraryWrite(
      record.type,
      () =>
        library.overwrite(
          record.id,
          buildSaveInput(record.type, { name: record.name, category: record.category }),
        ),
      `Replaced “${record.name}” with what is in the editor.`,
    );
  }, [buildSaveInput, library, metadataFlow.record, runLibraryWrite]);

  const saveUnavailable = useMemo(() => saveUnavailability(library.status), [library.status]);

  const handleSaveAsNew = useCallback((): void => {
    setMetadataFlow((flow) => ({ ...flow, draft: null, intent: 'save-as-new', stage: 'form' }));
  }, []);

  const handleMetadataConfirm = useCallback((): void => {
    const draft = metadataFlow.draft;
    if (draft === null) return;
    const metadata: LibrarySaveMetadata = { name: draft.name.trim(), category: draft.category };
    if (metadataFlow.intent === 'edit-metadata') {
      const record = metadataFlow.record;
      if (record === null) return;
      // Metadata only: the payload, the BPM and createdAt are not part of this
      // write, so an edit can never quietly rewrite the music (§7.3).
      void runLibraryWrite(
        record.type,
        () => library.updateMetadata(record.id, metadata),
        `Updated the details for “${metadata.name}”.`,
      );
      return;
    }
    const side = metadataFlow.side;
    void runLibraryWrite(
      side,
      () => library.saveNew(buildSaveInput(side, metadata)),
      `Saved “${metadata.name}” to your library.`,
    );
  }, [
    buildSaveInput,
    library,
    metadataFlow.draft,
    metadataFlow.intent,
    metadataFlow.record,
    metadataFlow.side,
    runLibraryWrite,
  ]);

  const handleDeleteConfirm = useCallback((): void => {
    const record = metadataFlow.record;
    if (record === null) return;
    const loadedId =
      record.type === 'harmony' ? library.harmony.loadedId : library.rhythm.loadedId;
    const wasLoaded = loadedId === record.id;
    void runLibraryWrite(
      record.type,
      () => library.remove(record.id),
      wasLoaded
        ? `Deleted “${record.name}”. Its music is still open in the editor as unsaved content.`
        : `Deleted “${record.name}”.`,
    );
  }, [library, metadataFlow.record, runLibraryWrite]);

  // The sheet stays mounted under its own dialogs — a confirmation, a delete
  // question and a failure are all steps inside editing, and the form has to be
  // still there when one of them is cancelled. An overwrite failure is the
  // exception: that decision was made in a dialog with no form behind it.
  const metadataSheetVisible =
    metadataFlow.stage === 'form' ||
    metadataFlow.stage === 'confirm' ||
    metadataFlow.stage === 'delete' ||
    ((metadataFlow.stage === 'error' || metadataFlow.stage === 'discard-loss') &&
      returnStageFor(metadataFlow.intent) === 'form');
  const metadataTitle =
    metadataIntent === 'edit-metadata'
      ? `Edit ${metadataFlow.side}`
      : metadataIntent === 'save-as-new'
        ? `Save ${metadataFlow.side} as new`
        : `Save ${metadataFlow.side}`;
  const metadataDraftName = metadataFlow.draft === null ? '' : metadataFlow.draft.name.trim();
  const metadataDraftCategory =
    metadataFlow.draft === null ? '' : metadataFlow.draft.category.name;
  const confirmLabel = metadataIntent === 'edit-metadata' ? 'SAVE DETAILS' : 'SAVE';
  const confirmTitle =
    metadataIntent === 'edit-metadata' ? 'Save these details?' : 'Save to your library?';
  const confirmMessage =
    metadataFlow.draft === null
      ? ''
      : metadataIntent === 'edit-metadata'
        ? `“${metadataDraftName}” will be filed under ${metadataDraftCategory}. The music itself is not changed.`
        : metadataIntent === 'save-as-new' && metadataRecord !== null
          ? `“${metadataDraftName}” will be saved under ${metadataDraftCategory} as a new resource. “${metadataRecord.name}” is left exactly as it is.`
          : `“${metadataDraftName}” will be saved under ${metadataDraftCategory}, with the ${metadataFlow.side} that is in the editor now.`;

  const handleScaleSelect = useCallback((option: ScaleCarouselOption): void => {
    setSelectedScale((current) => {
      if (current.id === option.id) return current;
      void Haptics.selectionAsync();
      return option;
    });
  }, []);

  const handleRhythmSoundSelect = (layerId: string, soundId: RhythmSoundId): void => {
    const nextLayers = rhythmLayers.map((layer) => {
      if (layer.id !== layerId || layer.soundId === soundId) return layer;
      return { ...layer, soundId };
    });
    if (nextLayers.every((layer, index) => layer === rhythmLayers[index])) return;
    setRhythmLayers(nextLayers);
    void Haptics.selectionAsync();
    if (editorIsSounding() && rhythmIncluded) {
      void applyPlayback(currentSnapshot({ layers: nextLayers }));
    }
  };

  const handleRhythmSoundAudition = (layerId: string, soundId: RhythmSoundId): void => {
    const layer = rhythmLayers.find((candidate) => candidate.id === layerId);
    if (!layer) return;
    void previewRhythmSound(soundId, layer.role);
  };

  const capturedLayers = useCallback(
    (analysis: RhythmCaptureAnalysis): readonly AppRhythmLayer[] =>
      rhythmLayers.map((layer) => ({
        ...layer,
        steps: analysis.appliedPattern[layer.role],
      })),
    [rhythmLayers],
  );

  const handleRhythmCapturePreview = useCallback(
    (analysis: RhythmCaptureAnalysis): void => {
      const layers = capturedLayers(analysis);
      const code = buildPlayablePattern({
        rhythmLayers: layers.map((layer) => ({
          steps: layer.steps,
          soundId: layer.soundId,
          role: layer.role,
          audioOrbit: layer.audioOrbit,
        })),
      });
      void playStrudel(code, Math.round(analysis.bpm));
    },
    [capturedLayers],
  );

  const handleRhythmCapturePreviewStop = useCallback((): void => {
    stopStrudel();
    playingRef.current = false;
    setTransport('idle');
    // Same rule as everywhere else: a PLAY chip never has an open tray beside it.
    setChannelTrayOpen(false);
  }, []);

  const handleRhythmCapturePreviewPause = useCallback((): void => {
    pauseStrudel();
    playingRef.current = false;
    setTransport('idle');
    setChannelTrayOpen(false);
  }, []);

  const handleRhythmCaptureApply = useCallback(
    (analysis: RhythmCaptureAnalysis, applyTempo: boolean): void => {
      const nextLayers = capturedLayers(analysis);
      // A capture substitutes the whole payload, so it is protected exactly
      // like a load is (§01.9). The dialog has already closed itself by now:
      // the question is asked over the editor, where the loss would happen.
      guardDiscard('rhythm', 'Applying the captured rhythm', () => {
        setRhythmLayers(nextLayers);
        if (applyTempo) setBpm(Math.round(analysis.bpm));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      });
    },
    [capturedLayers, guardDiscard],
  );

  const handleHarmonyCapturePreview = useCallback((analysis: HarmonyCaptureAnalysis): void => {
    const code = buildPlayablePattern({
      chords: analysis.entries.map((entry) => ({
        duration: entry.duration,
        muted: false,
        rootPc: entry.face.rootPc,
        quality: entry.face.quality,
      })),
    });
    void playStrudel(code, Math.round(analysis.bpm));
  }, []);

  const handleHarmonyCapturePreviewStop = useCallback((): void => {
    stopStrudel();
    playingRef.current = false;
    setTransport('idle');
    setChannelTrayOpen(false);
  }, []);

  const handleHarmonyCapturePreviewPause = useCallback((): void => {
    pauseStrudel();
    playingRef.current = false;
    setTransport('idle');
    setChannelTrayOpen(false);
  }, []);

  const handleHarmonyCaptureApply = useCallback(
    (analysis: HarmonyCaptureAnalysis, applyTempo: boolean): void => {
      const nextSequence = analysis.entries.map((entry) => ({
        duration: entry.duration,
        face: entry.face,
        muted: false,
      }));
      guardDiscard('harmony', 'Applying the captured harmony', () => {
        setSequence(nextSequence);
        setSelected(nextSequence.at(-1)?.face ?? null);
        if (applyTempo) setBpm(Math.round(analysis.bpm));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      });
    },
    [guardDiscard],
  );

  const selectedLabel = selected ? chordLabel(selected) : 'Build a sequence';
  const rhythmLabel = rhythmLayers
    .map((layer) => `E(${layer.steps.filter(Boolean).length},${layer.steps.length})`)
    .join(' · ');
  const rhythmSoundSummary = rhythmLayers
    .map((layer) => `${layer.label} ${getRhythmSoundOption(layer.soundId).title}`)
    .join(', ');
  const masterActive = transport === 'loading' || transport === 'playing';
  const soundingHarmony = harmonyIncluded && sequence.some((entry) => !entry.muted);
  const soundingRhythm = rhythmIncluded && rhythmLayers.some((layer) => layer.steps.some(Boolean));
  const playableAudio = soundingHarmony || soundingRhythm;
  // A row sounding from the library is named in the transport, not described as
  // the editor's content, which is not what anyone is hearing (§10).
  const quickPlaying = audioSource?.kind === 'record' ? audioSource : null;
  const quickPlayingId = quickPlaying !== null && masterActive ? quickPlaying.id : null;
  // §11: the single row allowed to scroll its name. Resolved here rather than
  // per section so that "exactly one" is a property of the value, not of two
  // sections happening to agree.
  const activeRowId = resolveActiveRowId({
    harmonyLoadedId: library.harmony.loadedId,
    playingId: quickPlayingId,
    rhythmLoadedId: library.rhythm.loadedId,
    visibleSide: view,
  });
  const transportLabel =
    transport === 'loading'
      ? 'STARTING AUDIO…'
      : transport === 'error'
        ? `AUDIO ERROR · ${audioError ?? 'TRY AGAIN'}`
        : transport === 'playing' && quickPlaying !== null
          ? `LIBRARY · “${quickPlaying.name}” PLAYING · EDITOR UNCHANGED`
          : transport === 'playing'
          ? `${soundingHarmony ? 'HARMONY' : ''}${soundingHarmony && soundingRhythm ? ' + ' : ''}${soundingRhythm ? 'RHYTHM' : ''} PLAYING`
          : !playableAudio
            ? 'NO SOUNDS AVAILABLE · ADD NOTES OR ACTIVE RHYTHM'
            : sequence.length === 0
              ? 'RHYTHM READY'
              : `READY · ${sequence.length} CHORD${sequence.length === 1 ? '' : 'S'}`;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'right', 'bottom', 'left']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>ORBIFOLD / PLAY</Text>
          <Text style={styles.title}>
            {view === 'harmony' ? 'Harmonic object' : 'Rhythm orbits'}
          </Text>
          {view === 'harmony' ? (
            <SwipeHintText onPress={() => handleViewChange('rhythm')} />
          ) : (
            <View style={styles.headerHintSpacer} />
          )}
        </View>
        <React.Suspense fallback={<View style={styles.switchFallback} />}>
          <SkiaReady>
            <GooeyViewSwitch
              onToggle={(rhythmActive) => handleViewChange(rhythmActive ? 'rhythm' : 'harmony')}
              rhythmActive={view === 'rhythm'}
            />
          </SkiaReady>
        </React.Suspense>
      </View>

      <View style={styles.transportLine}>
        <Pressable
          accessibilityLabel={
            view === 'harmony'
              ? `Open musical scale menu. Current scale: ${selectedScale.title}`
              : `Open rhythm sound menu. ${rhythmSoundSummary}`
          }
          accessibilityRole="button"
          accessibilityState={{
            expanded: view === 'harmony' ? scaleDialogOpen : rhythmSoundDialogOpen,
          }}
          onPress={() => {
            if (view === 'harmony') {
              setScaleDialogOpen((current) => !current);
            } else {
              setRhythmSoundDialogOpen((current) => !current);
            }
            void Haptics.selectionAsync();
          }}
          style={styles.contextMenuTarget}
        >
          <View
            style={[
              styles.contextMenuButton,
              (scaleDialogOpen || rhythmSoundDialogOpen) && styles.contextMenuButtonActive,
            ]}
          >
            {view === 'harmony' ? (
              <View style={styles.scaleMenuIcon}>
                <View style={styles.scaleMenuLine}>
                  <View style={[styles.scaleMenuNote, styles.scaleMenuNoteLeft]} />
                </View>
                <View style={styles.scaleMenuLine}>
                  <View style={[styles.scaleMenuNote, styles.scaleMenuNoteRight]} />
                </View>
                <View style={styles.scaleMenuLine}>
                  <View style={[styles.scaleMenuNote, styles.scaleMenuNoteCenter]} />
                </View>
              </View>
            ) : (
              <View style={styles.orbitMenuIconOuter}>
                <View style={styles.orbitMenuIconMiddle}>
                  <View style={styles.orbitMenuIconInner} />
                </View>
              </View>
            )}
          </View>
        </Pressable>
        {view === 'harmony' ? (
          <Pressable
            accessibilityLabel="Capture a harmony with the microphone"
            accessibilityRole="button"
            accessibilityState={{ expanded: harmonyCaptureDialogOpen }}
            onPress={() => {
              stopPlayback();
              setScaleDialogOpen(false);
              setHarmonyCaptureDialogOpen(true);
              void Haptics.selectionAsync();
            }}
            style={styles.contextMenuTarget}
          >
            <View
              style={[
                styles.contextMenuButton,
                harmonyCaptureDialogOpen && styles.contextMenuButtonActive,
              ]}
            >
              <View style={styles.micIcon}>
                <View style={styles.micCapsule} />
                <View style={styles.micStem} />
              </View>
            </View>
          </Pressable>
        ) : (
          <Pressable
            accessibilityLabel="Capture a rhythm with the microphone"
            accessibilityRole="button"
            accessibilityState={{ expanded: rhythmCaptureDialogOpen }}
            onPress={() => {
              stopPlayback();
              setRhythmSoundDialogOpen(false);
              setRhythmCaptureDialogOpen(true);
              void Haptics.selectionAsync();
            }}
            style={styles.contextMenuTarget}
          >
            <View
              style={[
                styles.contextMenuButton,
                rhythmCaptureDialogOpen && styles.contextMenuButtonActive,
              ]}
            >
              <View style={styles.micIcon}>
                <View style={styles.micCapsule} />
                <View style={styles.micStem} />
              </View>
            </View>
          </Pressable>
        )}
        <View style={styles.transportStatus}>
          <View
            style={[
              styles.transportDot,
              transport === 'playing' && styles.transportDotPlaying,
              transport === 'error' && styles.transportDotError,
            ]}
          />
          <Text style={styles.transportText}>{transportLabel}</Text>
        </View>
      </View>

      <View style={styles.carouselArea}>
        <React.Suspense fallback={<MorphLoader />}>
          <SkiaReady>
            <ParallaxCarousel
              itemWidth={screenWidth}
              onIndexChange={(index) => handleViewChange(index === 0 ? 'harmony' : 'rhythm')}
              pages={[
                {
                  id: 'harmony',
                  content: (
                    <ParallaxHeaderScroll
                      header={
                        <View style={styles.instrumentPage}>
                          <View
                            style={[
                              styles.stage,
                              styles.harmonyStage,
                              { height: harmonyStageHeight },
                            ]}
                          >
                            <View
                              accessibilityElementsHidden={scaleDialogOpen}
                              aria-hidden={scaleDialogOpen}
                              importantForAccessibility={
                                scaleDialogOpen ? 'no-hide-descendants' : 'auto'
                              }
                              style={styles.hexagonArea}
                            >
                              <TonnetzArtifact
                                selectedId={selected?.id ?? null}
                                scaleMode={selectedScale.mode}
                                scaleRootPc={selectedScale.rootPc}
                                onSelect={handleChordSelect}
                              />
                            </View>
                            <ScaleDialog
                              onClose={() => setScaleDialogOpen(false)}
                              onSelect={handleScaleSelect}
                              options={SCALE_OPTIONS}
                              selectedId={selectedScale.id}
                              visible={scaleDialogOpen}
                            />
                          </View>
                          <View onLayout={measureHarmonyBands}>
                            <View style={styles.readout}>
                              <Text style={styles.readoutValue}>{selectedLabel}</Text>
                              <Text style={styles.readoutHint}>
                                TAP TRIANGLES · BUILD YOUR SEQUENCE
                              </Text>
                            </View>
                            <ViewModeIndicator active="harmony" />
                            <SkiaReady>
                              <HarmonySequence
                                getCycle={getStrudelCycle}
                                isPlaying={transport === 'playing' && harmonyIncluded}
                                labelFor={chordLabel}
                                onClear={handleClearSequence}
                                onDurationChange={handleChordDurationChange}
                                onMuteToggle={handleChordMuteToggle}
                                onRemove={handleRemoveChord}
                                scaleMode={selectedScale.mode}
                                scaleRootPc={selectedScale.rootPc}
                                sequence={sequence}
                              />
                            </SkiaReady>
                          </View>
                        </View>
                      }
                      headerHeight={harmonyStageHeight + harmonyBandsHeight}
                      overlay={
                        <LibraryBar
                          count={library.status === 'ready' ? harmonyCount : null}
                          label="SAVED HARMONIES"
                          loaded={loadedHarmony}
                        />
                      }
                    >
                      <View style={styles.librarySurface}>
                        {libraryNotice?.type === 'harmony' ? (
                          <Text style={styles.libraryNotice}>{libraryNotice.message}</Text>
                        ) : null}
                        <LibrarySection
                          activeId={activeRowId}
                          failure={library.failure}
                          loadedDirty={harmonyDirty}
                          loadedId={library.harmony.loadedId}
                          onLoad={handleLibraryLoad}
                          onOpenMetadata={handleLibraryMetadata}
                          onQuickPlay={handleLibraryQuickPlay}
                          playingId={quickPlayingId}
                          records={library.records}
                          skipped={library.skipped}
                          status={library.status}
                          type="harmony"
                        />
                      </View>
                    </ParallaxHeaderScroll>
                  ),
                },
                {
                  id: 'rhythm',
                  content: (
                    <ParallaxHeaderScroll
                      header={
                        <View style={styles.instrumentPage}>
                          <View
                            style={[
                              styles.stage,
                              styles.rhythmStage,
                              { height: rhythmStageHeight },
                            ]}
                          >
                            <View
                              accessibilityElementsHidden={rhythmSoundDialogOpen}
                              aria-hidden={rhythmSoundDialogOpen}
                              importantForAccessibility={
                                rhythmSoundDialogOpen ? 'no-hide-descendants' : 'auto'
                              }
                              style={styles.orbitArea}
                            >
                              <RhythmOrbits
                                getPhase={getStrudelPhase}
                                isPlaying={transport === 'playing' && rhythmIncluded}
                                layers={rhythmLayers}
                                onToggleStep={handleToggleStep}
                              />
                            </View>
                            <RhythmSoundDialog
                              layers={rhythmLayers}
                              onAuditionSound={handleRhythmSoundAudition}
                              onClose={() => setRhythmSoundDialogOpen(false)}
                              onSelectSound={handleRhythmSoundSelect}
                              visible={rhythmSoundDialogOpen}
                            />
                          </View>
                          <View onLayout={measureRhythmBands}>
                            <View style={styles.readout}>
                              <Text style={styles.readoutValue}>{rhythmLabel}</Text>
                              <Text style={styles.readoutHint}>
                                ← SWIPE FOR HARMONY · {bpm} BPM · TOUCH THE ORBITS
                              </Text>
                            </View>
                            <ViewModeIndicator active="rhythm" />
                          </View>
                        </View>
                      }
                      headerHeight={rhythmStageHeight + rhythmBandsHeight}
                      overlay={
                        <LibraryBar
                          count={library.status === 'ready' ? rhythmCount : null}
                          label="SAVED RHYTHMS"
                          loaded={loadedRhythm}
                        />
                      }
                    >
                      <View style={styles.librarySurface}>
                        {libraryNotice?.type === 'rhythm' ? (
                          <Text style={styles.libraryNotice}>{libraryNotice.message}</Text>
                        ) : null}
                        <LibrarySection
                          activeId={activeRowId}
                          failure={library.failure}
                          loadedDirty={rhythmDirty}
                          loadedId={library.rhythm.loadedId}
                          onLoad={handleLibraryLoad}
                          onOpenMetadata={handleLibraryMetadata}
                          onQuickPlay={handleLibraryQuickPlay}
                          playingId={quickPlayingId}
                          records={library.records}
                          skipped={library.skipped}
                          status={library.status}
                          type="rhythm"
                        />
                      </View>
                    </ParallaxHeaderScroll>
                  ),
                },
              ]}
              selectedIndex={view === 'harmony' ? 0 : 1}
            />
          </SkiaReady>
        </React.Suspense>
      </View>

      <View style={styles.controls}>
        <StackedChips open={channelTrayOpen}>
          <StackedChips.Trigger onPress={handleTransportToggle}>
            <View
              style={[
                styles.chip,
                masterActive ? styles.stopChip : styles.playChip,
                !masterActive && !playableAudio && styles.playChipUnavailable,
              ]}
            >
              <Text style={[styles.chipText, !masterActive && styles.playChipText]}>
                {masterActive ? '■  STOP' : '▶  PLAY'}
              </Text>
              <Text style={[styles.chipText, !masterActive && styles.playChipText]}>＋</Text>
            </View>
          </StackedChips.Trigger>
          <StackedChips.Content>
            <View style={styles.channelTray}>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleChannelToggle('harmony')}
                style={[styles.channelChip, harmonyIncluded && styles.harmonyChannelActive]}
              >
                <Text style={styles.channelText}>{harmonyIncluded ? 'HARMONY ✓' : 'HARMONY'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleChannelToggle('rhythm')}
                style={[styles.channelChip, rhythmIncluded && styles.rhythmChannelActive]}
              >
                <Text style={styles.channelText}>{rhythmIncluded ? 'RHYTHM ✓' : 'RHYTHM'}</Text>
              </Pressable>
            </View>
          </StackedChips.Content>
        </StackedChips>
        <View style={styles.saveCluster}>
          {(view === 'harmony' ? harmonyDirty : rhythmDirty) ? (
            <UnsavedIndicator type={view} />
          ) : null}
          <SaveControl onSave={handleSavePress} type={view} unavailable={saveUnavailable} />
        </View>
      </View>
      <RhythmCaptureDialog
        onApply={handleRhythmCaptureApply}
        onClose={() => setRhythmCaptureDialogOpen(false)}
        onPausePreview={handleRhythmCapturePreviewPause}
        onPreview={handleRhythmCapturePreview}
        onStopPreview={handleRhythmCapturePreviewStop}
        visible={rhythmCaptureDialogOpen}
      />
      <HarmonyCaptureDialog
        onApply={handleHarmonyCaptureApply}
        onClose={() => setHarmonyCaptureDialogOpen(false)}
        onPausePreview={handleHarmonyCapturePreviewPause}
        onPreview={handleHarmonyCapturePreview}
        onStopPreview={handleHarmonyCapturePreviewStop}
        visible={harmonyCaptureDialogOpen}
      />
      <LibraryMetadataSheet
        initial={metadataInitial}
        onClose={handleMetadataClose}
        onContinue={handleMetadataContinue}
        // Deleting is offered only where it belongs: while editing an existing
        // resource, not while naming one that does not exist yet.
        {...(metadataIntent === 'edit-metadata' && metadataRecord !== null
          ? { onRequestDelete: handleMetadataDeleteRequest }
          : {})}
        title={metadataTitle}
        topmost={metadataFlow.stage === 'form'}
        visible={metadataSheetVisible}
      />
      {/* Separate dialogs rather than one with switching content: a single
          instance would swap its question to the other one's mid fade-out. */}
      <LibraryConfirmDialog
        actions={[
          {
            id: 'overwrite',
            label: 'OVERWRITE',
            onPress: handleOverwriteConfirm,
            tone: 'primary',
          },
          {
            id: 'save-as-new',
            label: 'SAVE AS NEW',
            onPress: handleSaveAsNew,
            tone: 'default',
          },
          {
            id: 'cancel',
            label: 'CANCEL',
            onPress: handleMetadataClose,
            tone: 'default',
          },
        ]}
        message={
          metadataRecord === null
            ? ''
            : `“${metadataRecord.name}” is already in your library. Overwriting replaces its music with what is in the editor now; saving as new keeps both.`
        }
        onDismiss={handleMetadataClose}
        title="This one is already saved"
        visible={metadataFlow.stage === 'choose'}
      />
      <LibraryConfirmDialog
        actions={[
          {
            id: 'save',
            label: confirmLabel,
            onPress: handleMetadataConfirm,
            tone: 'primary',
          },
          {
            id: 'cancel',
            label: 'CANCEL',
            onPress: handleMetadataBackToForm,
            tone: 'default',
          },
        ]}
        message={confirmMessage}
        onDismiss={handleMetadataBackToForm}
        title={confirmTitle}
        visible={metadataFlow.stage === 'confirm'}
      />
      <LibraryConfirmDialog
        actions={[
          {
            id: 'delete',
            label: 'DELETE',
            onPress: handleDeleteConfirm,
            tone: 'destructive',
          },
          {
            id: 'cancel',
            label: 'CANCEL',
            onPress: handleMetadataBackToForm,
            tone: 'default',
          },
        ]}
        message={
          metadataRecord === null
            ? ''
            : `“${metadataRecord.name}” is removed from this device and cannot be recovered. Whatever is open in the editor stays where it is.`
        }
        onDismiss={handleMetadataBackToForm}
        title="Delete this resource?"
        visible={metadataFlow.stage === 'delete'}
      />
      {/* Not dismissible: a failure message that a stray tap on the backdrop
          could erase is a failure the user never has to have read (§7.2). */}
      <LibraryConfirmDialog
        actions={[{ id: 'back', label: 'BACK', onPress: handleMetadataErrorDismiss, tone: 'default' }]}
        dismissible={false}
        message={metadataFlow.error ?? ''}
        onDismiss={handleMetadataErrorDismiss}
        title="Nothing was changed"
        visible={metadataFlow.stage === 'error'}
      />
      {/* The moment of loss (ADR 0037). Not dismissible by a tap on the
          backdrop: this is the only time the user is told that entries the app
          could never show them are about to stop existing, and an accidental
          dismissal reads as "cancelled" while the count is still at stake. */}
      <LibraryConfirmDialog
        actions={[
          {
            id: 'remove',
            label: 'CONTINUE AND REMOVE',
            onPress: handleUnreadableLossConfirm,
            tone: 'destructive',
          },
          {
            id: 'cancel',
            label: 'CANCEL',
            onPress: handleUnreadableLossCancel,
            tone: 'default',
          },
        ]}
        dismissible={false}
        message={metadataFlow.loss === null ? '' : describeUnreadableLoss(metadataFlow.loss)}
        onDismiss={handleUnreadableLossCancel}
        title="Some saved items cannot be kept"
        visible={metadataFlow.stage === 'discard-loss'}
      />
      {/* The one question in front of every whole-payload replacement (§01.9).
          DISCARD AND CONTINUE is destructive because that is what it is: the
          work it replaces is not in the library and cannot be recovered. */}
      <LibraryConfirmDialog
        actions={[
          {
            id: 'discard',
            label: 'DISCARD AND CONTINUE',
            onPress: handleDiscardConfirm,
            tone: 'destructive',
          },
          {
            id: 'cancel',
            label: 'CANCEL',
            onPress: handleDiscardCancel,
            tone: 'default',
          },
        ]}
        message={discardFlow.pending?.message ?? ''}
        onDismiss={handleDiscardCancel}
        title={discardFlow.pending?.title ?? ''}
        visible={discardFlow.open}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%', backgroundColor: '#050609' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
  },
  eyebrow: { color: '#707a8f', fontSize: 10, fontWeight: '700', letterSpacing: 2.2 },
  title: {
    color: '#f7f8ff',
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.5,
    marginTop: 4,
  },
  headerHintSpacer: { height: 16 },
  switchFallback: {
    width: 72,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#171a21',
  },
  // The two icon controls are 44×44 press targets carrying a 24 px pill, so the
  // row's own padding drops to 8 to keep the first pill exactly where it was
  // (8 + 10 = 18) and the gap drops to 0, since each target already contributes
  // 10 px of transparent margin on each side. The row costs 16 px more height
  // than it did; that is what two reachable controls cost here (step 02.6).
  transportLine: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 0,
  },
  contextMenuTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportStatus: { flexDirection: 'row', alignItems: 'center', gap: 7, marginLeft: 2 },
  transportDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#697184' },
  transportDotPlaying: { backgroundColor: '#56cfc4' },
  transportDotError: { backgroundColor: '#e87bac' },
  transportText: { color: '#7f889c', fontSize: 9, fontWeight: '700', letterSpacing: 1.2 },
  contextMenuButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(21, 25, 35, 0.72)',
    borderColor: 'rgba(138, 160, 255, 0.22)',
    borderWidth: 1,
  },
  contextMenuButtonActive: {
    backgroundColor: 'rgba(45, 54, 82, 0.84)',
    borderColor: '#8AA0FF',
  },
  scaleMenuIcon: { width: 13, height: 13, justifyContent: 'space-between' },
  scaleMenuLine: {
    width: 13,
    height: 1,
    backgroundColor: '#AAB5CE',
    position: 'relative',
  },
  scaleMenuNote: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F7F8FF',
    position: 'absolute',
    top: -1.5,
  },
  scaleMenuNoteLeft: { left: 1 },
  scaleMenuNoteCenter: { left: 4.5 },
  scaleMenuNoteRight: { right: 1 },
  orbitMenuIconOuter: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#F3B15A',
  },
  orbitMenuIconMiddle: {
    width: 9,
    height: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#56CFC4',
  },
  orbitMenuIconInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E87BAC',
  },
  micIcon: { width: 13, height: 15, alignItems: 'center' },
  micCapsule: {
    width: 7,
    height: 10,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#AAB5CE',
  },
  micStem: {
    width: 9,
    height: 4,
    marginTop: -2,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#AAB5CE',
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
  },
  carouselArea: { flex: 1, minHeight: 316 },
  instrumentPage: { flex: 1 },
  stage: { flexShrink: 0, minHeight: 220, overflow: 'hidden' },
  harmonyStage: { backgroundColor: '#070911' },
  rhythmStage: { backgroundColor: '#060b0d' },
  hexagonArea: { flex: 1, minHeight: 150 },
  orbitArea: { flex: 1, minHeight: 220 },
  readout: { alignItems: 'center', paddingHorizontal: 18, paddingVertical: 6 },
  readoutValue: {
    color: '#f7f8ff',
    fontSize: 22,
    fontWeight: '300',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  readoutHint: {
    color: '#697184',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.7,
    marginTop: 4,
    textAlign: 'center',
  },
  libraryBar: {
    alignItems: 'center',
    backgroundColor: '#0b0d16',
    borderBottomColor: '#1b1f2e',
    borderBottomWidth: 1,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  libraryBarText: {
    color: '#697184',
    // Step 02.6: this used to be `flexShrink: 1`, which made the identity and
    // the loaded name shrink in proportion instead of in the order stated
    // below. Measured at 320 px with a long name loaded: the label was given 74
    // of the 138 px it asked for and read "SAVED HA…", which looks like a
    // rendering bug rather than a truncation. Fixed at its natural width it
    // leaves the name ~80 px at 320 px and ~150 px at 390 px — an ellipsis in a
    // name is ordinary, and the whole name is one row below in the marquee, in
    // the row's accessibility label, and in the metadata sheet.
    flexShrink: 0,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.7,
  },
  // The loaded resource sits on the bar's trailing edge. It shrinks before the
  // side's own identity does, and the BPM never shrinks at all: a truncated
  // tempo would read as a different tempo.
  libraryBarLoaded: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    gap: 6,
    paddingLeft: 10,
  },
  libraryBarName: {
    color: '#c3c9d8',
    flexShrink: 1,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  libraryBarBpm: { flexShrink: 0 },
  // Same 44 px target and pill shape as the transport chip it sits beside.
  librarySave: {
    alignItems: 'center',
    backgroundColor: '#8AA0FF',
    borderRadius: 999,
    justifyContent: 'center',
    marginLeft: 12,
    minHeight: 44,
    paddingHorizontal: 22,
  },
  librarySavePressed: { opacity: 0.75 },
  librarySaveLabel: { color: '#08090C', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  librarySaveOff: { justifyContent: 'center', marginLeft: 12, maxWidth: 130, minHeight: 44 },
  librarySaveOffLabel: {
    color: '#4d5464',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  saveCluster: { alignItems: 'center', flexDirection: 'row', flexShrink: 1 },
  // Amber rather than the transport's teal or the error pink: this is neither
  // an error nor a state of the audio, it is work that is not yet in the
  // library. Never colour alone — the word carries the meaning.
  unsaved: { alignItems: 'center', flexDirection: 'row', flexShrink: 1, gap: 5 },
  unsavedDot: { backgroundColor: '#f3b15a', borderRadius: 3, height: 6, width: 6 },
  unsavedLabel: { color: '#f3b15a', fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  // Opaque on purpose: the header trails the scroll, so the content that rides
  // over it must cover it. Transparent content lets the instrument show through
  // the rows mid-scroll.
  librarySurface: { backgroundColor: '#050609', minHeight: 240, paddingBottom: 24 },
  libraryNotice: {
    color: '#e0b05a',
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  controls: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 14,
    paddingHorizontal: 18,
    paddingTop: 7,
  },
  chip: {
    minWidth: 116,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderRadius: 999,
    paddingHorizontal: 17,
  },
  playChip: { backgroundColor: '#f7f8ff' },
  playChipUnavailable: { opacity: 0.48 },
  stopChip: { backgroundColor: '#3b2030' },
  playChipText: { color: '#08090c' },
  chipText: { color: '#f7f8ff', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  channelTray: { flexDirection: 'row', gap: 6, marginLeft: 10 },
  channelChip: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#20242d',
    borderWidth: 1,
    borderColor: '#303541',
  },
  harmonyChannelActive: { backgroundColor: '#4a3320', borderColor: '#f3b15a' },
  rhythmChannelActive: { backgroundColor: '#153a38', borderColor: '#56cfc4' },
  channelText: { color: '#f7f8ff', fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
});
