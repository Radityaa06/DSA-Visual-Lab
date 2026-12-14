export interface NoteBlock {
  type: string;
  [key: string]: unknown;
}

export interface NoteDocument {
  title: string;
  subtitle?: string;
  introduction?: string;
  summary?: string;
  blocks: NoteBlock[];
  advantages?: string[];
  disadvantages?: string[];
  applications?: string[];
  relatedTopics?: string[];
}

export interface PublishedTopicNotes {
  topicKey: string;
  published: boolean;
  content: NoteDocumentWithTracks | null;
}

export interface NoteDocumentWithTracks extends NoteDocument {
  studyTracks?: {
    basic?: NoteDocument;
    advanced?: NoteDocument;
  };
  basic?: NoteDocument;
  advanced?: NoteDocument;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNoteDocument(value: unknown): value is NoteDocument & Record<string, unknown> {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    Array.isArray(value.blocks) &&
    value.blocks.every((block) => isRecord(block) && typeof block.type === "string")
  );
}

function isNoteDocumentWithTracks(value: unknown): value is NoteDocumentWithTracks {
  if (!isNoteDocument(value)) return false;
  const document = value;
  if (
    document.basic !== undefined &&
    !isNoteDocument(document.basic)
  ) {
    return false;
  }
  if (
    document.advanced !== undefined &&
    !isNoteDocument(document.advanced)
  ) {
    return false;
  }
  if (document.studyTracks !== undefined) {
    if (!isRecord(document.studyTracks)) return false;
    const tracks = document.studyTracks;
    if (tracks.basic !== undefined && !isNoteDocument(tracks.basic)) {
      return false;
    }
    if (
      tracks.advanced !== undefined &&
      !isNoteDocument(tracks.advanced)
    ) {
      return false;
    }
  }
  return true;
}

export async function fetchPublishedTopicNotes(
  subjectCode: string,
  topicKey: string,
  signal?: AbortSignal,
): Promise<PublishedTopicNotes> {
  const response = await fetch(
    `/v1/topics/${encodeURIComponent(subjectCode)}/${encodeURIComponent(topicKey)}/content`,
    { headers: { accept: "application/json" }, signal },
  );
  if (!response.ok) {
    throw new Error(`Notes for ${topicKey} could not be loaded (HTTP ${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || payload.topicKey !== topicKey || typeof payload.published !== "boolean") {
    throw new Error(`Notes for ${topicKey} returned an unsupported response.`);
  }
  const content = payload.content;
  if (!payload.published) {
    if (content !== null) throw new Error(`Notes for ${topicKey} returned an unsupported response.`);
    return { topicKey, published: false, content: null };
  }
  if (!isNoteDocumentWithTracks(content)) {
    throw new Error(`Notes for ${topicKey} returned an unsupported response.`);
  }

  return { topicKey, published: true, content };
}
