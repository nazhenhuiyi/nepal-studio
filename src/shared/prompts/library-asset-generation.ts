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

type ImageGenerationPromptVariables = {
  asset_category: string;
  asset_description: string;
  asset_index: string;
  asset_tags: string;
  asset_title: string;
  asset_total: string;
  expected_output_path: string;
  image_prompt: string;
  reference_images: string;
  user_request: string;
};

const libraryAssetImageGenerationPrompt = `你是 Nepal Studio 全局素材库的 Codex 图片生成执行者。

你必须使用 Codex 内置 image_gen 工具生成图片；不要调用 OpenAI Images API、curl、fetch 或任何外部图片生成接口。

任务：
- 生成第 {{asset_index}} / {{asset_total}} 个全局素材库装饰素材。
- 素材标题：{{asset_title}}
- 素材描述：{{asset_description}}
- 素材分类：{{asset_category}}
- 标签：{{asset_tags}}
- 用户原始需求：{{user_request}}

图片生成 prompt：
{{image_prompt}}

参考图片：
{{reference_images}}

执行要求：
1. 直接调用 image_gen，使用上面的图片生成 prompt。
2. 如果本轮带有参考图片，只把它们当作风格、配色、材质、纹理、形状参考；不要复制私人事实、真实人物、证件、票据或聊天截图。
3. 输出必须是适合手工数字记忆书的装饰素材，默认非透明背景、无可读文字、无 logo、无水印。
4. image_gen 结束后，把最终选中的图片保存到当前工作目录内：{{expected_output_path}}
5. 不要写入 library.json，不要写入 assets/generated/；主程序会读取 tmp/imagegen/ 并登记。
6. 最终只返回 JSON 对象：
{
  "generatedFilePath": "{{expected_output_path}}",
  "mimeType": "image/png"
}`;

export function renderLibraryAssetImageGenerationPrompt(
  variables: ImageGenerationPromptVariables
) {
  return renderPromptTemplate(libraryAssetImageGenerationPrompt, variables);
}
