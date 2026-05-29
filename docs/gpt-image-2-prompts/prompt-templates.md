# Prompt Templates

这些模板是从 X 上表现较好的 GPT Image 2 样例中抽象出来的版本。把 `{subject}`、`{setting}`、`{wardrobe}`、`{palette}` 等变量替换掉即可。

## Editorial Paper Collage

```text
Transform {subject} into a minimal editorial paper-collage illustration. Preserve the subject's identity, pose, and emotional tone, but rebuild the image from layered cut paper, torn magazine fragments, visible fiber texture, matte shadows, and hand-placed imperfect edges. Use {palette}, clean negative space, and a refined magazine layout. The final image should feel like a physical collage photographed on matte paper, not a glossy digital illustration.
```

Best for: portraits, couple photos, travel memories, magazine-style profile images.

## Sketchbook Character Study

```text
Create a dense artist sketchbook page about {subject}. Show repeated studies of the subject from different angles: face close-ups, hands, outfit details, loose gesture drawings, and small expression thumbnails. Add handwritten notes, pencil construction lines, ink accents, tape marks, smudges, and overlapping reference fragments. Keep the likeness consistent while making the page feel intimate, spontaneous, and obsessively studied.
```

Best for:人物设定、头像参考、角色灵感页、fan-art 风格。

## Multi-Pose Fashion Lookbook

```text
Generate a realistic fashion lookbook collage of {subject} in {setting}, showing the same person in {number} distinct poses. Keep facial identity, body proportions, lighting direction, and wardrobe logic consistent across every pose. Style the person in {wardrobe}; use {setting_details}, natural light, soft shadows, and editorial spacing. Arrange the poses as a clean magazine spread with realistic scale and no duplicated facial artifacts.
```

Best for:穿搭展示、品牌造型、个人照片变 lookbook。

## Papercraft Diorama

```text
Reinterpret {scene} as a handcrafted layered papercraft diorama. Preserve the scene's main relationship and composition, but simplify it into stacked cut-paper layers with rounded edges, visible thickness, soft shadows, and tactile paper grain. Use warm dimensional lighting, foreground and background separation, charming simplified faces, and a carefully assembled tabletop craft look.
```

Best for:纪念照、情侣照、亲子照、旅行场景、故事插图。

## Stylized 3D Character Render

```text
Turn {subject} into a premium stylized 3D character. Preserve recognizable facial features while giving the character expressive proportions, clean sculpted forms, detailed fabric folds, and a confident pose. Dress the character in {wardrobe}; place them in {backdrop}. Use cinematic studio lighting, high-quality materials, shallow depth of field, and a playful animated-character finish. Do not imitate a named studio, franchise, or living artist.
```

Best for:社交头像、角色海报、潮流人设、游戏/动画风格视觉。

## Quality Checklist

- 保留身份：如果是图生图，明确写 `preserve identity / likeness / facial features`。
- 限定材质：纸、铅笔、布料、3D 材质、杂志印刷感要写清楚。
- 限定光线：多人物或多姿态拼贴一定写 `consistent lighting direction`。
- 避免侵权：不要直接要求模仿特定 IP、工作室、在世艺术家或品牌广告。
- 要求物理感：纸艺、拼贴、速写风格要写 `physical / matte / photographed / tactile`。
- 控制构图：拼贴类最好写 `clean negative space` 或 `lookbook spread`，否则容易太乱。

