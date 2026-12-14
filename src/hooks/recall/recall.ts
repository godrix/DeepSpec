import { parseRecallPayload, recallFrom } from '../../core/memory-recall.js';
import { readMemoryEntries } from '../../core/memory-view.js';

/** Returns the memory entries relevant to the given paths/terms (top N, never the whole file) */
export const recall = async (
  targetDir: string,
  payload: string
): Promise<string> => {
  const query = parseRecallPayload(payload);
  const result = recallFrom(await readMemoryEntries(targetDir), query);

  return `${JSON.stringify(result, null, 2)}\n`;
};
