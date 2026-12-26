import { lazy, type ComponentType } from 'react'
import type { GiftContent, PlayContent } from '../lib/types'
import type { StoryCard } from '../lib/storyImage'
import type { PlayId } from './play'

/** What GameGate hands to every game and paper. */
export interface PlayProps {
  id: PlayId
  c: GiftContent
  play: PlayContent
  /** size of the play area in CSS px. Use this, never window: the same game also runs in a small phone frame */
  frame: { w: number; h: number }
  /** still picture for the shop page: draw one good moment, no timers and no input */
  still: boolean
  /** the person asked for less motion */
  reduced: boolean
  /** finished: show the letter. The card is what "เซฟลงสตอรี่" draws; never put the gift link or secret code in it */
  onWin: (story?: StoryCard) => void
  /** lost one round. After 3, GameGate offers a way through */
  onLose: () => void
}

// each game is its own download, fetched only by gifts that use it
const LOAD: Record<PlayId, () => Promise<{ default: ComponentType<PlayProps> }>> = {
  runaway: () => import('./Runaway'), quiz: () => import('./Quiz'), match: () => import('./Match'), scratch: () => import('./Scratch'),
  receipt: () => import('./Receipt'), wanted: () => import('./Wanted'),
}

export const GAMES = Object.fromEntries(Object.entries(LOAD).map(([k, f]) => [k, lazy(f)])) as unknown as Record<PlayId, ComponentType<PlayProps>>
export const preload = (id: PlayId) => { LOAD[id]().catch(() => {}) }
