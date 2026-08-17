// SPDX-License-Identifier: AGPL-3.0-only
// Which scroller wins a gesture, declared instead of inherited.
//
// On the web the arbitration between nested scrollers is CSS, not JavaScript:
// the browser picks a scroller from the gesture's axis, and hands the gesture
// on to the next scroller out when the first one reaches its end. That handover
// — scroll chaining — is what made a hard flick on the scale carousel turn the
// page underneath its own dialog (measured at step 02.5, 390 px of pager travel
// from a gesture aimed at a card). `overscroll-behavior: contain` is the
// property that ends the gesture at the boundary it started in.
//
// React Native's `ViewStyle` describes neither `overscroll-behavior` nor
// `scroll-snap-stop`, but react-native-web forwards style properties it does
// not recognise straight to CSS — its own ScrollView emits `scroll-snap-type`
// and `scroll-snap-align` exactly that way. So the cast is real, and it lives
// here once rather than at each call site, guarded by `Platform.OS` so a native
// build is handed nothing it cannot interpret.
import { Platform, type ViewStyle } from 'react-native';

const webOnly = (style: Record<string, string>): ViewStyle | null =>
  Platform.OS === 'web' ? (style as unknown as ViewStyle) : null;

// Each scroller contains the axis it owns and passes the other one on. That
// asymmetry is the whole design, and it is not decoration: containing *both*
// axes on the vertical panes silently disabled the page swipe altogether
// (measured at step 02.5 — nine of nine swipes moved the pager 0 px where they
// had moved 390). `overscroll-behavior-x: contain` blocks horizontal
// propagation even on an element that cannot scroll horizontally, so a pane
// that contains X swallows every horizontal gesture that starts inside it —
// which, since the pane holds the whole library, is all of them.

/**
 * A horizontal flick that reaches this scroller's end stops there instead of
 * being handed outward. Vertical gestures still pass through, so a drag that
 * starts on a card or a chord chip still scrolls the list behind it.
 */
export const containsHorizontalChaining = webOnly({ overscrollBehaviorX: 'contain' });

/**
 * A vertical drag that reaches the end of this scroller stops there. Horizontal
 * gestures still pass outward to the pager, which is what turns the page.
 */
export const containsVerticalChaining = webOnly({ overscrollBehaviorY: 'contain' });

// Where a flick COMES TO REST, which is a different question from which
// scroller gets it, and the one step 02.5 recorded and left open.
//
// react-native-web implements neither `snapToInterval` nor `decelerationRate`:
// both props are silent no-ops, so the card carousels free-scrolled on the web
// and stopped wherever momentum ran out. Measured at step 02.6, identically at
// 320 × 568 and 390 × 844: two of three flicks came to rest 33 px and 35 px
// from a 104 px card boundary — a third of a card — with `scroll-snap-type`
// reading `none`. The card nearest the centre is still the one selected, so
// nothing was ever mis-selected; it was shown half-scaled and off-centre while
// being the selection, which is the picker contradicting itself.
//
// The fix is the same shape as the one above: state it in CSS, because CSS is
// what the browser is actually reading.

/**
 * Snap positions are enforced on this scroller's horizontal axis. Pair it with
 * `snapsAtItsCentre` on each item — a snap type with no snap areas underneath
 * it does nothing at all.
 */
export const snapsToItems = webOnly({ scrollSnapType: 'x mandatory' });

/**
 * This item is a snap area, aligned by its centre. Centre alignment is the one
 * that survives the carousels' scale interpolation: a uniform scale about an
 * element's own centre leaves that centre where it was, so the snap position
 * does not move as the card grows into place.
 */
export const snapsAtItsCentre = webOnly({ scrollSnapAlign: 'center' });
