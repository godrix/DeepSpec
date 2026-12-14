import { parseMemoryPayload, recordMemory } from '../../core/memory-write.js';
import { refreshIndex } from '../../core/task-index.js';

/** Records a task outcome (and optional lessons) in memory.md, then refreshes INDEX.md */
export const memory = async (
  targetDir: string,
  payload: string
): Promise<string> => {
  const result = await recordMemory(targetDir, parseMemoryPayload(payload));

  await refreshIndex(targetDir);

  return `${JSON.stringify(
    { line: result.line, replaced: result.replaced, lessons: result.lessons },
    null,
    2
  )}\n`;
};
