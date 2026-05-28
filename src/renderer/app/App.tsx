import { PublishedBookApp } from "./PublishedBookApp";
import { ReviewPage } from "./ReviewPage";
import { WorkbenchShell } from "./WorkbenchShell";
import { readPublishedBookPayload } from "./published-book-payload";

export function App() {
  const publishedPayload = readPublishedBookPayload();

  if (publishedPayload) {
    return <PublishedBookApp payload={publishedPayload} />;
  }

  if (new URLSearchParams(window.location.search).get("review") === "page") {
    return <ReviewPage />;
  }

  return <WorkbenchShell />;
}
