# Four Panel Comic

## Use when

用户想把照片、人物、旅行片段、生日回忆或一组小故事做成黑白四格漫画、现场手绘漫画样张、漫画拍贴、头像漫画格或带手绘边框的连续画面。

## Visual DNA

- 默认 2x2 四宫格，像店里现场画的黑白漫画样张；用户明确要拍贴长条时才改成竖向四连格。
- 粗黑马克笔线条，线宽有手绘抖动；白底黑描、少灰阶，不做彩色插画。
- 黑发用大块黑色形状和少量白色高光切面表现，少画细碎发丝。
- 每格都有圆角粗边框和大量留白；外层可以有重复小图案边框，例如翅膀、小星星、泡泡、爱心、零食和啤酒泡沫线描。
- 人物五官可爱简化但不过度幼态；脸型更圆、表情更直观，手部也可以漫画化简化。
- 背景必须符号化，只保留柜台线、圆灯、泡泡、速度线、小空白菜单牌等 1-3 个线描提示。

## Prompt phrases

- black-and-white four-panel marker comic card
- live-drawn cartoon studio sample, handmade souvenir comic sheet
- clean 2x2 rounded panel grid, thick black outer frame
- bold uneven marker outlines, white paper fill, minimal grey hatching
- chunky black hair shapes with simple white highlight patches
- repeating tiny line-doodle border, mostly empty panel backgrounds

## Preserve from source

保留每张源图的核心人物关系、姿态、地点氛围或 2-4 个视觉线索，例如发型、眼镜、衣服主色、手表、发圈、杯子、包等。真实背景只压缩成少量线描符号；不要复刻菜单墙、木纹、路人、招牌、校名、品牌、票据、日期或可读文字。

## Composition notes

- 四格成品优先生成一个完整矩形图，不需要透明背景；作为 `comic-panel` 或 `photo-card` 登记。
- 默认构图是 2x2 四宫格；只有用户明确要求“长条拍贴/竖条”时才用竖向四连格。
- 如果用户要拆成可摆放素材，先生成四个独立格子 sheet，再切成独立 alpha PNG；不要把四格条直接登记成透明小物。
- 每格只放 1 个明确瞬间：特写、互动、合照、收尾场景。避免一格里塞太多人或太多叙事。
- 每格背景保持大面积白底，环境只做符号；不要为了还原照片把餐厅、菜单、桌椅和路人画满。
- 正式标题、名字、日期、品牌字样和说明文案交给 Nepal Studio 的可编辑文字层，不要生成在图片里。

## Avoid

exact likeness、photorealistic、真实皮肤纹理、彩色精修动漫、复杂写实背景、菜单墙、木纹、路人、可读文字、官方 logo、二维码、水印、仿冒真实店招、复制参考图 logo 或吉祥物、过度二次元性感化、过度幼态、惊悚或讽刺漫画表情。

## Best for

`comic-panel`、`photo-card`；适合生日、旅行、校园回忆、情侣纪念、朋友合照、亲子片段和“把几张照片变成四格漫画”的请求。
