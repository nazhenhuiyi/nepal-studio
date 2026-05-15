export type PromptTemplateVariables = Record<string, string>;

export function renderPromptTemplate<TVariables extends PromptTemplateVariables>(
  template: string,
  variables: TVariables
) {
  return template.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (match, key: string) => {
      if (hasTemplateVariable(variables, key)) {
        return variables[key];
      }

      throw new Error(`Missing prompt template variable: ${match}`);
    }
  );
}

function hasTemplateVariable<TVariables extends PromptTemplateVariables>(
  variables: TVariables,
  key: string
): key is keyof TVariables & string {
  return Object.prototype.hasOwnProperty.call(variables, key);
}
