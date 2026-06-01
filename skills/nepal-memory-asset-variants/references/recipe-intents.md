# Recipe Intents

这些说明只服务 agent 理解 recipe 用途；真实 recipe id、输出能力和目标 slot 仍以 app tool 返回为准。生成 prompt 维护在 `recipe-prompts.md`。

通用边界：recipe 是通用视觉变体建议，不等于生成某个机关的零件。target slot 只决定登记后放到哪里，不能把该 slot 的外观、硬件或交互结构写进图片 prompt。

- `portrait-paper-doll`：人物照变成透明纸偶角色。
- `portrait-paper-cut`：人物照变成边缘清楚的剪纸角色。
- `portrait-cute-character`：人物照动画化为可爱角色。
- `photo-window-scene`：照片变成通用风格化内容画面；只用于窗后、星空或揭示槽位，不作为纸页背景，也不生成窗框、窗扇、铰链、按钮、口袋、抽拉片等页面硬件。
- `photo-vintage-card`：照片变成复古小卡片。
- `object-stamp-card`：物件或照片变成纪念邮票卡。
- `ticket-scrapbook-card`：票根或纸质纪念物变成收藏卡。
- `birthday-portrait-sticker`：头像变成手作生日贴纸，适合作为页面装饰。
- `birthday-portrait-stamp`：头像变成虚构生日纪念邮票，不能像真实邮资。
- `birthday-postmark`：头像或生日元素变成虚构纪念邮戳，不写真实地点、日期或官方标识。
- `birthday-fridge-magnet`：头像变成手绘生日冰箱贴/小相框，适合作为生日场景主角装饰。
