export interface FuzzyMatch {
  score: number;
  indices: number[];
}

const BOUNDARY_CHARS = new Set([" ", ":", "-", "_", "/", "(", "."]);

function isBoundary(text: string, idx: number): boolean {
  return idx === 0 || BOUNDARY_CHARS.has(text[idx - 1]!);
}

function matchSingleToken(token: string, lowerText: string): FuzzyMatch | null {
  if (!token) return { score: 0, indices: [] };

  // 1. Exact match
  if (lowerText === token) {
    return {
      score: 1000,
      indices: Array.from({ length: lowerText.length }, (_, i) => i),
    };
  }

  // 2. Prefix match
  if (lowerText.startsWith(token)) {
    return {
      score: 600 - (lowerText.length - token.length) * 0.5,
      indices: Array.from({ length: token.length }, (_, i) => i),
    };
  }

  // 3. Contiguous substring match (prefer word boundary)
  const subIdx = lowerText.indexOf(token);
  if (subIdx !== -1) {
    const boundaryBonus = isBoundary(lowerText, subIdx) ? 420 : 280;
    const score =
      boundaryBonus - subIdx * 0.8 - (lowerText.length - token.length) * 0.35;
    return {
      score,
      indices: Array.from({ length: token.length }, (_, i) => subIdx + i),
    };
  }

  // 4. Ordered subsequence fuzzy match
  const indices: number[] = [];
  let qIdx = 0;
  let score = 120;
  let lastMatchIdx = -2;

  for (let i = 0; i < lowerText.length && qIdx < token.length; i++) {
    if (lowerText[i] === token[qIdx]) {
      indices.push(i);
      if (i === 0) score += 20;
      else if (isBoundary(lowerText, i)) score += 24;
      if (i === lastMatchIdx + 1) score += 18;
      else if (lastMatchIdx >= 0) score -= Math.min(12, i - lastMatchIdx - 1);
      lastMatchIdx = i;
      qIdx += 1;
    }
  }

  if (qIdx < token.length) return null;
  score -= (lowerText.length - token.length) * 0.35;
  return { score, indices };
}

export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, indices: [] };
  const lowerText = text.toLowerCase();

  // Try direct full-query match first
  if (!q.includes(" ")) {
    return matchSingleToken(q, lowerText);
  }

  // Full phrase match bonus
  const direct = matchSingleToken(q, lowerText);
  if (direct && direct.score >= 280) {
    return direct;
  }

  // Multi-token AND match (e.g. "cat moc" -> "catppuccin mocha")
  const tokens = q.split(/\s+/).filter(Boolean);
  let totalScore = 0;
  const merged = new Set<number>();

  for (const tok of tokens) {
    const m = matchSingleToken(tok, lowerText);
    if (!m) return null;
    totalScore += m.score * 0.7;
    for (const idx of m.indices) merged.add(idx);
  }

  return {
    score: totalScore,
    indices: Array.from(merged).sort((a, b) => a - b),
  };
}

export function scorePaletteItem(
  query: string,
  item: { label: string; hint?: string; keywords?: string[]; group?: string }
): { score: number; labelIndices: number[] } | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, labelIndices: [] };

  const labelMatch = fuzzyMatch(q, item.label);
  let bestScore = labelMatch ? labelMatch.score : -Infinity;
  const labelIndices = labelMatch ? labelMatch.indices : [];

  if (item.keywords && item.keywords.length > 0) {
    for (const rawKw of item.keywords) {
      const kw = rawKw.trim().toLowerCase();
      if (!kw) continue;
      if (kw === q) {
        bestScore = Math.max(bestScore, 900);
      } else if (kw.startsWith(q)) {
        bestScore = Math.max(bestScore, 520 - (kw.length - q.length) * 0.5);
      } else {
        const kwMatch = fuzzyMatch(q, kw);
        if (kwMatch) {
          bestScore = Math.max(bestScore, 200 + kwMatch.score * 0.45);
        }
      }
    }
  }

  if (item.hint) {
    const hintMatch = fuzzyMatch(q, item.hint);
    if (hintMatch) {
      bestScore = Math.max(bestScore, hintMatch.score * 0.6);
    }
  }

  if (item.group) {
    const groupMatch = fuzzyMatch(q, item.group);
    if (groupMatch) {
      bestScore = Math.max(bestScore, groupMatch.score * 0.4);
    }
  }

  if (!Number.isFinite(bestScore)) return null;
  return { score: bestScore, labelIndices };
}
