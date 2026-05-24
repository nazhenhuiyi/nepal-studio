import { ReviewPage } from "./ReviewPage";
import { WorkbenchShell } from "./WorkbenchShell";

export function App() {
  if (new URLSearchParams(window.location.search).get("review") === "page") {
    return <ReviewPage />;
  }

  return <WorkbenchShell />;
}
