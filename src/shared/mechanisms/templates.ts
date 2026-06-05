import type {
  AssetType,
  AssetCapability,
  AssetSlotValue,
  MechanismAssetSlot,
  MechanismSkinDefinition,
  MechanismTemplate,
  MechanismTemplateId,
  MechanismTextSlot,
  MechanismVisualSlot,
} from "../types";
import type { BuiltinMechanismAssetId } from "./builtin-assets";
import { materialNoteFeatureAssetPlacement } from "./emotion-static";

type TextSlotInput = {
  id: string;
  label: string;
  purpose: string;
  required?: boolean;
  provenanceRequirement?: MechanismTextSlot["provenanceRequirement"];
};

type AssetSlotInput = {
  acceptedAssetTypes?: AssetType[];
  id: string;
  label: string;
  purpose: string;
  acceptedCapabilities?: AssetCapability[];
  required?: boolean;
  minItems?: number;
  maxItems?: number;
  provenanceRequirement?: MechanismAssetSlot["provenanceRequirement"];
};

export const mechanismTemplates: MechanismTemplate[] = [
  {
    id: "cover",
    name: "封面页",
    description: "整本记忆书的礼物入口页，用封面视觉、书名和短句建立第一眼气质。",
    bestFor: ["入口", "对象", "整体语气"],
    contentSlots: [
      contentAsset("coverImage", "封面图", "封面的礼物化主视觉素材。", {
        acceptedAssetTypes: ["decoration", "photo", "ticket", "chat", "text", "place", "other"],
        required: true,
      }),
      text("bookTitle", "书名", "封面上最主要的书名。", { required: true }),
      text("subtitle", "副标题", "封面辅助短句。"),
      text("openingHint", "进入提示", "提示用户打开或进入记忆书。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-cover-image",
          label: "封面图",
          placement: {
            height: 960,
            rotation: 0,
            width: 720,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "coverImage",
        },
      ],
    },
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin(), namedSkin("birthday-handmade", "生日手作封面")],
    interactionMode: "click",
    animationPattern: "cover-open",
    difficulty: 1,
  },
  {
    id: "pocket",
    name: "口袋页",
    description: "把多张照片、票根或碎片记忆收进一个可抽取口袋。",
    bestFor: ["照片组", "票据", "截图", "碎片记忆"],
    contentSlots: [
      contentAssetGroup("pocketItems", "口袋里的小卡片", "放进口袋里的真实素材或由真实素材派生的小卡片，顺序就是卡片抽出顺序。", {
        acceptedCapabilities: [
          "photo-card",
          "stamp",
          "transparent-cutout",
          "original-photo",
        ],
        maxItems: 5,
        minItems: 1,
      }),
      text("pocketLabel", "口袋标签", "口袋正面的短标签，例如地点、日期或事件名。"),
      text("cardNote", "抽出卡片文字", "抽出卡片后显示的一句话。"),
      text("pocketHint", "抽卡提示", "提示用户点击或抽出口袋卡片。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "pocket-card" },
          id: "surface-item-pocket-items",
          label: "口袋里的小卡片",
          placement: {
            height: 266,
            rotation: 0,
            width: 228,
            x: 62,
            y: 66,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "pocketItems",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "口袋页的背景纸。"),
      skin("pocketBack", "口袋后片", "口袋结构后片。"),
      skin("pocketFront", "口袋前片", "口袋正面外观。"),
    ],
    decorationSlots: [
      decoration("cardFrame", "卡片框", "卡片上的装饰边框，不改变卡片内容。"),
    ],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("pocket-paper-page"),
        pocketFront: builtin("pocket-front"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "accordion",
    name: "风琴展开页",
    description: "把一段连续经历展开成几个折面，适合有顺序的素材组。",
    bestFor: ["连续记忆", "旅行片段", "关系时间线", "照片组"],
    contentSlots: [
      contentAssetGroup("accordionItems", "风琴素材组", "按展开顺序展示的一组真实素材。", {
        maxItems: 5,
        minItems: 2,
      }),
      text("foldCaptions", "每折短句", "每一折上使用的短句，可以用换行分隔。"),
      text("closingNote", "最后一折隐藏话", "风琴末尾的收束短句。"),
      text("pullHint", "展开提示", "提示用户拖动展开风琴。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-accordion-items",
          label: "风琴素材组",
          placement: {
            height: 166,
            rotation: 0,
            width: 568,
            x: 72,
            y: 340,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "accordionItems",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "风琴页的背景纸。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({ backgroundAsset: builtin("accordion-paper-page") }),
      namedSkin("botanical", "植物手帐", {
        backgroundAsset: builtin("accordion-paper-page"),
      }),
      namedSkin("blueprint", "蓝图纸带", {
        backgroundAsset: builtin("accordion-paper-page"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "pull-tab",
    name: "票根抽拉页",
    description: "把照片、剪纸或一句话藏进口袋套筒里，拉出票根时露出隐藏内容。",
    bestFor: ["惊喜", "票根", "隐藏短句"],
    contentSlots: [
      text("pullHint", "抽拉提示", "提示用户拖动抽拉机关。"),
      contentAsset("pullCard", "抽出的票根内容", "贴在抽拉票根上的真实照片、角色纸偶、剪纸或小卡片。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
          "photo-card",
        ],
      }),
      text("pullCardText", "票根竖排文字", "抽拉票根上显示的竖排短句。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "pull-tab-card" },
          id: "surface-item-pull-card",
          imageFit: "contain",
          label: "抽出的票根内容",
          materialPreset: "current",
          placement: {
            height: 178,
            rotation: 0,
            width: 180,
            x: 18,
            y: 76,
            zIndex: 32,
          },
          placeholderLayerName: "card-placeholder",
          renderAs: "asset-content",
          slotId: "pullCard",
        },
        {
          anchor: { type: "mechanismPart", partId: "pull-tab-card" },
          binding: { type: "mechanismSlot", slotId: "pullCardText" },
          format: "pull-card-vertical-columns",
          id: "surface-item-pull-card-text",
          label: "票根竖排文字",
          placement: {
            height: 154,
            rotation: -1,
            width: 118,
            x: 58,
            y: 130,
            zIndex: 42,
          },
          renderAs: "text-content",
          variant: "pull-card-vertical",
        },
        {
          anchor: { type: "page" },
          binding: { type: "mechanismSlot", slotId: "pullHint" },
          id: "surface-item-pull-hint",
          label: "抽拉提示",
          placement: {
            height: 64,
            rotation: -1,
            width: 300,
            x: 210,
            y: 806,
            zIndex: 48,
          },
          renderAs: "text-content",
          variant: "gift-hint",
        },
      ],
    },
    skinSlots: [],
    decorationSlots: [],
    skins: [
      defaultSkin(),
      namedSkin("soft-fiber", "柔纤纸票根"),
      namedSkin("printed-ticket", "印刷票根"),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "fortune-draw",
    name: "抽签页",
    description: "把短祝福变成一次抽签仪式，拖出签文才看到答案。",
    bestFor: ["好运签", "祝福", "仪式感"],
    contentSlots: [
      text("drawHint", "抽签提示", "提示用户拖出签文。"),
      text("fortuneText", "签文", "木签上展示的短祝福或签文。", { required: true }),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "抽签页背景纸。"),
      skin("fortuneBox", "完整抽签盒", "完整签盒图层。"),
      skin("fortuneBoxBack", "签盒后槽", "分层签盒的后槽。"),
      skin("fortuneBoxFront", "签盒前挡", "分层签盒的前挡。"),
      skin("fortuneBoxLid", "签盒口沿", "分层签盒的口沿。"),
      skin("fortuneStick", "木签", "被拖出的木签外观。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("fortune-paper-page"),
        fortuneBoxBack: builtin("fortune-box-back"),
        fortuneBoxFront: builtin("fortune-box-front"),
        fortuneBoxLid: builtin("fortune-box-lid"),
        fortuneStick: builtin("fortune-stick"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "polaroid",
    name: "拍立得页",
    description: "让一张关键照片成为记忆锚点，点击洗出相片并可翻看背面留言。",
    bestFor: ["照片", "毕业瞬间", "背面留言"],
    contentSlots: [
      contentAsset("photoAsset", "拍立得照片", "拍立得相纸中展示的真实照片。", { required: true }),
      text("photoCaption", "照片短句", "相纸正面的短句。", { required: true }),
      text("dateLabel", "日期标签", "相纸上的日期或地点标签。"),
      text("backNote", "背面隐藏话", "翻到背面后看到的短留言。"),
      text("shutterHint", "快门提示", "提示用户点击快门。"),
    ],
    surface: {
      items: [
        {
          anchor: {
            type: "mechanismPart",
            partId: "polaroid-paper",
            side: "front",
          },
          id: "surface-item-polaroid-photo",
          label: "拍立得照片",
          placement: {
            height: 292,
            rotation: 0,
            width: 304,
            x: 18,
            y: 18,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "photoAsset",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "拍立得页背景纸。"),
    ],
    decorationSlots: [],
    skins: [defaultSkin({ backgroundAsset: builtin("polaroid-paper-page") })],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "retro-gachapon",
    name: "复古扭蛋机",
    description: "把一句短祝福或秘密纸条装进胶囊，拉下拉杆后掉出惊喜。",
    bestFor: ["随机惊喜", "短祝福", "小纸条", "可爱仪式"],
    contentSlots: [
      text("machineLabel", "机器标签", "扭蛋机机身上的短标签或主题名。"),
      text("pullHint", "拉杆提示", "提示用户拖下拉杆。"),
      text("capsuleText", "胶囊纸条", "胶囊打开后展示的一句短祝福、暗号或小纸条。", {
        required: true,
      }),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "扭蛋机页背景纸。"),
      skin("machineBody", "扭蛋机机身", "复古扭蛋机主体外观。"),
      skin("glassDome", "玻璃球仓", "装有胶囊的透明球仓。"),
      skin("lever", "拉杆", "用户拖动的拉杆外观。"),
      skin("capsule", "胶囊", "掉出的扭蛋胶囊外观。"),
      skin("tray", "出货托盘", "胶囊落入的出货托盘。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("retro-gachapon-paper-page"),
        capsule: builtin("retro-gachapon-capsule"),
        glassDome: builtin("retro-gachapon-glass-dome"),
        lever: builtin("retro-gachapon-lever"),
        machineBody: builtin("retro-gachapon-machine-body"),
        tray: builtin("retro-gachapon-tray"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "scratch-card",
    name: "刮刮卡",
    description: "把一句短句、日期或奖品文案藏在银色涂层下，拖动刮开后逐步揭晓。",
    bestFor: ["隐藏短句", "日期", "奖品", "即时揭晓"],
    contentSlots: [
      text("scratchTitle", "刮卡标题", "刮刮卡上方的主题标题。"),
      text("scratchHint", "刮开提示", "提示用户拖动刮开涂层。"),
      text("hiddenText", "隐藏短句", "涂层下最主要揭晓的一句短句。", {
        required: true,
      }),
      text("dateLabel", "日期标签", "涂层下或票面上的日期、地点或编号。"),
      text("prizeText", "奖品文案", "像中奖结果一样展示的短奖品文案。"),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "刮刮卡页背景纸。"),
      skin("coatingTexture", "刮开涂层", "覆盖在隐藏内容上方的银色刮刮卡涂层纹理。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("scratch-card-paper-page"),
        coatingTexture: builtin("scratch-card-coating-texture"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "lucky-wheel",
    name: "幸运转盘",
    description: "让几个短选项围成转盘，点击或拖动后加速、减速、停针并弹出结果纸条。",
    bestFor: ["随机感", "多短句", "奖励", "选择"],
    contentSlots: [
      text("wheelTitle", "转盘标题", "转盘页上方的主题标题。"),
      text("spinHint", "转动提示", "提示用户点击或拖动转盘。"),
      text("wheelOptions", "转盘选项", "围绕转盘展示的短选项，用换行分隔。", {
        required: true,
      }),
      text("resultText", "中奖纸条", "转盘停止后弹出的最终短句或奖励文案。", {
        required: true,
      }),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "幸运转盘页背景纸。"),
      skin("wheelTexture", "转盘纸面", "转盘扇区上的复古纸面纹理。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("lucky-wheel-paper-page"),
        wheelTexture: builtin("lucky-wheel-wheel-texture"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "like-button",
    name: "点赞机关页",
    description:
      "点击后让小角色伸出长手臂给页面点赞，适合轻快肯定、鼓励和被偏爱的瞬间。",
    bestFor: ["鼓励", "应援", "轻快肯定", "可爱回应"],
    contentSlots: [
      text("likeTitle", "点赞标题", "点赞页上方的主题标题。"),
      text("likePrompt", "点赞前短句", "点击前画面上的一句短提示或被点赞的对象。"),
      text("likeResponse", "点赞回应", "点赞后弹出的短回应或鼓励文案。", {
        required: true,
      }),
      text("likeHint", "点赞提示", "提示用户点击完成点赞。"),
    ],
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 1,
  },
  {
    id: "wish-bottle",
    name: "许愿瓶",
    description: "把一句愿望藏进玻璃瓶，打开瓶塞后纸卷飘出并展开。",
    bestFor: ["愿望", "梦幻揭晓", "短留言", "照片小惊喜"],
    contentSlots: [
      text("wishText", "愿望文字", "纸卷展开后展示的短愿望或祝福。", {
        required: true,
      }),
      contentAsset("wishPhoto", "愿望照片", "纸卷展开时可选夹带的照片或素材。"),
      text("bottleLabel", "瓶身标签", "玻璃瓶上的短标签或主题名。"),
      text("openHint", "开瓶提示", "提示用户点击瓶身或拖动瓶塞。"),
      text("signature", "纸卷落款", "愿望纸卷末尾的落款。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "wish-bottle-photo" },
          id: "surface-item-wish-bottle-photo",
          label: "愿望照片",
          placement: {
            height: 174,
            rotation: 0,
            width: 158,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "wishPhoto",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "许愿瓶页背景纸。"),
      skin("bottleBack", "玻璃瓶后层", "位于纸卷后方的玻璃瓶背面。"),
      skin("bottleFront", "玻璃瓶前层", "位于纸卷前方的玻璃瓶高光和前壁。"),
      skin("cork", "瓶塞", "可弹开的瓶塞。"),
      skin("scrollPaper", "纸卷纹理", "飘出并展开的纸卷底纹。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("wish-bottle-paper-page"),
        bottleBack: builtin("wish-bottle-back"),
        bottleFront: builtin("wish-bottle-front"),
        cork: builtin("wish-bottle-cork"),
        scrollPaper: builtin("wish-bottle-scroll-paper"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "birthday-cake",
    name: "生日蛋糕页",
    description: "用手绘蛋糕和蜡烛承载生日祝福，点击后点亮蜡烛并揭晓短句。",
    bestFor: ["生日", "祝福", "仪式感", "点亮"],
    contentSlots: [
      text("cakeTitle", "蛋糕标题", "蛋糕页上方的生日主题短标题。"),
      text("wishText", "祝福短句", "蜡烛点亮后出现的生日祝福短句。", {
        required: true,
      }),
      text("cakeHint", "点亮提示", "提示用户点击蛋糕或蜡烛。"),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "生日蛋糕页背景纸。"),
      skin("cakeBase", "手绘蛋糕", "页面中央的生日蛋糕主体。"),
      skin("candleFlame", "蜡烛火焰", "点亮后出现的火焰图层。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("birthday-cake-paper-page"),
        cakeBase: builtin("birthday-cake-base"),
        candleFlame: builtin("birthday-cake-flame"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "open-window",
    name: "开窗页",
    description: "把一张想看见的图片藏在窗后，点击打开后显露。",
    bestFor: ["隐藏风景", "想念", "毕业分别", "看见对方"],
    contentSlots: [
      contentAsset("windowImage", "窗后画面", "窗户打开后露出的真实图片或由真实图片派生的纸剧场场景。", {
        acceptedCapabilities: [
          "background-scene",
          "comic-panel",
          "photo-card",
          "original-photo",
        ],
        required: true,
      }),
      text("windowTitle", "窗上标题", "窗框上方的短标题。"),
      text("leftDoorText", "左窗扇文字", "左窗扇上的短字。"),
      text("rightDoorText", "右窗扇文字", "右窗扇上的短字。"),
      text("insideNote", "窗内短句", "打开窗后配合图片出现的短句。"),
      text("openHint", "开窗提示", "提示用户点击打开窗。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "open-window-inside" },
          id: "surface-item-open-window-image",
          label: "窗后画面",
          placement: {
            height: 354,
            rotation: 0,
            width: 354,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "windowImage",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "开窗页背景纸。"),
      skin("windowFrame", "窗框", "窗户外框。"),
      skin("windowLeftDoor", "左窗扇", "左侧可开启窗扇。"),
      skin("windowRightDoor", "右窗扇", "右侧可开启窗扇。"),
    ],
    decorationSlots: [
      decoration("noteStrip", "便签条", "窗下方承载短句的装饰便签。"),
    ],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("open-window-paper-page"),
        windowFrame: builtin("open-window-frame"),
        windowLeftDoor: builtin("open-window-left-door"),
        windowRightDoor: builtin("open-window-right-door"),
        noteStrip: builtin("open-window-note-strip"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "light-reveal",
    name: "光照揭示页",
    description: "通过拖动光照区域揭示隐藏文字，适合秘密和慢慢发现。",
    bestFor: ["隐藏短句", "普通日子", "慢慢发现"],
    contentSlots: [
      contentAsset("backgroundAsset", "背景素材", "被光照揭示的真实背景素材。", { required: true }),
      text("darkLayerText", "明面短句", "未照亮时可见的明面文字。", { required: true }),
      text("revealText", "光照显露文字", "拖动光照后露出的隐藏文字。", { required: true }),
      text("revealHint", "交互提示", "提示用户拖动光。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-light-background",
          label: "背景素材",
          placement: {
            height: 960,
            rotation: 0,
            width: 720,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "backgroundAsset",
        },
      ],
    },
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "drag",
    animationPattern: "light-reveal",
    difficulty: 2,
  },
  {
    id: "film-projector",
    name: "老式放映机",
    description: "点击播放后用老式放映机把照片和短句投到幕布上，适合氛围强的回忆片段。",
    bestFor: ["照片", "短句", "电影感", "氛围揭示"],
    contentSlots: [
      contentAsset("projectedPhoto", "幕布照片", "播放后投影在幕布上的真实照片或素材。", {
        required: true,
      }),
      text("filmLines", "胶片短句", "播放时逐帧出现的短句，使用换行分隔。", {
        required: true,
      }),
      text("playHint", "播放提示", "提示用户点击播放键。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-film-projection-photo",
          label: "幕布照片",
          placement: {
            height: 494,
            rotation: 0,
            width: 370,
            x: 278,
            y: 138,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "projectedPhoto",
        },
      ],
    },
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 3,
  },
  {
    id: "piano",
    name: "钢琴机关页",
    description: "把一首共同旋律做成可点击琴键和飘出音符的互动页。",
    bestFor: ["纯音乐", "童年旋律", "音符飘散", "可弹奏互动"],
    contentSlots: [
      text("songTitle", "曲名", "钢琴页展示的歌曲名。"),
      text("captionText", "旋律短句", "旋律上方或周边展示的短句。"),
      text("playHint", "播放提示", "提示用户点击琴键。"),
    ],
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "starry-tunnel",
    name: "星空隧道书",
    description:
      "用深夜星空、柔和纸质蒙层和前景两个人物剪纸做成立体书式的安静陪伴页。",
    bestFor: ["夜晚", "两人", "陪伴", "结尾前停顿"],
    contentSlots: [
      contentAsset("skyImage", "星空背景", "隧道书最里面的星空、夜景或风格化场景。", {
        acceptedCapabilities: [
          "background-scene",
          "comic-panel",
          "original-photo",
        ],
      }),
      contentAsset("leftCharacter", "左侧剪纸人物", "前景左侧可替换的人物纸偶或剪纸角色。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
        ],
      }),
      contentAsset("rightCharacter", "右侧剪纸人物", "前景右侧可替换的人物纸偶或剪纸角色。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
        ],
      }),
      text("sceneTitle", "星空标题", "夜空前方或页面上方的短标题。"),
      text("captionText", "星空短句", "页面的主要情绪短句。"),
      text("meteorHint", "流星提示", "提示用户点击夜空触发流星雨。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-starry-sky-image",
          label: "星空背景",
          placement: {
            height: 552,
            rotation: 0,
            width: 456,
            x: 132,
            y: 158,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "skyImage",
        },
        {
          anchor: { type: "page" },
          id: "surface-item-starry-left-character",
          label: "左侧剪纸人物",
          placement: {
            height: 232,
            rotation: -2,
            width: 190,
            x: 150,
            y: 542,
            zIndex: 901,
          },
          renderAs: "edit-target",
          slotId: "leftCharacter",
        },
        {
          anchor: { type: "page" },
          id: "surface-item-starry-right-character",
          label: "右侧剪纸人物",
          placement: {
            height: 242,
            rotation: 2,
            width: 192,
            x: 386,
            y: 534,
            zIndex: 902,
          },
          renderAs: "edit-target",
          slotId: "rightCharacter",
        },
      ],
    },
    skinSlots: [
      skin("windowFrame", "纸质蒙层", "星空与人物之间的抽象纸张、薄雾或舞台遮罩质感。"),
    ],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "emotion-static",
    name: "情绪静态页",
    description:
      "作为呼吸页或情绪停顿页，使用统一暖白纸面、固定文字区和少量装饰承接前后节奏。",
    bestFor: ["短句", "情绪", "留白", "信纸", "素材承接"],
    contentSlots: [
      text("headline", "醒目短句", "静态页最醒目的短句。"),
      text("body", "情绪正文", "静态页正文或情绪说明。"),
      text("tinyNote", "角落小字", "角落里的补充小字。"),
      contentAsset("featureAsset", "小照片/卡片", "素材承接页里的小照片、卡片或贴纸锚点，不作为页面背景。", {
        acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "decoration", "other"],
        acceptedCapabilities: [
          "original-photo",
          "photo-card",
          "label-card",
          "magnet-card",
          "stamp",
          "transparent-cutout",
        ],
      }),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-emotion-feature-asset",
          label: "小照片/卡片",
          placement: {
            ...materialNoteFeatureAssetPlacement,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "featureAsset",
        },
      ],
    },
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "none",
    animationPattern: "static",
    difficulty: 1,
  },
  {
    id: "stop-motion-fireworks",
    name: "定格烟花总结页",
    description: "把一组回顾素材做成纸片烟花，适合作为章节或整本书的完成仪式。",
    bestFor: ["阶段总结", "机关回看", "完成仪式"],
    contentSlots: [
      contentAssetGroup("summaryItems", "烟花总结素材", "定格烟花中回看的真实素材组。", {
        maxItems: 6,
        minItems: 1,
        required: true,
      }),
      text("summaryIntro", "总结引言", "烟花启动前的总结引言。"),
      text("freezeNote", "定格短句", "烟花定格时的短句。"),
      text("launchHint", "点燃提示", "提示用户拖动或点燃。"),
      text("finalSealText", "完成章文字", "最后完成章上的文字。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-fireworks-summary-items",
          label: "烟花总结素材",
          placement: {
            height: 560,
            rotation: 0,
            width: 600,
            x: 70,
            y: 112,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "summaryItems",
        },
      ],
    },
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "烟花页背景纸。"),
      skin("fuseStrip", "引线", "烟花启动处的引线。"),
      skin("filmTimeline", "底部胶片", "底部时间轴胶片。"),
    ],
    decorationSlots: [
      decoration("finalSeal", "完成章", "最终出现的完成印章。"),
    ],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("fireworks-paper-page"),
        fuseStrip: builtin("fireworks-fuse-strip"),
        filmTimeline: builtin("fireworks-film-timeline"),
        finalSeal: builtin("fireworks-final-seal"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 3,
  },
];

export function getMechanismTemplate(templateId: MechanismTemplateId) {
  return mechanismTemplates.find((template) => template.id === templateId);
}

export function getMechanismTemplateSlots(template: MechanismTemplate) {
  return [
    ...template.contentSlots,
    ...template.skinSlots,
    ...template.decorationSlots,
  ];
}

function text(
  id: string,
  label: string,
  purpose: string,
  options: Omit<TextSlotInput, "id" | "label" | "purpose"> = {}
): MechanismTextSlot {
  return {
    id,
    label,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "text",
  };
}

function contentAsset(
  id: string,
  label: string,
  purpose: string,
  options: Omit<AssetSlotInput, "id" | "label" | "purpose"> = {}
): MechanismAssetSlot {
  return {
    acceptedAssetTypes:
      options.acceptedAssetTypes ?? ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: options.acceptedCapabilities,
    id,
    label,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "asset",
  };
}

function contentAssetGroup(
  id: string,
  label: string,
  purpose: string,
  options: Omit<AssetSlotInput, "id" | "label" | "purpose"> = {}
): MechanismAssetSlot {
  return {
    acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: options.acceptedCapabilities,
    id,
    label,
    maxItems: options.maxItems,
    minItems: options.minItems,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "assetGroup",
  };
}

function skin(id: string, label: string, purpose: string): MechanismVisualSlot {
  return visual(id, label, purpose, "skin");
}

function decoration(
  id: string,
  label: string,
  purpose: string
): MechanismVisualSlot {
  return visual(id, label, purpose, "decoration");
}

function visual(
  id: string,
  label: string,
  purpose: string,
  role: MechanismVisualSlot["role"]
): MechanismVisualSlot {
  return {
    acceptedAssetTypes: ["decoration", "photo", "other"],
    id,
    label,
    provenanceRequirement: "any",
    purpose,
    required: false,
    role,
    type: "asset",
  };
}

function defaultSkin(
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismSkinDefinition {
  return {
    defaultSlots,
    id: "default",
    name: "默认皮肤",
  };
}

function namedSkin(
  id: string,
  name: string,
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismSkinDefinition {
  return {
    defaultSlots,
    id,
    name,
  };
}

function builtin(id: BuiltinMechanismAssetId): AssetSlotValue {
  return {
    asset: {
      ref: {
        id,
        source: "builtin",
      },
    },
    type: "asset",
  };
}
