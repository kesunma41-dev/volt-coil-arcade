// Offline High-Score Leaderboard Persistence: Top-5 cabinet records in localStorage
// with 5 seeded rival scores (5,600 to 34,500) and sandbox-safe fallback when storage is restricted.
import { DEFAULT_HIGH_SCORES } from './config.js';

export const LEADERBOARD_CAPACITY = 5;
const STORAGE_KEY = 'volt_coil_arcade_leaderboard_v1';

export function loadHighScoreBoard() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_HIGH_SCORES.map((entry) => ({ ...entry }));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_HIGH_SCORES.map((entry) => ({ ...entry }));
    }
    return parsed
      .filter((item) => item && typeof item.score === 'number')
      .map((item) => ({
        tag: String(item.tag || 'YOU').slice(0, 6).toUpperCase(),
        score: Math.max(0, Math.floor(item.score)),
        wave: Math.max(1, Math.floor(item.wave || 1)),
        isPlayer: Boolean(item.isPlayer),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  } catch {
    return DEFAULT_HIGH_SCORES.map((entry) => ({ ...entry }));
  }
}

export function recordHighScoreRun(board, finalScore, waveReached) {
  const cleanScore = Math.max(0, Math.floor(finalScore));
  const nextBoard = board.map((item) => ({ ...item, isPlayer: false }));
  const candidate = {
    tag: 'YOU',
    score: cleanScore,
    wave: Math.max(1, Math.floor(waveReached)),
    isPlayer: true,
  };
  nextBoard.push(candidate);
  nextBoard.sort((a, b) => b.score - a.score);
  const trimmed = nextBoard.slice(0, 5);
  const placedRank = trimmed.findIndex((entry) => entry === candidate);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage restrictions in private or sandboxed windows.
  }

  return {
    board: trimmed,
    placedRank: placedRank >= 0 ? placedRank + 1 : null,
    bestScore: trimmed[0] ? trimmed[0].score : cleanScore,
  };
}
