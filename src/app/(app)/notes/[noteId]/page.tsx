import { NoteEditorView } from "@/features/notes/note-editor-view";

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ noteId: string }>;
}) {
  const { noteId } = await params;
  return <NoteEditorView key={noteId} noteId={noteId} />;
}
