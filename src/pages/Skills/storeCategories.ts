export interface StoreSkillItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  added?: boolean;
}

export interface StoreCategory {
  id: string;
  label: string;
  skills: StoreSkillItem[];
}

export const STORE_CATEGORIES: StoreCategory[] = [
  {
    id: 'featured',
    label: '精选',
    skills: [
      {
        id: 'visual-design',
        name: '视觉设计创作',
        description: '提供从设计理念构思到视觉稿输出的全流程支持，支持生成高质量海报、艺术品及 PDF 画册。',
        icon: '🎨',
      },
      {
        id: 'ai-text-polish',
        name: 'AI 文本润色',
        description: '精准改写和润色文章，深度优化结构与段落逻辑，生成高质量内容。',
        icon: '✨',
      },
      {
        id: 'knowledge-comic',
        name: '创作知识漫画',
        description: '将文本转化为教育漫画，支持多种画风与情绪表达，可进行分镜与素材拆解。',
        icon: '💡',
      },
      {
        id: 'github-cli',
        name: 'GitHub 命令行',
        description: '集成 GitHub CLI 核心功能，支持在对话框中直接管理 PR、追踪 Issue、搜索仓库，还可以代码审查、查询 API。',
        icon: '🐙',
      },
      {
        id: 'douyin-trend',
        name: '抖音热点跟踪',
        description: '实时获取并监控抖音热门趋势数据，捕捉创作灵感。',
        icon: '📈',
      },
      {
        id: 'ai-video',
        name: 'AI 视频生成',
        description: '文生视频、图生视频，快速产出动态内容。',
        icon: '🎬',
        added: true,
      },
    ],
  },
  {
    id: 'office',
    label: '通用办公',
    skills: [
      {
        id: 'doc-converter',
        name: '文档格式转换',
        description: '在不同文档格式间快速转换并保持排版一致。',
        icon: '📄',
      },
      {
        id: 'sheet-ai',
        name: '表格智能处理',
        description: '用自然语言操作 Excel 表格，生成公式、透视表与图表。',
        icon: '📊',
      },
      {
        id: 'ppt-master',
        name: 'PPT 大师',
        description: '用 AI 一键生成各种风格 PPT，告别模板审美疲劳。',
        icon: '📽️',
      },
      {
        id: 'email-assistant',
        name: '邮件助手',
        description: '撰写、润色、回复邮件，支持多语言商务场景。',
        icon: '✉️',
      },
    ],
  },
  {
    id: 'content',
    label: '内容创作',
    skills: [
      {
        id: 'wechat-creator',
        name: '公众号创作助手',
        description: '微信公众号文章创作，支持策划、配图和推送到草稿箱。',
        icon: '📝',
      },
      {
        id: 'video-script',
        name: '视频脚本生成',
        description: '基于主题生成口播脚本、分镜与封面建议。',
        icon: '🎬',
      },
      {
        id: 'comic-studio',
        name: '知识漫画工坊',
        description: '把长文、论文、白皮书一键转成可发布的知识漫画。',
        icon: '🖼️',
      },
      {
        id: 'ai-voice',
        name: 'AI 语音处理',
        description: '文字转语音、语音转文字，90+ 种声音可选，无需配置 API KEY。',
        icon: '🔊',
      },
    ],
  },
  {
    id: 'marketing',
    label: '自媒体营销',
    skills: [
      {
        id: 'douyin-trend-mkt',
        name: '抖音热点跟踪',
        description: '实时监控抖音热门话题与爆款视频，捕捉流量窗口。',
        icon: '📈',
      },
      {
        id: 'xhs-banger',
        name: '小红书爆款分析',
        description: '拆解小红书爆款笔记，提取标题、封面与结构模板。',
        icon: '🌸',
      },
      {
        id: 'weibo-trending',
        name: '微博热搜监控',
        description: '追踪微博热搜词与话题走向，输出选题建议。',
        icon: '🔥',
      },
      {
        id: 'oceanengine',
        name: '巨量千川数据分析',
        description: '查询巨量千川广告账户数据、计划报表、直播间表现、素材效果及实时监控信号。',
        icon: '📊',
      },
    ],
  },
  {
    id: 'ecommerce',
    label: '电商',
    skills: [
      {
        id: 'product-copy',
        name: '商品文案生成',
        description: '根据商品属性生成多平台、多风格的卖货文案。',
        icon: '🛍️',
      },
      {
        id: 'product-pick',
        name: '选品分析',
        description: '基于销量、评论、利润维度输出选品建议。',
        icon: '🎯',
      },
      {
        id: 'review-mining',
        name: '评价分析',
        description: '挖掘用户评价情感、痛点与高频关键词。',
        icon: '💬',
      },
      {
        id: 'competitor-watch',
        name: '竞品监控',
        description: '跟踪竞品价格、活动、库存变化并生成日报。',
        icon: '🔭',
      },
    ],
  },
  {
    id: 'finance',
    label: '财务股票',
    skills: [
      {
        id: 'stock-quote',
        name: '股价查询',
        description: '无需 API 密钥,即时获取股票最新报价。',
        icon: '💹',
      },
      {
        id: 'report-analysis',
        name: '财报分析',
        description: '解析上市公司财报,生成关键指标摘要与趋势图。',
        icon: '📑',
      },
      {
        id: 'industry-report',
        name: '行业研报',
        description: '聚合券商研报与行业数据,辅助投资判断。',
        icon: '📚',
      },
      {
        id: 'invest-notes',
        name: '投资笔记',
        description: '结构化记录交易逻辑、复盘与持仓变化。',
        icon: '🗒️',
      },
    ],
  },
  {
    id: 'tech',
    label: '技术开发',
    skills: [
      {
        id: 'github-cli-tech',
        name: 'GitHub 命令行',
        description: '集成 GitHub CLI 核心功能,支持 PR、Issue、仓库与 API 查询。',
        icon: '🐙',
      },
      {
        id: 'api-debug',
        name: 'API 调试助手',
        description: '构造请求、验证响应、生成调用示例与错误排查。',
        icon: '🧪',
      },
      {
        id: 'code-review',
        name: '代码审查',
        description: '逐文件审查 diff,标注潜在问题、性能与可读性建议。',
        icon: '🔍',
      },
      {
        id: 'db-query',
        name: '数据库查询',
        description: '自然语言生成 SQL 并解释执行计划,降低查询门槛。',
        icon: '🗄️',
      },
    ],
  },
  {
    id: 'academic',
    label: '学术教育',
    skills: [
      {
        id: 'literature',
        name: '文献综述',
        description: '检索并整理研究主题的核心文献与争议焦点。',
        icon: '📖',
      },
      {
        id: 'paper-polish',
        name: '论文润色',
        description: '针对英文学术论文优化语法、术语与表达。',
        icon: '🖊️',
      },
      {
        id: 'course-outline',
        name: '课程大纲',
        description: '根据主题与受众生成结构化课程大纲与练习。',
        icon: '🎓',
      },
      {
        id: 'study-plan',
        name: '学习计划',
        description: '根据目标与时间生成阶段性学习计划与里程碑。',
        icon: '🗓️',
      },
    ],
  },
  {
    id: 'lifestyle',
    label: '生活服务',
    skills: [
      {
        id: 'travel-plan',
        name: '出行规划',
        description: '基于时间、预算与偏好生成行程与本地推荐。',
        icon: '✈️',
      },
      {
        id: 'food-pick',
        name: '美食推荐',
        description: '根据口味、场景与位置推荐餐厅与菜谱。',
        icon: '🍜',
      },
      {
        id: 'health-helper',
        name: '健康助手',
        description: '整理日常作息、饮食与运动数据并给出建议。',
        icon: '💪',
      },
      {
        id: 'translator',
        name: '翻译助手',
        description: '多语言互译,支持术语库与场景化表达润色。',
        icon: '🌐',
      },
    ],
  },
  {
    id: 'legal',
    label: '法律',
    skills: [
      {
        id: 'contract-review',
        name: '合同审查',
        description: '识别合同条款风险点与可谈判空间,辅助审阅。',
        icon: '📜',
      },
      {
        id: 'legal-consult',
        name: '法律咨询',
        description: '针对常见法律问题提供结构化解答与行动建议。',
        icon: '⚖️',
      },
      {
        id: 'law-search',
        name: '法规检索',
        description: '快速检索法律法规与司法解释,提供出处与摘要。',
        icon: '🔎',
      },
      {
        id: 'case-analysis',
        name: '案件分析',
        description: '梳理案件事实、证据链与可能走向,辅助决策。',
        icon: '🧩',
      },
    ],
  },
];
