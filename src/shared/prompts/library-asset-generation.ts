import libraryAssetGenerationPrompt from "./library-asset-generation.md?raw";
import { renderPromptTemplate } from "./render-template";

type PromptVariables = {
  reference_images: string;
  user_request: string;
};

export function renderLibraryAssetGenerationPrompt(
  variables: PromptVariables
) {
  return renderPromptTemplate(libraryAssetGenerationPrompt, variables);
}
