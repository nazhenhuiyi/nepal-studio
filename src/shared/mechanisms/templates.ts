import type {
  AssetCapability,
  AssetSlotValue,
  MechanismAssetSlot,
  MechanismSlotEditBounds,
  MechanismSkinDefinition,
  MechanismTemplate,
  MechanismTemplateId,
  MechanismTextSlot,
  MechanismVisualSlot,
} from "../types";
import type { AssetRecipeId } from "../asset-recipes";
import type { BuiltinMechanismAssetId } from "./builtin-assets";

type TextSlotInput = {
  id: string;
  label: string;
  purpose: string;
  required?: boolean;
  provenanceRequirement?: MechanismTextSlot["provenanceRequirement"];
};

type AssetSlotInput = {
  id: string;
  label: string;
  purpose: string;
  acceptedCapabilities?: AssetCapability[];
  editBounds?: MechanismSlotEditBounds;
  required?: boolean;
  minItems?: number;
  maxItems?: number;
  provenanceRequirement?: MechanismAssetSlot["provenanceRequirement"];
  recommendedRecipeIds?: AssetRecipeId[];
};

const contentRules = [
  "真实照片、票根、聊天截图和用户确认文字只能写入 content 槽位。",
  "不要把机关外观、背景、口袋、盒盖、边框或装饰贴纸写入 content 槽位。",
];

const skinRules = [
  "换装只修改 mechanism.skin.id 或 mechanism.skin.overrides。",
  "换装不得覆盖 mechanism.content 中的用户内容。",
];

export const mechanismTemplates: MechanismTemplate[] = [
  {
    id: "cover",
    name: "封面页",
    aiDescription: "整本记忆书的入口页，用封面图、书名和短句建立第一眼气质。",
    bestFor: ["入口", "对象", "整体语气"],
    directorGuidance: {
      pageRole: "整本书的入口和承诺，先交代这本书送给谁、是什么气质、为什么值得翻开。",
      interactionPromise: "点击后像打开一本被郑重放好的手作本，适合建立仪式感，不负责讲完整故事。",
      selectionHeuristic: "用于第一页或章节入口；需要书名、封面视觉和一句能定调的短句。",
      avoidWhen: "不要用来塞多张素材、长回忆或结尾总结；这些内容应该交给后续页面。",
    },
    aiEditingGuide: guide("用户需要封面、书名或入口仪式感时使用。", [
      "换封面图：修改 content.coverImage。",
      "改书名：修改 content.bookTitle。",
    ]),
    contentSlots: [
      contentAsset("coverImage", "封面图", "封面的主视觉素材。", { required: true }),
      text("bookTitle", "书名", "封面上最主要的书名。", { required: true }),
      text("subtitle", "副标题", "封面辅助短句。"),
      text("openingHint", "进入提示", "提示用户打开或进入记忆书。"),
    ],
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin(), namedSkin("birthday-handmade", "生日手作封面")],
    interactionMode: "click",
    animationPattern: "cover-open",
    difficulty: 1,
  },
  {
    id: "flip",
    name: "翻翻页",
    aiDescription: "用正反两面制造一个小揭晓，适合一句表面话和一句背后真心。",
    bestFor: ["聊天截图", "隐藏话", "表里对照"],
    directorGuidance: {
      pageRole: "制造正反两面的瞬间反差：表面一句话，翻开才看到另一层真心或证据。",
      interactionPromise: "点击翻开纸片，用户获得一个小揭晓，而不是阅读一段长内容。",
      selectionHeuristic: "适合单条聊天、玩笑转认真、照片正面和背后留言、前后对照。",
      avoidWhen: "如果内容需要连续展开、多素材收纳或完整信件，不要选翻翻页。",
    },
    aiEditingGuide: guide("用户想做正反面、小秘密或一句话揭晓时使用。", [
      "改正面：修改 content.frontContent。",
      "改背面：修改 content.backContent。",
    ]),
    contentSlots: [
      text("frontContent", "正面内容", "翻开前看到的正面文字。", { required: true }),
      text("backContent", "背面内容", "翻开后看到的背面文字。", { required: true }),
      text("flipHint", "翻开提示", "提示用户点击翻面。"),
    ],
    skinSlots: [],
    decorationSlots: [],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "flip-card",
    difficulty: 1,
  },
  {
    id: "envelope",
    name: "信封页",
    aiDescription: "把较完整、较正式的一段话收进信封，形成慢打开的仪式感。",
    bestFor: ["长信", "祝福", "正式表达"],
    directorGuidance: {
      pageRole: "承载不适合直接摊开的正式表达，把长一点、重一点的话收进信封。",
      interactionPromise: "点击打开信封后读到一封完整的信，节奏比翻翻页更慢、更郑重。",
      selectionHeuristic: "适合用户原文、祝福、感谢、道歉、毕业信或必须保持完整语气的文本。",
      avoidWhen: "不要用 AI 编私人信；没有用户原文或明确确认时，只能先提示缺信件正文。",
    },
    aiEditingGuide: guide("用户提供完整信件、祝福或正式表达时使用。", [
      "改信封标签：修改 content.envelopeLabel。",
      "改信件正文：修改 content.letterBody。",
      "换封口装饰：修改 skin.overrides.sealDecoration。",
    ]),
    contentSlots: [
      text("envelopeLabel", "信封标签", "信封外面的收件或主题标签。", { required: true }),
      text("letterTitle", "信件标题", "信件展开后的标题。", { required: true }),
      text("letterBody", "信件正文", "用户原文或已确认的完整信件正文。", {
        required: true,
        provenanceRequirement: "user",
      }),
    ],
    skinSlots: [],
    decorationSlots: [
      decoration("sealDecoration", "封口装饰", "信封封口处的贴纸或印章装饰。"),
    ],
    skins: [defaultSkin()],
    interactionMode: "click",
    animationPattern: "envelope-open",
    difficulty: 2,
  },
  {
    id: "pocket",
    name: "口袋页",
    aiDescription: "把多张照片、票根或碎片记忆收进一个可抽取口袋。",
    bestFor: ["照片组", "票据", "截图", "碎片记忆"],
    directorGuidance: {
      pageRole: "把一组零散证据收纳成一个可抽取的小口袋，强调收藏感和翻找感。",
      interactionPromise: "点击后从口袋里抽出卡片或素材，像把票根、照片、小纸条拿出来看。",
      selectionHeuristic: "适合 2-5 个同一主题的碎片素材；素材之间可以松散相关，不必形成严格时间线。",
      avoidWhen: "如果素材讲的是清楚的连续过程，应优先选风琴；如果只有一条隐藏话，应选翻翻或光照。",
    },
    aiEditingGuide: guide("用户有多张素材想收纳、抽取、翻看时使用。", [
      "换口袋里的照片：修改 content.pocketItems。",
      "调整卡片顺序：重排 content.pocketItems.assets。",
      "换口袋样式：修改 skin.id 或 skin.overrides.pocketFront。",
    ]),
    contentSlots: [
      contentAssetGroup("pocketItems", "口袋里的小卡片", "放进口袋里的真实素材或由真实素材派生的小卡片，顺序就是卡片抽出顺序。", {
        acceptedCapabilities: [
          "photo-card",
          "stamp",
          "transparent-cutout",
          "original-photo",
        ],
        editBounds: slotEditBounds({
          height: 448,
          width: 352,
          x: 184,
          y: 374,
        }),
        maxItems: 5,
        minItems: 1,
        recommendedRecipeIds: [
          "photo-vintage-card",
          "object-stamp-card",
          "ticket-scrapbook-card",
        ],
      }),
      text("pocketLabel", "口袋标签", "口袋正面的短标签，例如地点、日期或事件名。"),
      text("cardNote", "抽出卡片文字", "抽出卡片后显示的一句话。"),
      text("pocketHint", "抽卡提示", "提示用户点击或抽出口袋卡片。"),
    ],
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
    aiDescription: "把一段连续经历展开成几个折面，适合有顺序的素材组。",
    bestFor: ["连续记忆", "旅行片段", "关系时间线", "照片组"],
    directorGuidance: {
      pageRole: "把一段连续经历展开成几个折面，强调时间推进、路线推进或关系变化。",
      interactionPromise: "拖动展开纸带，用户按顺序看到一组片段，最后一折可以留下回望。",
      selectionHeuristic: "适合 3-5 个有先后顺序的素材，例如一次旅行、一次毕业流程、一段关系节点。",
      avoidWhen: "素材只是杂物收藏而非连续过程时不要用；缺少顺序线索时先追问时间或阶段。",
    },
    aiEditingGuide: guide("用户有一组有先后关系的照片、票根或片段时使用。", [
      "换风琴素材：修改 content.accordionItems。",
      "改每折短句：修改 content.foldCaptions。",
      "换风琴皮肤：修改 skin.id。",
      "换背景纸：修改 skin.overrides.backgroundAsset。",
    ]),
    contentSlots: [
      contentAssetGroup("accordionItems", "风琴素材组", "按展开顺序展示的一组真实素材。", {
        maxItems: 5,
        minItems: 2,
      }),
      text("foldCaptions", "每折短句", "每一折上使用的短句，可以用换行分隔。"),
      text("closingNote", "最后一折隐藏话", "风琴末尾的收束短句。"),
      text("pullHint", "展开提示", "提示用户拖动展开风琴。"),
    ],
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
    name: "礼盒抽拉页",
    aiDescription: "通过抽拉制造一个礼物或角色出现的惊喜瞬间。",
    bestFor: ["惊喜", "隐藏角色", "礼物"],
    directorGuidance: {
      pageRole: "制造一个被拉出来的惊喜，像从礼盒里抽出角色、礼物或一句突然出现的话。",
      interactionPromise: "拖动抽拉后隐藏卡片出现，重点是惊喜出现的一刻。",
      selectionHeuristic: "适合生日、礼物、应援、小角色登场、表面普通但拉出后变可爱的内容。",
      avoidWhen: "不适合严肃长文、连续时间线或需要细看真实照片的页面。",
    },
    aiEditingGuide: guide("用户想要礼物感、隐藏卡片或惊喜出现时使用。", [
      "换隐藏卡片：修改 content.pullCard。",
      "改卡片文字：修改 content.pullCardText。",
      "换礼盒外观：修改 skin.id 或 skin.overrides.giftPocket。",
    ]),
    contentSlots: [
      text("pullHint", "抽拉提示", "提示用户拖动抽拉机关。"),
      contentAsset("pullCard", "拉出后出现的角色", "被抽出来的真实内容素材、角色纸偶或剪纸卡片。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
          "photo-card",
        ],
        editBounds: slotEditBounds({
          height: 214,
          width: 154,
          x: 284,
          y: 110,
        }),
        recommendedRecipeIds: [
          "portrait-paper-doll",
          "portrait-paper-cut",
          "portrait-cute-character",
        ],
      }),
      text("pullCardText", "卡片竖排文字", "隐藏卡片上显示的竖排短句。"),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "礼盒页背景纸。"),
      skin("giftPocket", "礼盒口袋", "礼盒口袋外观。"),
      skin("guideStrip", "顶部盒盖", "抽拉导轨或盒盖外观。"),
    ],
    decorationSlots: [
      decoration("ribbonBow", "蓝色蝴蝶结", "礼盒上的蝴蝶结装饰。"),
    ],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("gift-box-paper-page"),
        giftPocket: builtin("gift-pocket"),
        guideStrip: builtin("gift-guide-strip"),
        ribbonBow: builtin("gift-ribbon-bow"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "fortune-draw",
    name: "抽签页",
    aiDescription: "把短祝福变成一次抽签仪式，拖出签文才看到答案。",
    bestFor: ["好运签", "祝福", "仪式感"],
    directorGuidance: {
      pageRole: "把祝福变成一次抽签仪式，让一句话以运势、签文或今日提示的形式出现。",
      interactionPromise: "拖出木签后才读到签文，体验像收到一个轻巧的好运预言。",
      selectionHeuristic: "适合短祝福、好运、鼓励、生日愿望、阶段开始前的仪式感。",
      avoidWhen: "不要承载真实事件叙述或多素材回顾；签文必须短，不能像普通正文段落。",
    },
    aiEditingGuide: guide("用户要好运、祝福、签文或仪式感短句时使用。", [
      "改签文：修改 content.fortuneText。",
      "改抽签提示：修改 content.drawHint。",
      "换签盒外观：修改 skin.id 或 skin.overrides.fortuneBoxFront。",
    ]),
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
    aiDescription: "让一张关键照片成为记忆锚点，点击洗出相片并可翻看背面留言。",
    bestFor: ["照片", "毕业瞬间", "背面留言"],
    directorGuidance: {
      pageRole: "让一张关键照片成为记忆锚点，并保留背面留言或日期感。",
      interactionPromise: "点击像按下快门或翻看拍立得，重点是某一个瞬间被保存。",
      selectionHeuristic: "适合单张强照片、毕业瞬间、一次合照、一个必须被定格的场景。",
      avoidWhen: "不适合没有照片的纯文字页，也不适合多张素材平均分配的收纳页。",
    },
    aiEditingGuide: guide("用户有一张关键照片或想要定格瞬间时使用。", [
      "换照片：修改 content.photoAsset。",
      "改照片短句：修改 content.photoCaption。",
      "换背景纸：修改 skin.overrides.backgroundAsset。",
    ]),
    contentSlots: [
      contentAsset("photoAsset", "拍立得照片", "拍立得相纸中展示的真实照片。", { required: true }),
      text("photoCaption", "照片短句", "相纸正面的短句。", { required: true }),
      text("dateLabel", "日期标签", "相纸上的日期或地点标签。"),
      text("backNote", "背面隐藏话", "翻到背面后看到的短留言。"),
      text("shutterHint", "快门提示", "提示用户点击快门。"),
    ],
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
    aiDescription: "把一句短祝福或秘密纸条装进胶囊，拉下拉杆后掉出惊喜。",
    bestFor: ["随机惊喜", "短祝福", "小纸条", "可爱仪式"],
    directorGuidance: {
      pageRole: "把一句轻巧的短句做成胶囊惊喜，像从旧式扭蛋机里抽到一张只给对方的小纸条。",
      interactionPromise: "拖下拉杆后胶囊落到出货口并展开短句，重点是从机器里掉出惊喜的瞬间。",
      selectionHeuristic: "适合短祝福、暗号、鼓励、生日小惊喜、章节间轻松转场或一句不适合直接摊开的可爱话。",
      avoidWhen: "不要用于长文、真实素材回顾、照片展示或连续叙事；如果内容是完整信件、素材组或关键照片，应选对应机关。",
    },
    aiEditingGuide: guide("用户想要扭蛋、抽中惊喜、短祝福或小纸条时使用。", [
      "改胶囊短句：修改 content.capsuleText。",
      "改机器标签：修改 content.machineLabel。",
      "改拉杆提示：修改 content.pullHint。",
      "换扭蛋机外观：修改 skin.id 或 skin.overrides.machineBody。",
    ]),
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
    aiDescription: "把一句短句、日期或奖品文案藏在银色涂层下，拖动刮开后逐步揭晓。",
    bestFor: ["隐藏短句", "日期", "奖品", "即时揭晓"],
    directorGuidance: {
      pageRole: "把一句很想让对方亲手发现的话做成刮刮卡，强调亲自揭开的触感和小奖品感。",
      interactionPromise: "用户拖动刮开涂层，随着刮痕增加，下面的短句、日期和奖品文案自然露出。",
      selectionHeuristic: "适合短句、日期、暗号、今日奖励、愿望券或一张页面内的明确揭晓。",
      avoidWhen: "不要用于长文、照片组或连续叙事；如果内容需要随机停靠或多结果，应选幸运转盘。",
    },
    aiEditingGuide: guide("用户想要刮开奖励、隐藏短句、日期或愿望券时使用。", [
      "改隐藏短句：修改 content.hiddenText。",
      "改奖品文案：修改 content.prizeText。",
      "改日期：修改 content.dateLabel。",
      "换涂层质感：修改 skin.id 或 skin.overrides.coatingTexture。",
    ]),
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
    aiDescription: "让几个短选项围成转盘，点击或拖动后加速、减速、停针并弹出结果纸条。",
    bestFor: ["随机感", "多短句", "奖励", "选择"],
    directorGuidance: {
      pageRole: "把几个轻巧结果做成一次有重量的抽奖，停针后给出一句最终纸条。",
      interactionPromise: "点击或拖动转盘后先蓄力加速，再自然减速停在指针下，最后弹出结果纸条。",
      selectionHeuristic: "适合 3-8 个短选项、今日奖励、约定暗号、纪念日小任务或需要随机感的一句结果。",
      avoidWhen: "不要承载长文或真实素材；只有一个隐藏内容且需要手动揭开时，应选刮刮卡。",
    },
    aiEditingGuide: guide("用户想要转盘抽奖、多选项随机感或最终结果纸条时使用。", [
      "改转盘选项：修改 content.wheelOptions，用换行分隔。",
      "改中奖纸条：修改 content.resultText。",
      "改标题或提示：修改 content.wheelTitle / content.spinHint。",
      "换转盘纸面：修改 skin.id 或 skin.overrides.wheelTexture。",
    ]),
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
    aiDescription:
      "点击后让小角色伸出长手臂给页面点赞，适合轻快肯定、鼓励和被偏爱的瞬间。",
    bestFor: ["鼓励", "应援", "轻快肯定", "可爱回应"],
    directorGuidance: {
      pageRole:
        "把一个想被肯定的小瞬间做成亲手点赞：先看到等待被点亮的画面，点击后角色伸手送出赞和回应。",
      interactionPromise:
        "点击页面后长手臂伸出，点赞标记弹起，页面从等待变成被认真肯定的状态。",
      selectionHeuristic:
        "适合夸奖、应援、考试/演出/作品被认可、朋友间的轻松鼓励，或把一句短回应做成可爱的仪式。",
      avoidWhen:
        "不要承载长信、连续时间线或多张真实素材；如果重点是随机结果，应选幸运转盘。",
    },
    aiEditingGuide: guide("用户想要点赞、鼓励、应援或轻快肯定时使用。", [
      "改点赞前短句：修改 content.likePrompt。",
      "改点赞回应：修改 content.likeResponse。",
      "改标题或提示：修改 content.likeTitle / content.likeHint。",
    ]),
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
    id: "calendar-tear",
    name: "日历撕页",
    aiDescription: "把某一天做成可撕下的日历页，撕开后露出隐藏留言或照片。",
    bestFor: ["纪念日", "日期", "隐藏留言", "照片揭晓"],
    directorGuidance: {
      pageRole: "把一个具体日期变成被认真保存的瞬间，用户撕下这一天才看见背后真正想说的话。",
      interactionPromise: "点击或拖动日历页右下角，纸角翘起、页面撕落，背后留言或照片逐步露出。",
      selectionHeuristic: "适合纪念日、生日、5.20、毕业日、第一次见面等一个日期承载强情绪的页面。",
      avoidWhen: "不要用于长信、多素材回顾或随机结果；如果没有明确日期，先不要选择这个机关。",
    },
    aiEditingGuide: guide("用户想突出某一天、纪念日或撕开日期看到秘密时使用。", [
      "改日期：修改 content.dateLabel。",
      "改隐藏留言：修改 content.revealText。",
      "换隐藏照片：修改 content.revealPhoto。",
      "换日历外观：修改 skin.id 或 skin.overrides.calendarPaper。",
    ]),
    contentSlots: [
      text("dateLabel", "日历日期", "日历页正面突出展示的日期，例如 5.20。", {
        required: true,
      }),
      text("revealText", "隐藏留言", "撕下日期后露出的短留言。", {
        required: true,
      }),
      contentAsset("revealPhoto", "隐藏照片", "撕下日历后可选露出的照片或素材。"),
      text("tearHint", "撕页提示", "提示用户点击或拖动撕下日期。"),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "日历撕页的背景纸。"),
      skin("calendarPaper", "日历纸面", "可被撕下的日历纸页纹理。"),
      skin("bindingStrip", "顶部装订条", "日历顶部的装订条或夹条。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("calendar-tear-paper-page"),
        bindingStrip: builtin("calendar-tear-binding-strip"),
        calendarPaper: builtin("calendar-tear-calendar-paper"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "love-letter-mailbox",
    name: "信箱情书",
    aiDescription: "把一封短情书藏进复古信箱，点击后取出信封并展开信纸。",
    bestFor: ["短情书", "温柔告白", "纪念日", "慢揭晓"],
    directorGuidance: {
      pageRole: "把几行想郑重递出的短情书藏进信箱，让阅读像收到一封被投递来的信。",
      interactionPromise: "点击或轻拖后，小旗抬起、门板打开、信封滑出，最后信纸展开读到短情书。",
      selectionHeuristic: "适合 2-4 行短情书、纪念日告白、感谢、温柔收束或章节间情绪转场。",
      avoidWhen: "不要承载照片、票根、多封随机信或很长的正式信；长信优先选信封页。",
    },
    aiEditingGuide: guide("用户想做信箱、情书、收信或温柔告白时使用。", [
      "改信纸标题：修改 content.letterTitle。",
      "改情书正文：修改 content.letterBody。",
      "改信箱标签：修改 content.mailboxLabel。",
      "换信箱外观：修改 skin.id 或 skin.overrides.mailboxBody。",
    ]),
    contentSlots: [
      text("mailboxLabel", "信箱标签", "信箱上的短标签或主题名。"),
      text("openHint", "开信提示", "提示用户点开信箱。"),
      text("letterTitle", "信纸标题", "信纸展开后的标题。"),
      text("letterBody", "情书正文", "信纸展开后阅读的短情书正文。", {
        required: true,
      }),
      text("signature", "落款", "信纸末尾的落款。"),
    ],
    skinSlots: [
      skin("backgroundAsset", "纸页背景", "信箱情书页背景纸。"),
      skin("mailboxBody", "信箱主体", "可打开门板后保留在舞台上的信箱主体。"),
      skin("mailboxDoor", "信箱门板", "打开时滑开或轻旋的前门板。"),
      skin("mailboxFlag", "信箱小旗", "触发时抬起的小旗。"),
      skin("envelopeBack", "信封后片", "信封结构后片。"),
      skin("envelopeFlap", "信封封口", "信封打开时翻开的三角封口。"),
      skin("envelopeFront", "信封前片", "信封结构前片。"),
      skin("letterPaper", "展开信纸", "承载短情书的展开信纸。"),
    ],
    decorationSlots: [],
    skins: [
      defaultSkin({
        backgroundAsset: builtin("love-letter-mailbox-paper-page"),
        envelopeBack: builtin("love-letter-mailbox-envelope-back"),
        envelopeFlap: builtin("love-letter-mailbox-envelope-flap"),
        envelopeFront: builtin("love-letter-mailbox-envelope-front"),
        letterPaper: builtin("love-letter-mailbox-letter-paper"),
        mailboxBody: builtin("love-letter-mailbox-body"),
        mailboxDoor: builtin("love-letter-mailbox-door"),
        mailboxFlag: builtin("love-letter-mailbox-flag"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "wish-bottle",
    name: "许愿瓶",
    aiDescription: "把一句愿望藏进玻璃瓶，打开瓶塞后纸卷飘出并展开。",
    bestFor: ["愿望", "梦幻揭晓", "短留言", "照片小惊喜"],
    directorGuidance: {
      pageRole: "把一句柔软的愿望或祝福装进瓶子里，让它像被放出来一样慢慢展开。",
      interactionPromise: "点击瓶身或向上拖瓶塞，瓶塞弹开，纸卷从瓶口飘出并展开成留言。",
      selectionHeuristic: "适合许愿、祝福、纪念日小秘密、梦幻转场或一句不适合直接放在页面上的轻柔话。",
      avoidWhen: "不要承载长信、连续时间线或大量照片；如果内容是正式信件，应选信封或信箱。",
    },
    aiEditingGuide: guide("用户想要许愿、瓶中信、纸卷飘出或梦幻揭晓时使用。", [
      "改愿望文字：修改 content.wishText。",
      "换愿望照片：修改 content.wishPhoto。",
      "改瓶身标签：修改 content.bottleLabel。",
      "换玻璃瓶外观：修改 skin.id 或 skin.overrides.bottleFront。",
    ]),
    contentSlots: [
      text("wishText", "愿望文字", "纸卷展开后展示的短愿望或祝福。", {
        required: true,
      }),
      contentAsset("wishPhoto", "愿望照片", "纸卷展开时可选夹带的照片或素材。"),
      text("bottleLabel", "瓶身标签", "玻璃瓶上的短标签或主题名。"),
      text("openHint", "开瓶提示", "提示用户点击瓶身或拖动瓶塞。"),
      text("signature", "纸卷落款", "愿望纸卷末尾的落款。"),
    ],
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
    aiDescription: "用手绘蛋糕和蜡烛承载生日祝福，点击后点亮蜡烛并揭晓短句。",
    bestFor: ["生日", "祝福", "仪式感", "点亮"],
    directorGuidance: {
      pageRole: "把生日祝福变成一个具体的点蜡烛动作，让祝福不是普通文字，而是被认真点亮的一刻。",
      interactionPromise: "点击蛋糕或蜡烛后火焰亮起，祝福短句出现，像完成一个小小生日仪式。",
      selectionHeuristic: "适合生日书中段或收束前的祝福页；需要一句短祝福，不承载长信或多素材回顾。",
      avoidWhen: "不要用于非生日场景；如果需要展示真实照片，应选拍立得、口袋或风琴。",
    },
    aiEditingGuide: guide("用户要生日蛋糕、点蜡烛或生日祝福仪式时使用。", [
      "改蛋糕标题：修改 content.cakeTitle。",
      "改祝福短句：修改 content.wishText。",
      "改点击提示：修改 content.cakeHint。",
      "换蛋糕外观：修改 skin.id 或 skin.overrides.cakeBase。",
    ]),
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
    aiDescription: "把一张想看见的图片藏在窗后，点击打开后显露。",
    bestFor: ["隐藏风景", "想念", "毕业分别", "看见对方"],
    directorGuidance: {
      pageRole: "把一个想看见的画面藏在窗后，强调距离、等待和打开后的看见。",
      interactionPromise: "点击打开窗扇后露出里面的风景、照片或一句在窗内的话。",
      selectionHeuristic: "适合分别、想念、远方风景、宿舍窗外、某个被藏起来的地点或画面。",
      avoidWhen: "如果揭晓的是文字秘密而不是画面，优先考虑光照或翻翻页。",
    },
    aiEditingGuide: guide("用户想把照片、风景或地点藏在窗后时使用。", [
      "换窗内图片：修改 content.windowImage。",
      "改窗扇文字：修改 content.leftDoorText 或 content.rightDoorText。",
      "换窗户外观：修改 skin.id 或 skin.overrides.windowFrame。",
    ]),
    contentSlots: [
      contentAsset("windowImage", "窗后画面", "窗户打开后露出的真实图片或由真实图片派生的纸剧场场景。", {
        acceptedCapabilities: [
          "background-scene",
          "comic-panel",
          "photo-card",
          "original-photo",
        ],
        editBounds: slotEditBounds({
          height: 354,
          width: 354,
          x: 184,
          y: 318,
        }),
        recommendedRecipeIds: ["photo-window-scene"],
        required: true,
      }),
      text("windowTitle", "窗上标题", "窗框上方的短标题。"),
      text("leftDoorText", "左窗扇文字", "左窗扇上的短字。"),
      text("rightDoorText", "右窗扇文字", "右窗扇上的短字。"),
      text("insideNote", "窗内短句", "打开窗后配合图片出现的短句。"),
      text("openHint", "开窗提示", "提示用户点击打开窗。"),
    ],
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
    aiDescription: "通过拖动光照区域揭示隐藏文字，适合秘密和慢慢发现。",
    bestFor: ["隐藏短句", "普通日子", "慢慢发现"],
    directorGuidance: {
      pageRole: "让一句隐秘的话通过光慢慢显现，表达平常表面下藏着的情绪。",
      interactionPromise: "拖动光照区域才看见隐藏文字，用户需要主动寻找。",
      selectionHeuristic: "适合秘密、迟到的告白、只有认真看才发现的小心意、普通照片里的隐藏情绪。",
      avoidWhen: "不要用于长文或多段信息；如果只是正反两面揭晓，翻翻页更直接。",
    },
    aiEditingGuide: guide("用户想让一张图片或一句话被光慢慢揭示时使用。", [
      "换背景素材：修改 content.backgroundAsset。",
      "改明面短句：修改 content.darkLayerText。",
      "改隐藏文字：修改 content.revealText。",
    ]),
    contentSlots: [
      contentAsset("backgroundAsset", "背景素材", "被光照揭示的真实背景素材。", { required: true }),
      text("darkLayerText", "明面短句", "未照亮时可见的明面文字。", { required: true }),
      text("revealText", "光照显露文字", "拖动光照后露出的隐藏文字。", { required: true }),
      text("revealHint", "交互提示", "提示用户拖动光。"),
    ],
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
    aiDescription: "点击播放后用老式放映机把照片和短句投到幕布上，适合氛围强的回忆片段。",
    bestFor: ["照片", "短句", "电影感", "氛围揭示"],
    directorGuidance: {
      pageRole: "把一张照片和几句隐秘短句做成一段旧电影，强调空间被点亮后的仪式感。",
      interactionPromise: "点击播放键后胶片盘转动、光束打到幕布上，照片和字幕像旧胶片一样出现。",
      selectionHeuristic: "适合一张有情绪重量的照片，配 2-5 句短句、旁白、未说出口的话或地点记忆。",
      avoidWhen: "不要承载长文或大量照片序列；如果需要多素材回看，应选口袋、风琴或定格烟花。",
    },
    aiEditingGuide: guide("用户想要电影感、照片投影、氛围播放或旧胶片短句时使用。", [
      "换幕布照片：修改 content.projectedPhoto。",
      "改投影短句：修改 content.filmLines，使用换行分隔多帧字幕。",
      "改播放提示：修改 content.playHint。",
    ]),
    contentSlots: [
      contentAsset("projectedPhoto", "幕布照片", "播放后投影在幕布上的真实照片或素材。", {
        required: true,
      }),
      text("filmLines", "胶片短句", "播放时逐帧出现的短句，使用换行分隔。", {
        required: true,
      }),
      text("playHint", "播放提示", "提示用户点击播放键。"),
    ],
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
    aiDescription: "把一首共同旋律做成可点击琴键和飘出音符的互动页。",
    bestFor: ["纯音乐", "童年旋律", "音符飘散", "可弹奏互动"],
    directorGuidance: {
      pageRole: "把一段共同旋律或童年记忆变成可弹奏的互动，不以图片叙事为主。",
      interactionPromise: "点击琴键或播放旋律，音符飘出，体验是听见而不是翻看。",
      selectionHeuristic: "适合明确歌曲、童年旋律、音乐课、应援曲、某首你们都知道的旋律。",
      avoidWhen: "没有歌曲线索时不要硬用；照片、信件和素材组应交给其他机关。",
    },
    aiEditingGuide: guide("用户提到歌曲、旋律或可弹奏互动时使用。", [
      "改曲名：修改 content.songTitle。",
      "改旋律短句：修改 content.captionText。",
      "换曲目设置：修改 mechanism.settings.songId。",
    ]),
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
    aiDescription:
      "用深夜星空、柔和纸质蒙层和前景两个人物剪纸做成立体书式的安静陪伴页。",
    bestFor: ["夜晚", "两人", "陪伴", "结尾前停顿"],
    directorGuidance: {
      pageRole:
        "把关系里的安静陪伴做成立体书场景：两个人坐在前景，看向更深处的星空。",
      interactionPromise:
        "默认星星轻轻闪烁，点击后出现一小段流星雨，像把夜空短暂点亮。",
      selectionHeuristic:
        "适合结尾前的情绪停顿、两个人一起看夜色、从热闹收回到安静的陪伴。",
      avoidWhen:
        "不要承载真实证据展示、长文或多素材回顾；如果重点是照片本身，应选拍立得、开窗或放映机。",
    },
    aiEditingGuide: guide("用户想要夜空、两个人、安静陪伴或立体书氛围时使用。", [
      "换星空背景：修改 content.skyImage。",
      "换左侧人物：修改 content.leftCharacter。",
      "换右侧人物：修改 content.rightCharacter。",
      "改标题或短句：修改 content.sceneTitle / content.captionText。",
      "换纸质蒙层外观：修改 skin.overrides.windowFrame。",
    ]),
    contentSlots: [
      contentAsset("skyImage", "星空背景", "隧道书最里面的星空、夜景或风格化场景。", {
        acceptedCapabilities: [
          "background-scene",
          "comic-panel",
          "original-photo",
        ],
        editBounds: slotEditBounds({
          height: 552,
          width: 456,
          x: 132,
          y: 158,
        }),
        recommendedRecipeIds: ["photo-window-scene"],
      }),
      contentAsset("leftCharacter", "左侧剪纸人物", "前景左侧可替换的人物纸偶或剪纸角色。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
        ],
        editBounds: slotEditBounds({
          height: 232,
          rotation: -2,
          width: 190,
          x: 150,
          y: 542,
        }),
        recommendedRecipeIds: [
          "portrait-paper-doll",
          "portrait-paper-cut",
          "portrait-cute-character",
        ],
      }),
      contentAsset("rightCharacter", "右侧剪纸人物", "前景右侧可替换的人物纸偶或剪纸角色。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
        ],
        editBounds: slotEditBounds({
          height: 242,
          rotation: 2,
          width: 192,
          x: 386,
          y: 534,
        }),
        recommendedRecipeIds: [
          "portrait-paper-doll",
          "portrait-paper-cut",
          "portrait-cute-character",
        ],
      }),
      text("sceneTitle", "星空标题", "夜空前方或页面上方的短标题。"),
      text("captionText", "星空短句", "页面的主要情绪短句。"),
      text("meteorHint", "流星提示", "提示用户点击夜空触发流星雨。"),
    ],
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
    aiDescription: "作为呼吸页或情绪停顿页，用少量文字和静态视觉留白。",
    bestFor: ["短句", "情绪", "留白", "手帐"],
    directorGuidance: {
      pageRole: "作为呼吸页或情绪停顿页，用少量文字和插画留白承接前后节奏。",
      interactionPromise: "没有机关动作，价值在安静停顿、视觉气质和一句话的落点。",
      selectionHeuristic: "适合章节间隔、情绪余韵、没有足够素材但需要节奏停顿的短句页。",
      avoidWhen: "不要把它当万能占位；如果有明确可互动的揭晓、收纳、时间推进，应选对应机关。",
    },
    aiEditingGuide: guide("用户需要安静停顿、短句或章节呼吸页时使用。", [
      "改醒目短句：修改 content.headline。",
      "改正文：修改 content.body。",
      "换静态插画：修改 mechanism.settings.emotionStaticVariant。",
    ]),
    contentSlots: [
      text("headline", "醒目短句", "静态页最醒目的短句。"),
      text("body", "情绪正文", "静态页正文或情绪说明。"),
      text("tinyNote", "角落小字", "角落里的补充小字。"),
    ],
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
    aiDescription: "把一组回顾素材做成纸片烟花，适合作为章节或整本书的完成仪式。",
    bestFor: ["阶段总结", "机关回看", "完成仪式"],
    directorGuidance: {
      pageRole: "作为阶段或整本书的完成仪式，把前面出现过的素材定格成庆祝性的总结。",
      interactionPromise: "拖动点燃后纸片烟花展开，最后停在完成章或总结句上。",
      selectionHeuristic: "适合结尾页、章节收束、回看已经完成的几个机关或素材组。",
      avoidWhen: "不适合作为早期普通内容页；没有可回看的素材组时先不要使用。",
    },
    aiEditingGuide: guide("用户需要结尾、阶段总结或回看多个素材时使用。", [
      "换烟花总结素材：修改 content.summaryItems。",
      "改完成章文字：修改 content.finalSealText。",
      "换烟花页外观：修改 skin.id 或 skin.overrides.finalSeal。",
    ]),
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
    aiRules: [
      "只写和页面叙事直接相关的文字。",
      "用户要求改这段文字时，只修改这个 content 槽位。",
    ],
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
    acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: options.acceptedCapabilities,
    aiRules: [
      "优先绑定用户真实素材或用户确认过的素材。",
      "不要把背景、皮肤零件或装饰贴纸绑定到此槽位。",
    ],
    editBounds: options.editBounds,
    id,
    label,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    recommendedRecipeIds: options.recommendedRecipeIds,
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
    aiRules: [
      "数组顺序就是页面展示或互动出现的顺序。",
      "只放真实内容素材，不放皮肤、背景或装饰零件。",
    ],
    editBounds: options.editBounds,
    id,
    label,
    maxItems: options.maxItems,
    minItems: options.minItems,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    recommendedRecipeIds: options.recommendedRecipeIds,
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
    aiRules: [
      "只影响机关外观，不得替换用户真实内容。",
      "用户只要求换装或换视觉零件时，修改 skin.id 或 skin.overrides。",
    ],
    id,
    label,
    provenanceRequirement: "any",
    purpose,
    required: false,
    role,
    type: "asset",
  };
}

function guide(
  whenToUse: string,
  commonEdits: string[]
): MechanismTemplate["aiEditingGuide"] {
  return {
    commonEdits,
    contentRules,
    skinRules,
    whenToUse,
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

function slotEditBounds(
  bounds: Omit<MechanismSlotEditBounds, "rotation"> & { rotation?: number }
): MechanismSlotEditBounds {
  return {
    ...bounds,
    rotation: bounds.rotation ?? 0,
  };
}
