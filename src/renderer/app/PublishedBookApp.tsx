import { BookReaderOverlay } from "@/components/book-reader/BookReaderOverlay";
import type { PublishedBookPayload } from "@shared/types";

export function PublishedBookApp({ payload }: { payload: PublishedBookPayload }) {
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <BookReaderOverlay
        document={payload.document}
        projectTitle={payload.projectTitle}
        surface="published"
      />
    </main>
  );
}
