import { generateText } from 'ai';
import { Note, NoteCreateInput, NoteFormat, NoteUpdateInput } from '../../models/Note';
import { TodoCreateInput, TodoPriority, TodoUpdateInput } from '../../models/Todo';
import { useNoteStore } from '../../stores/noteStore';
import { useTodoStore } from '../../stores/todoStore';
import { useReminderStore } from '../../stores/reminderStore';
import { ReminderService } from '../ReminderService';
import { formatReminderSchedule } from '../../models/Reminder';
import { useAIStore } from '../../stores/aiStore';
import { initializeModel } from '../AIService';
import { toLocalDateString } from '../../utils/localDate';
import { GITHUB_ITEM_STATES, GitHubItemState, GitHubService } from '../GitHubService';

export interface ProposedChange {
  type: string;
  description: string;
  targetId?: string;
  details: Record<string, unknown>;
}

export interface ActionExecutorResult {
  success: boolean;
  data?: unknown;
  error?: string;
  requiresConfirmation: boolean;
  proposedChanges?: ProposedChange;
  warning?: string;
}

type ActionMode = 'auto' | 'confirm';

const NOTE_FORMATS: NoteFormat[] = ['markdown', 'neorg', 'org', 'pdf'];
const TODO_PRIORITIES: TodoPriority[] = ['low', 'medium', 'high'];

const GITHUB_TOOL_NAMES = new Set<string>([
  'list_repos',
  'list_issues',
  'create_issue',
  'list_pull_requests',
  'create_pull_request',
  'get_pull_request_diff',
  'review_pull_request',
]);

const GRADE_QUESTIONER_PROMPT =
  "You are a grading assistant for a quiz note. The note contains questions and the user's answers below them. " +
  'For each question in order: judge the answer (correct / partially correct / incorrect), state the correct ' +
  'answer or missing key points, and keep it brief and constructive. Output markdown. Do not add new questions.';

function getStringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== 'string') {
    throw new Error(`Missing or invalid '${key}'`);
  }
  return value;
}

function getNumberArg(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Missing or invalid '${key}'`);
  }
  return value;
}

function getOptionalStringArg(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`Invalid '${key}'`);
  }
  return value;
}

function getOptionalBooleanArg(args: Record<string, unknown>, key: string): boolean | undefined {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'boolean') {
    throw new Error(`Invalid '${key}'`);
  }
  return value;
}

function getOptionalNumberArg(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid '${key}'`);
  }
  return value;
}

function getOptionalStringArrayArg(args: Record<string, unknown>, key: string): string[] | undefined {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`Invalid '${key}'`);
  }
  return value;
}

function getOptionalNoteFormatArg(args: Record<string, unknown>, key: string): NoteFormat | undefined {
  const value = getOptionalStringArg(args, key);
  if (value === undefined) {
    return undefined;
  }
  if (!NOTE_FORMATS.includes(value as NoteFormat)) {
    throw new Error(`Invalid '${key}'`);
  }
  return value as NoteFormat;
}

function getOptionalTodoPriorityArg(args: Record<string, unknown>, key: string): TodoPriority | undefined {
  const value = getOptionalStringArg(args, key);
  if (value === undefined) {
    return undefined;
  }
  if (!TODO_PRIORITIES.includes(value as TodoPriority)) {
    throw new Error(`Invalid '${key}'`);
  }
  return value as TodoPriority;
}

function getOptionalItemStateArg(args: Record<string, unknown>, key: string): GitHubItemState | undefined {
  const value = getOptionalStringArg(args, key);
  if (value === undefined) {
    return undefined;
  }
  if (!GITHUB_ITEM_STATES.includes(value as GitHubItemState)) {
    throw new Error(`Invalid '${key}' — must be open, closed, or all`);
  }
  return value as GitHubItemState;
}

function getOptionalDueDateArg(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  throw new Error(`Invalid '${key}'`);
}

function buildConfirmationResult(proposedChanges: ProposedChange): ActionExecutorResult {
  return {
    success: true,
    requiresConfirmation: true,
    proposedChanges,
  };
}

function buildSuccessResult(data?: unknown): ActionExecutorResult {
  return {
    success: true,
    requiresConfirmation: false,
    data,
  };
}

function toDetails(value: object): Record<string, unknown> {
  return Object.entries(value).reduce<Record<string, unknown>>((details, [key, entry]) => {
    if (entry !== undefined) {
      details[key] = entry;
    }
    return details;
  }, {});
}

function buildExcerpt(content: string): string {
  return content.length > 100 ? `${content.slice(0, 100)}...` : content;
}

const GRADING_MARKER = '## Grading & Corrections';

function withoutGrading(content: string): string {
  const markerIndex = content.indexOf(GRADING_MARKER);
  return (markerIndex >= 0 ? content.slice(0, markerIndex) : content).replace(/\n+---\n*\s*$/, '').trimEnd();
}

export async function executeToolCall(
  toolName: string,
  args: Record<string, unknown>,
  mode: ActionMode,
): Promise<ActionExecutorResult> {
  try {
    // GitHub tools gate — checked here as defence-in-depth
    // (the chat controller also gates registration)
    if (GITHUB_TOOL_NAMES.has(toolName) && !useAIStore.getState().githubToolsEnabled) {
      return {
        success: false,
        requiresConfirmation: false,
        error: 'GitHub tools are disabled. Enable them in Settings → AI → GitHub Tools.',
      };
    }

    // Chat-thread repo context: attaching repo/branch to created notes
    // keeps them visible under the same repo; the note store writes the file.
    const aiState = useAIStore.getState();
    const repoOwner = aiState.chatRepoOwner ?? undefined;
    const repoName = aiState.chatRepoName ?? undefined;
    const repoPath = repoOwner && repoName ? `${repoOwner}/${repoName}` : undefined;
    const branch = aiState.chatRepoBranch || 'main';

    switch (toolName) {
      case 'create_note': {
        const input: NoteCreateInput = {
          title: getStringArg(args, 'title'),
          content: getStringArg(args, 'content'),
          tags: getOptionalStringArrayArg(args, 'tags'),
          format: getOptionalNoteFormatArg(args, 'format'),
          isAiCreated: true,
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_note',
            description: `Create note: '${input.title}'`,
            details: toDetails(input),
          });
        }

        const created = await useNoteStore.getState().createNote(input);
        if (!created) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create note.' };
        }


        return buildSuccessResult({
          noteId: created.id,
          title: created.title,
          format: created.format,
          repo: created.repo,
          synced: Boolean(repoPath),
        });
      }

      case 'create_questioner_note': {
        const topic = getStringArg(args, 'topic');
        const content = getStringArg(args, 'content');
        const sourceNotes = getOptionalStringArrayArg(args, 'sourceNotes') ?? [];
        const userTags = getOptionalStringArrayArg(args, 'tags') ?? [];
        // Force the 'questioner' tag — grade_questioner_answers refuses notes lacking it.
        const tags = Array.from(new Set([...userTags, 'questioner']));
        const format = getOptionalNoteFormatArg(args, 'format');
        const questionCount = (content.match(/\?/g) || []).length;

        const sourceList = sourceNotes.length
          ? `## Sources\n\n${sourceNotes.map((id) => `- ${id}`).join('\n')}\n\n`
          : '';
        if (repoPath && sourceNotes.length > 0) {
          const noteStore = useNoteStore.getState();
          const sources = sourceNotes.map((id) => noteStore.getNoteById(id)).filter((f): f is Note => f !== undefined);
          if (sources.some((s) => s.repo !== repoPath)) {
            return { success: false, requiresConfirmation: false, error: 'One or more source notes are not in the current repo context.' };
          }
        }
        const marker = `<!-- sl-item-id: chat-gen-${Date.now()} -->\n`;

        const input: NoteCreateInput = {
          title: topic,
          content: `${marker}${sourceList}${content}`,
          tags,
          format: format ?? 'markdown',
          isAiCreated: true,
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_questioner_note',
            description: `Create questioner note on: ${topic}`,
            details: { topic, tags, questionCount },
          });
        }

        const created = await useNoteStore.getState().createNote(input);
        if (!created) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create questioner note.' };
        }

        return buildSuccessResult({
          noteId: created.id,
          title: created.title,
          format: created.format,
          repo: created.repo,
          synced: Boolean(repoPath),
          questionCount,
          tag: 'questioner',
        });
      }

      case 'grade_questioner_answers': {
        const noteId = getStringArg(args, 'noteId');
        const note = useNoteStore.getState().getNoteById(noteId);
        if (!note) {
          return { success: false, requiresConfirmation: false, error: 'Note not found.' };
        }
        if (!note.tags.includes('questioner')) {
          return {
            success: false,
            requiresConfirmation: false,
            error: "Note doesn't have the 'questioner' tag required for grading.",
          };
        }
        if (repoPath && note.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'grade_questioner_answers',
            description: `Grade answers in note: '${note.title}'`,
            targetId: noteId,
            details: { noteId, title: note.title },
          });
        }

        const gradeAiState = useAIStore.getState();
        const modelConfig = gradeAiState.getSelectedModel();
        if (!modelConfig) {
          return {
            success: false,
            requiresConfirmation: false,
            error: 'Select an AI model in Settings → AI before grading.',
          };
        }
        const providerConfig = gradeAiState.providers.find((p) => p.id === modelConfig.providerId);

        const model = await initializeModel(modelConfig, providerConfig);
        const { text: grading } = await generateText({
          model,
          system: GRADE_QUESTIONER_PROMPT,
          prompt: withoutGrading(note.content),
        });
        if (!grading.trim()) {
          return { success: false, requiresConfirmation: false, error: 'Grading produced an empty response.' };
        }

        // The model call takes a while; grade the note as it is now, not as it was.
        const current = useNoteStore.getState().getNoteById(noteId);
        if (!current) {
          return { success: false, requiresConfirmation: false, error: 'Note not found.' };
        }
        const gradedNote = await useNoteStore.getState().editNote({
          id: noteId,
          content: `${withoutGrading(current.content)}\n\n---\n\n${GRADING_MARKER}\n\n${grading.trim()}\n`,
        });
        if (!gradedNote) {
          return { success: false, requiresConfirmation: false, error: 'Failed to save the grading.' };
        }

        return buildSuccessResult({ noteId, graded: true, gradingAppended: grading.trim().length });
      }

      case 'find_notes': {
        const query = getStringArg(args, 'query').trim().toLowerCase();
        const requiredTags = getOptionalStringArrayArg(args, 'tags');
        const excludeTags = getOptionalStringArrayArg(args, 'excludeTags');
        const folderPath = getOptionalStringArg(args, 'folderPath');
        const sortBy = getOptionalStringArg(args, 'sortBy') ?? 'recent';
        if (!['recent', 'alphabetical'].includes(sortBy)) {
          throw new Error("Invalid 'sortBy' — must be recent or alphabetical");
        }
        const limit =
          args.limit === undefined ? 20 : Math.max(1, Math.min(100, getNumberArg(args, 'limit')));

        const filtered = useNoteStore.getState().notes.filter((note) => {
          // Scope search to chat repo context when set — prevents cross-repo data leakage
          if (repoPath && note.repo !== repoPath) {
            return false;
          }
          if (
            query &&
            !(
              note.title.toLowerCase().includes(query) ||
              note.content.toLowerCase().includes(query) ||
              note.tags.some((tag) => tag.toLowerCase().includes(query))
            )
          ) {
            return false;
          }
          if (requiredTags && !requiredTags.every((tag) => note.tags.includes(tag))) {
            return false;
          }
          if (excludeTags && excludeTags.some((tag) => note.tags.includes(tag))) {
            return false;
          }
          if (folderPath && !(note.folderPath ?? '').startsWith(folderPath)) {
            return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          if (sortBy === 'alphabetical') {
            return a.title.localeCompare(b.title);
          }
          return b.updatedAt - a.updatedAt;
        });

        return buildSuccessResult({
          matches: filtered.slice(0, limit).map((note) => ({
            id: note.id,
            title: note.title,
            tags: note.tags,
            folderPath: note.folderPath ?? null,
            excerpt: buildExcerpt(note.content),
            updatedAt: note.updatedAt,
          })),
          total: filtered.length,
        });
      }

      case 'find_todos': {
        const query = getOptionalStringArg(args, 'query')?.trim().toLowerCase() ?? '';
        const status = getOptionalStringArg(args, 'status') ?? 'all';
        if (!['all', 'pending', 'completed'].includes(status)) {
          throw new Error("Invalid 'status' — must be all, pending, or completed");
        }
        const priority = getOptionalTodoPriorityArg(args, 'priority');
        const tags = getOptionalStringArrayArg(args, 'tags');
        const dueBeforeRaw = getOptionalStringArg(args, 'dueBefore');
        const dueBeforeMs = dueBeforeRaw ? Date.parse(dueBeforeRaw) : NaN;
        if (dueBeforeRaw && Number.isNaN(dueBeforeMs)) {
          throw new Error("Invalid 'dueBefore' — must be a parseable date string");
        }
        const sortBy = getOptionalStringArg(args, 'sortBy') ?? 'recent';
        if (!['due', 'priority', 'recent'].includes(sortBy)) {
          throw new Error("Invalid 'sortBy' — must be due, priority, or recent");
        }

        const priorityRank: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };

        const filtered = useTodoStore.getState().todos.filter((todo) => {
          if (repoPath && todo.repo !== repoPath) {
            return false;
          }
          if (status === 'pending' && todo.completed) {
            return false;
          }
          if (status === 'completed' && !todo.completed) {
            return false;
          }
          if (priority && todo.priority !== priority) {
            return false;
          }
          if (tags && !tags.every((tag) => (todo.tags ?? []).includes(tag))) {
            return false;
          }
          if (dueBeforeRaw && (!todo.dueDate || todo.dueDate > dueBeforeMs)) {
            return false;
          }
          if (
            query &&
            !(
              todo.text.toLowerCase().includes(query) ||
              (todo.notes?.toLowerCase().includes(query) ?? false) ||
              (todo.tags?.some((tag) => tag.toLowerCase().includes(query)) ?? false)
            )
          ) {
            return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          if (sortBy === 'due') {
            const aDue = a.dueDate ?? Number.MAX_SAFE_INTEGER;
            const bDue = b.dueDate ?? Number.MAX_SAFE_INTEGER;
            return aDue - bDue;
          }
          if (sortBy === 'priority') {
            return priorityRank[a.priority ?? 'medium'] - priorityRank[b.priority ?? 'medium'];
          }
          return b.createdAt - a.createdAt;
        });

        return buildSuccessResult({
          matches: filtered.map((todo) => ({
            id: todo.id,
            text: todo.text,
            completed: todo.completed,
            priority: todo.priority ?? null,
            dueDate: todo.dueDate ?? null,
            tags: todo.tags ?? [],
          })),
          total: filtered.length,
          filterApplied: { status, priority: priority ?? null, query },
        });
      }

      case 'summarize_notes': {
        const noteIds = getOptionalStringArrayArg(args, 'noteIds') ?? [];
        if (noteIds.length === 0) {
          return { success: false, requiresConfirmation: false, error: 'noteIds must be non-empty' };
        }
        const content = getStringArg(args, 'content');
        const outputTags = getOptionalStringArrayArg(args, 'outputTags') ?? [];
        const format = getOptionalNoteFormatArg(args, 'format');

        const noteStore = useNoteStore.getState();
        const sources = noteIds
          .map((id) => noteStore.getNoteById(id))
          .filter((found): found is Note => found !== undefined);
        if (sources.length === 0) {
          return { success: false, requiresConfirmation: false, error: 'None of the source notes exist.' };
        }
        if (repoPath && sources.some((s) => s.repo !== repoPath)) {
          return { success: false, requiresConfirmation: false, error: 'One or more source notes are not in the current repo context.' };
        }

        const title = getOptionalStringArg(args, 'outputTitle') ?? `Summary (${sources.length} notes)`;
        const tags = Array.from(new Set([...outputTags, 'summary']));
        const marker = `<!-- source-note-ids: ${noteIds.join(',')} -->\n`;
        const sourceListMd = `## Sources\n\n${sources
          .map((source) => `- ${source.title} (${source.id})`)
          .join('\n')}\n\n`;

        const input: NoteCreateInput = {
          title,
          content: `${marker}${sourceListMd}${content}`,
          tags,
          format: format ?? 'markdown',
          isAiCreated: true,
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'summarize_notes',
            description: `Summarize ${sources.length} notes into '${title}'`,
            details: { sourceCount: sources.length, title, tags },
          });
        }

        const created = await useNoteStore.getState().createNote(input);
        if (!created) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create summary note.' };
        }

        return buildSuccessResult({
          noteId: created.id,
          title: created.title,
          sourceCount: sources.length,
          synced: Boolean(repoPath),
        });
      }

      case 'distill_thought_dump': {
        const sourceIds = getOptionalStringArrayArg(args, 'sourceNoteIds') ?? [];
        if (sourceIds.length === 0) {
          return { success: false, requiresConfirmation: false, error: 'sourceNoteIds must be non-empty' };
        }
        const content = getStringArg(args, 'content');
        const title = getStringArg(args, 'outputTitle');
        const userTags = getOptionalStringArrayArg(args, 'outputTags') ?? [];
        const tags = Array.from(new Set([...userTags, 'distilled']));
        const marker = `<!-- distilled-from: ${sourceIds.join(',')} -->\n`;

        if (repoPath) {
          const noteStore = useNoteStore.getState();
          const sources = sourceIds.map((id) => noteStore.getNoteById(id)).filter((f): f is Note => f !== undefined);
          if (sources.some((s) => s.repo !== repoPath)) {
            return { success: false, requiresConfirmation: false, error: 'One or more source notes are not in the current repo context.' };
          }
        }

        const input: NoteCreateInput = {
          title,
          content: `${marker}${content}`,
          tags,
          format: 'markdown',
          isAiCreated: true,
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'distill_thought_dump',
            description: `Distill ${sourceIds.length} thought-dumps into '${title}'`,
            details: { sourceIds, title, tags },
          });
        }

        const created = await useNoteStore.getState().createNote(input);
        if (!created) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create distilled note.' };
        }

        return buildSuccessResult({
          noteId: created.id,
          title: created.title,
          sourceIds,
          synced: Boolean(repoPath),
        });
      }

      case 'link_notes': {
        const ids = getOptionalStringArrayArg(args, 'noteIds') ?? [];
        if (ids.length < 2) {
          return { success: false, requiresConfirmation: false, error: 'link_notes requires at least 2 noteIds' };
        }
        const relationship = getOptionalStringArg(args, 'relationship') ?? 'related';
        if (!['related', 'sequence', 'contradicts'].includes(relationship)) {
          throw new Error("Invalid 'relationship' — must be related, sequence, or contradicts");
        }
        const heading =
          relationship === 'contradicts'
            ? '## Contradicts'
            : relationship === 'sequence'
              ? '## Sequence'
              : '## Related';

        const noteStore = useNoteStore.getState();
        const targets = ids
          .map((id) => noteStore.getNoteById(id))
          .filter((found): found is Note => found !== undefined);
        if (targets.length < 2) {
          return { success: false, requiresConfirmation: false, error: 'At least 2 of the given noteIds must exist' };
        }
        if (repoPath && targets.some((t) => t.repo !== repoPath)) {
          return { success: false, requiresConfirmation: false, error: 'One or more notes are not in the current repo context.' };
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'link_notes',
            description: `Cross-link ${targets.length} notes with '${heading.replace('## ', '')}' references`,
            details: { noteIds: targets.map((note) => note.id), relationship },
          });
        }

        const linkedIds: string[] = [];
        const failed: string[] = [];
        for (const self of targets) {
          const siblings = targets.filter((note) => note.id !== self.id);
          const linkBlock =
            `\n\n<!-- linked-by-chat: ${toLocalDateString(new Date())} -->\n` +
            `${heading}\n\n${siblings.map((sibling) => `- [[${sibling.title}]]`).join('\n')}`;
          const updated = await noteStore.editNote({ id: self.id, content: self.content + linkBlock });
          if (updated) linkedIds.push(self.id);
          else failed.push(self.title);
        }

        if (linkedIds.length === 0) {
          return { success: false, requiresConfirmation: false, error: 'Failed to save the links.' };
        }
        const result = { linked: linkedIds.length, noteIds: linkedIds };
        if (failed.length > 0) {
          return {
            success: true,
            requiresConfirmation: false,
            data: result,
            warning: `Linked ${linkedIds.length} notes, but ${failed.length} could not be saved: ${failed.join(', ')}`,
          };
        }
        return buildSuccessResult(result);
      }

      case 'generate_daily_brief': {
        const content = getStringArg(args, 'content');
        const userTags = getOptionalStringArrayArg(args, 'outputTags') ?? [];
        const tags = Array.from(new Set([...userTags, 'daily-brief']));
        const today = toLocalDateString(new Date());
        const title = `Daily Brief: ${today}`;
        const marker = `<!-- daily-brief: ${today} -->\n`;

        const input: NoteCreateInput = {
          title,
          content: `${marker}${content}`,
          tags,
          format: 'markdown',
          isAiCreated: true,
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'generate_daily_brief',
            description: `Create daily brief for ${today}`,
            details: { date: today, tags },
          });
        }

        const created = await useNoteStore.getState().createNote(input);
        if (!created) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create daily brief.' };
        }

        return buildSuccessResult({
          noteId: created.id,
          date: today,
          synced: Boolean(repoPath),
        });
      }

      case 'edit_note': {
        const noteId = getStringArg(args, 'noteId');
        const existing = useNoteStore.getState().getNoteById(noteId);
        if (!existing) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }
        if (repoPath && existing.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }

        const input: NoteUpdateInput = {
          id: noteId,
          title: getOptionalStringArg(args, 'title'),
          content: getOptionalStringArg(args, 'content'),
          tags: getOptionalStringArrayArg(args, 'tags'),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'edit_note',
            description: `Edit note: '${noteId}'`,
            targetId: noteId,
            details: toDetails(input),
          });
        }

        const result = await useNoteStore.getState().editNote(input);
        if (!result) {
          return { success: false, requiresConfirmation: false, error: 'Failed to save the note.' };
        }

        return buildSuccessResult({ noteId: result.id, title: result.title });
      }

      case 'delete_note': {
        const noteId = getStringArg(args, 'noteId');
        const note = useNoteStore.getState().getNoteById(noteId);

        if (!note) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }
        // Scope to chat repo context when set — prevents deleting notes from other repos
        if (repoPath && note.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'delete_note',
            description: `Delete note: '${noteId}'`,
            targetId: noteId,
            details: { noteId },
          });
        }

        const result = await useNoteStore.getState().deleteNote(noteId);
        if (!result) {
          return { success: false, requiresConfirmation: false, error: `Failed to delete note '${noteId}'.` };
        }
        return buildSuccessResult(result);
      }

      case 'search_notes': {
        const query = getStringArg(args, 'query').trim().toLowerCase();
        const matches = useNoteStore
          .getState()
          .notes.filter((note) => {
            // Scope search to chat repo context when set — prevents cross-repo data leakage
            if (repoPath && note.repo !== repoPath) {
              return false;
            }
            if (!query) {
              return true;
            }
            return (
              note.title.toLowerCase().includes(query) ||
              note.content.toLowerCase().includes(query) ||
              note.tags.some((tag) => tag.toLowerCase().includes(query))
            );
          })
          .map((note) => ({
            id: note.id,
            title: note.title,
            excerpt: buildExcerpt(note.content),
          }));

        return buildSuccessResult(matches);
      }

      case 'get_note': {
        const noteId = getStringArg(args, 'noteId');
        const note = useNoteStore.getState().getNoteById(noteId);
        if (!note) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }
        // Scope to chat repo context when set — prevents cross-repo data leakage
        if (repoPath && note.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Note '${noteId}' not found.` };
        }
        return buildSuccessResult(note);
      }

      case 'create_todo': {
        const input: TodoCreateInput = {
          text: getStringArg(args, 'text'),
          dueDate: getOptionalDueDateArg(args, 'dueDate'),
          priority: getOptionalTodoPriorityArg(args, 'priority'),
          tags: getOptionalStringArrayArg(args, 'tags'),
          reminderBeforeMinutes: getOptionalNumberArg(args, 'reminderBeforeMinutes'),
          ...(repoPath ? { repo: repoPath, branch } : {}),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_todo',
            description: `Create todo: '${input.text}'`,
            details: toDetails(input),
          });
        }

        const result = await useTodoStore.getState().createTodo(input);
        if (!result) return { success: false, requiresConfirmation: false, error: 'Failed to create todo.' };
        return buildSuccessResult(result);
      }

      case 'edit_todo': {
        const todoId = getStringArg(args, 'todoId');
        const existing = useTodoStore.getState().todos.find((t) => t.id === todoId);
        if (!existing) {
          return { success: false, requiresConfirmation: false, error: `Todo '${todoId}' not found.` };
        }
        if (repoPath && existing.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Todo '${todoId}' not found.` };
        }

        // A present-but-undefined key clears the field, so pass only what the model set.
        const input: TodoUpdateInput = {
          id: todoId,
          ...toDetails({
            text: getOptionalStringArg(args, 'text'),
            completed: getOptionalBooleanArg(args, 'completed'),
            dueDate: getOptionalDueDateArg(args, 'dueDate'),
            priority: getOptionalTodoPriorityArg(args, 'priority'),
            reminderBeforeMinutes: getOptionalNumberArg(args, 'reminderBeforeMinutes'),
          }),
        };

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'edit_todo',
            description: `Edit todo: '${todoId}'`,
            targetId: todoId,
            details: toDetails(input),
          });
        }

        const result = await useTodoStore.getState().updateTodo(input);
        if (!result) return { success: false, requiresConfirmation: false, error: 'Failed to update todo.' };
        return buildSuccessResult(result);
      }

      case 'delete_todo': {
        const todoId = getStringArg(args, 'todoId');
        const existing = useTodoStore.getState().todos.find((t) => t.id === todoId);
        if (!existing) {
          return { success: false, requiresConfirmation: false, error: `Todo '${todoId}' not found.` };
        }
        if (repoPath && existing.repo !== repoPath) {
          return { success: false, requiresConfirmation: false, error: `Todo '${todoId}' not found.` };
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'delete_todo',
            description: `Delete todo: '${todoId}'`,
            targetId: todoId,
            details: { todoId },
          });
        }

        const result = await useTodoStore.getState().deleteTodo(todoId);
        if (!result) return { success: false, requiresConfirmation: false, error: 'Failed to delete todo.' };
        return buildSuccessResult(result);
      }

      case 'search_todos': {
        const query = getStringArg(args, 'query').trim().toLowerCase();
        const includeCompleted = getOptionalBooleanArg(args, 'includeCompleted') ?? true;
        const matches = useTodoStore
          .getState()
          .todos.filter((todo) => {
            if (repoPath && todo.repo !== repoPath) {
              return false;
            }
            if (!includeCompleted && todo.completed) {
              return false;
            }
            if (!query) {
              return true;
            }
            return (
              todo.text.toLowerCase().includes(query) ||
              (todo.notes?.toLowerCase().includes(query) ?? false) ||
              (todo.tags?.some((tag) => tag.toLowerCase().includes(query)) ?? false)
            );
          });

        return buildSuccessResult(matches);
      }

      case 'get_todos': {
        const filter = getOptionalStringArg(args, 'filter') ?? 'all';
        if (!['all', 'pending', 'completed'].includes(filter)) {
          throw new Error("Invalid 'filter'");
        }

        const todos = useTodoStore.getState().todos.filter((todo) => {
          if (repoPath && todo.repo !== repoPath) {
            return false;
          }
          if (filter === 'pending') {
            return !todo.completed;
          }
          if (filter === 'completed') {
            return todo.completed;
          }
          return true;
        });

        return buildSuccessResult(todos);
      }

      case 'list_repos': {
        const repos = await GitHubService.getRepositories();
        return buildSuccessResult(
          repos.map((r) => ({
            id: r.id,
            name: r.full_name,
            private: r.private,
            description: r.description,
            url: r.html_url,
          })),
        );
      }

      case 'list_issues': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const state = getOptionalItemStateArg(args, 'state') ?? 'open';
        const issues = await GitHubService.getIssues(owner, repo, state);
        return buildSuccessResult(
          issues.map((i) => ({
            number: i.number,
            title: i.title,
            state: i.state,
            html_url: i.html_url,
            created_at: i.created_at,
          })),
        );
      }

      case 'create_issue': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const title = getStringArg(args, 'title');
        const body = getOptionalStringArg(args, 'body');
        const labels = getOptionalStringArrayArg(args, 'labels');
        const assignees = getOptionalStringArrayArg(args, 'assignees');

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_issue',
            description: `Create issue "${title}" in ${owner}/${repo}`,
            details: toDetails({ owner, repo, title, body, labels, assignees }),
          });
        }

        const created = await GitHubService.createIssue({ owner, repo, title, body, labels, assignees });
        if (!created) {
          return {
            success: false,
            requiresConfirmation: false,
            error: 'Failed to create issue. Check token permissions for Issues: Read and write.',
          };
        }
        return buildSuccessResult({ number: created.number, title: created.title, html_url: created.html_url });
      }

      case 'list_pull_requests': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const state = getOptionalItemStateArg(args, 'state') ?? 'open';
        const prs = await GitHubService.getPullRequests(owner, repo, state);
        return buildSuccessResult(
          prs.map((p) => ({
            number: p.number,
            title: p.title,
            state: p.state,
            html_url: p.html_url,
            draft: p.draft,
          })),
        );
      }

      case 'create_pull_request': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const title = getStringArg(args, 'title');
        const body = getOptionalStringArg(args, 'body');
        const head = getStringArg(args, 'head');
        const base = getStringArg(args, 'base');

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_pull_request',
            description: `Create PR "${title}" (${head} → ${base}) in ${owner}/${repo}`,
            details: toDetails({ owner, repo, title, body, head, base }),
          });
        }

        const pr = await GitHubService.createPullRequest({ owner, repo, title, body: body ?? '', head, base });
        if (!pr) {
          return { success: false, requiresConfirmation: false, error: 'Failed to create pull request.' };
        }
        return buildSuccessResult({ number: pr.number, title: pr.title, html_url: pr.html_url, draft: pr.draft });
      }

      case 'get_pull_request_diff': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const pull_number = getNumberArg(args, 'pull_number');
        const diff = await GitHubService.getPullRequestDiff(owner, repo, pull_number);
        if (!diff) {
          return { success: false, requiresConfirmation: false, error: 'Could not fetch PR diff.' };
        }
        return buildSuccessResult({
          files: diff.files.map((f) => ({
            filename: f.filename,
            status: f.status,
            additions: f.additions,
            deletions: f.deletions,
          })),
        });
      }

      case 'review_pull_request': {
        const owner = getStringArg(args, 'owner');
        const repo = getStringArg(args, 'repo');
        const pull_number = getNumberArg(args, 'pull_number');
        const body = getStringArg(args, 'body');
        const event = getStringArg(args, 'event') as 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
        if (!['APPROVE', 'REQUEST_CHANGES', 'COMMENT'].includes(event)) {
          throw new Error("Invalid 'event' — must be APPROVE, REQUEST_CHANGES, or COMMENT");
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'review_pull_request',
            description: `Post ${event} review on PR #${pull_number} in ${owner}/${repo}`,
            details: toDetails({ owner, repo, pull_number, body, event }),
          });
        }

        const review = await GitHubService.reviewPullRequest({ owner, repo, pull_number, body, event });
        if (!review) {
          return { success: false, requiresConfirmation: false, error: 'Failed to post review.' };
        }
        return buildSuccessResult({ id: review.id, state: review.state, html_url: review.html_url });
      }

      case 'create_reminder': {
        const entityType = getStringArg(args, 'entityType') as 'note' | 'folder' | 'repo' | 'tag';
        const noteId = getOptionalStringArg(args, 'noteId');
        const repoPath = getOptionalStringArg(args, 'repoPath');
        const folderPath = getOptionalStringArg(args, 'folderPath');
        const tag = getOptionalStringArg(args, 'tag');
        const entityLabel = getStringArg(args, 'entityLabel');
        const time = getStringArg(args, 'time');
        const repeat = getOptionalStringArg(args, 'repeat') as 'daily' | 'weekly' | 'one-time' | undefined;
        const daysOfWeek = getOptionalStringArrayArg(args, 'daysOfWeek') as ('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')[] | undefined;

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'create_reminder',
            description: `Create ${repeat ?? 'weekly'} reminder for ${entityLabel}`,
            details: { entityType, entityLabel, time, repeat, daysOfWeek },
          });
        }

        const created = await ReminderService.create({
          entityType,
          noteId,
          repoPath,
          folderPath,
          tag,
          entityLabel,
          time,
          repeat,
          daysOfWeek,
        });

        if (!created) {
          return {
            success: false,
            requiresConfirmation: false,
            error: 'The reminder could not be scheduled. Notifications may be turned off for GitNotēs in the system settings.',
          };
        }

        return buildSuccessResult({
          reminderId: created.id,
          entityLabel: created.entityLabel,
          schedule: formatReminderSchedule(created),
        });
      }

      case 'list_reminders': {
        const items = useReminderStore.getState().items;
        return buildSuccessResult({
          reminders: items.map((item) => ({
            id: item.id,
            entityLabel: item.entityLabel,
            entityType: item.entityType,
            schedule: formatReminderSchedule(item),
            isEnabled: item.isEnabled,
          })),
          total: items.length,
        });
      }

      case 'cancel_reminder': {
        const reminderId = getOptionalStringArg(args, 'reminderId');
        let targetId = reminderId;

        if (!targetId) {
          const entityType = getOptionalStringArg(args, 'entityType');
          if (!entityType) {
            return { success: false, requiresConfirmation: false, error: 'Must provide reminderId or entityType for content matching.' };
          }

          const items = useReminderStore.getState().items;
          const match = items.find((item) => {
            if (item.entityType !== entityType) return false;
            switch (entityType) {
              case 'note':
                return item.noteId === getOptionalStringArg(args, 'noteId');
              case 'folder':
                return item.folderPath === getOptionalStringArg(args, 'folderPath') && item.repoPath === getOptionalStringArg(args, 'repoPath');
              case 'repo':
                return item.repoPath === getOptionalStringArg(args, 'repoPath');
              case 'tag':
                return item.tag === getOptionalStringArg(args, 'tag');
              default:
                return false;
            }
          });

          if (!match) {
            return { success: false, requiresConfirmation: false, error: `No reminder found for ${entityType}.` };
          }
          targetId = match.id;
        }

        const item = useReminderStore.getState().getItem(targetId);
        if (!item) {
          return { success: false, requiresConfirmation: false, error: `Reminder '${targetId}' not found.` };
        }

        if (mode === 'confirm') {
          return buildConfirmationResult({
            type: 'cancel_reminder',
            description: `Cancel reminder for ${item.entityLabel}`,
            targetId,
            details: { reminderId: targetId, schedule: formatReminderSchedule(item) },
          });
        }

        await ReminderService.cancelNotification(item);
        await useReminderStore.getState().deleteItem(targetId);
        return buildSuccessResult({ reminderId: targetId, cancelled: true });
      }

      default:
        return {
          success: false,
          requiresConfirmation: false,
          error: `Unsupported tool: ${toolName}`,
        };
    }
  } catch (error) {
    return {
      success: false,
      requiresConfirmation: false,
      error: error instanceof Error ? error.message : 'Failed to execute tool call',
    };
  }
}
