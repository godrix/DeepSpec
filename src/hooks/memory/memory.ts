import { parseMemoryPayload, recordMemory } from '../../core/memory-write.js';
import { refreshIndex } from '../../core/task-index.js';

/** Records a task outcome, lessons and paths in memory.md (or forgets lessons), then refreshes INDEX.md */
export const memory = async (
  targetDir: string,
  payload: string
): Promise<string> => {
  const result = await recordMemory(targetDir, parseMemoryPayload(payload));

  await refreshIndex(targetDir);

  return `${JSON.stringify(
    {
      line: result.line,
      replaced: result.replaced,
      lessons: result.lessons,
      forgotten: result.forgotten,
    },
    null,
    2
  )}\n`;
};
