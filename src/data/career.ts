/**
 * Public career profile for /experience/ and the summary on /me/.
 * Source: the Chinese / English resumes supplied by Remy (updated 2026-12).
 * Deliberately excludes phone number, private email and street-level address:
 * this is the public web edition. Bold segments use **double asterisks**.
 */

export interface ExperienceHighlight {
  lead: string;
  text: string;
}

export interface ExperienceRole {
  id: string;
  log: string;
  period: string;
  periodEn: string;
  title: string;
  titleEn: string;
  summary: string;
  highlights: ExperienceHighlight[];
  tools: string[];
  honor?: string;
  current?: boolean;
  /** Compact copy for the /me/ snapshot. */
  glance: string;
  glanceTags: string[];
}

export interface ImpactMetric {
  value: string;
  suffix?: string;
  label: string;
  note: string;
  tone: 'lime' | 'cyan' | 'orange';
}

export const career = {
  name: 'Remy',
  chineseName: '张浩弟',
  title: '采购计划 · 供应商交付 · 流程改善与自动化',
  location: '中国 · 广州',
  company: '得而达水龙头（中国）有限公司',
  companyEn: 'Delta Faucet Company (China)',
  tenure: '2024.03 — 至今',
} as const;

export const impactMetrics: ImpactMetric[] = [
  {
    value: '97',
    suffix: '%',
    label: '综合按时出货率',
    note: '亚洲单品牌量产订单 · 3 个月 OTS',
    tone: 'lime',
  },
  {
    value: '−20',
    suffix: '天',
    label: '库存天数改善',
    note: 'DOS 从 174 降至 154 · 约 11.5%',
    tone: 'cyan',
  },
  {
    value: '99.74',
    suffix: '%',
    label: 'PPAP 准时批准率',
    note: '389 个 SKU · 卫浴 / 厨房 / 淋浴',
    tone: 'lime',
  },
  {
    value: '≈100',
    suffix: 'h / 年',
    label: '预计自动化节省工时',
    note: '取消评审 / 物料调拨 / 日报自动化',
    tone: 'orange',
  },
];

export const roles: ExperienceRole[] = [
  {
    id: 'assistant-buyer-planner',
    log: 'LOG_03',
    period: '2026.05 — 至今',
    periodEn: 'MAY 2026 — PRESENT',
    title: '助理采购计划员',
    titleEn: 'Assistant Buyer Planner',
    summary: '在量产采购、库存平衡与报表自动化之间，让每一周的供应节奏更稳定、更清晰。',
    current: true,
    highlights: [
      {
        lead: '量产采购与交付',
        text: '负责亚洲某供应商单品牌的量产采购订单，**周采购额约 30–40 万美元**；跟进交期、催交、加急发运及供货异常，**3 个月综合按时出货率（OTS）达 97%**。',
      },
      {
        lead: '库存与运营报表',
        text: '支持物料需求计划（MRP）、采购订单与工厂库存平衡管理，维护 **7 份日常运营报表**；基于 DOS 模拟分析并配合团队落实改善，**库存天数从 174 天降至 154 天**（减少 20 天，约 11.5%）。',
      },
      {
        lead: 'SAP 上线与业务整合',
        text: '在 **3 周内从零交付 6 份功能型报表**，覆盖采购订单、缺料与催交；完成源数据梳理、报表逻辑设计及持续优化，并搭建制造端重包装手工计划模型。',
      },
      {
        lead: '流程优化与自动化',
        text: '优化采购订单取消评审与物料调拨流程，编制调拨作业指导书并开发状态查询工具；自动化未结订单周报、冻结发票及日常报表，**预计每年节省约 100 小时**（取消评审 26、物料调拨 48、日报自动化 26）。',
      },
      {
        lead: '缺料管理与跨团队协作',
        text: '改进缺料报表和评审流程，编制作业指导书；使用 **Power Automate + SharePoint List** 跟踪处理状态至关闭，并协调美国采购计划团队共同使用。',
      },
    ],
    tools: ['SAP', 'MRP', 'Power Automate', 'SharePoint List'],
    glance: '在量产采购、库存平衡与报表自动化之间，让每周的供应节奏更稳定。',
    glanceTags: ['97% OTS', '−20 天 DOS', '≈100 h/年'],
  },
  {
    id: 'associate-project-buyer',
    log: 'LOG_02',
    period: '2025.04 — 2026.04',
    periodEn: 'APR 2025 — APR 2026',
    title: '项目采购专员',
    titleEn: 'Associate Project Buyer',
    summary: '面向卫浴、厨房与淋浴品类的新产品开发项目，从 PPAP 到首批订单，把项目节点推进到稳定交付。',
    highlights: [
      {
        lead: '新品项目与量产导入',
        text: '负责卫浴、厨房及淋浴品类的新产品开发项目，覆盖 **389 个 SKU**；生产件批准程序（PPAP）**准时批准率达 99.74%**。',
      },
      {
        lead: '首批订单履行',
        text: '跟进首批订单交付，**503 条订单明细准时出货率达 98.8%**，**564 条订单明细准时收货率达 96.45%**。',
      },
      {
        lead: '供应商审核与产能评估',
        text: '参与供应商现场审核与产能评估，对比物料清单与工艺路径清单，定位生产瓶颈并推动供应商调整生产计划。',
      },
      {
        lead: '自动化工具与数据看板',
        text: '使用 **VBA、Power Query 和 Power Automate** 开发自动化模板与里程碑提醒；整合订单、库存及采购数据搭建看板，**零差错安排 20 多次大货出运**。',
      },
    ],
    tools: ['VBA', 'Power Query', 'Power Automate'],
    honor: '公司流程改善奖',
    glance: '把新产品从开发推进到首批交付，也用自动化工具减少重复劳动。',
    glanceTags: ['99.74% PPAP', '20+ 次出运'],
  },
  {
    id: 'supply-chain-analyst-trainee',
    log: 'LOG_01',
    period: '2024.03 — 2025.03',
    periodEn: 'MAR 2024 — MAR 2025',
    title: '供应链分析培训生',
    titleEn: 'Supply Chain Analyst Trainee',
    summary: '用数据和流程理解供应链：从新品上市支持到海外订单履行，打下交期分析与标准化的基础。',
    highlights: [
      {
        lead: '新品上市支持',
        text: '支持卫浴新品从设计评审、首件评估、测试、试产到首批出货；使用 **Power BI** 建立 lead time 模型与 PPAP 指标，评估供应商交期，并以 **VBA** 自动化项目进度检查。',
      },
      {
        lead: 'B2B 订单履行与标准化',
        text: '跟进东南亚及印度市场 B2B 订单履行，编制订单管理标准作业程序（SOP）。',
      },
    ],
    tools: ['Power BI', 'VBA'],
    glance: '用数据看懂交期，把海外订单的履行经验写成可复用的标准。',
    glanceTags: ['Power BI', 'B2B · SOP'],
  },
];

export const education = {
  school: '广东工业大学',
  degree: '电子商务 · 本科',
  period: '2020.09 — 2024.06',
  gpa: '3.86',
  gpaScale: '/ 4.0',
  rank: '专业前 7.89%',
  honors: ['国家励志奖学金', '优秀学生奖学金（前 10%）', '优秀学生干部奖'],
};

export const skillGroups = [
  {
    code: 'A',
    title: '供应链',
    en: 'SUPPLY CHAIN',
    items: ['MRP', '物料计划', '库存管理', '缺料管理', '采购订单管理', '供应商催交', 'NPD / PPAP'],
  },
  {
    code: 'B',
    title: '数据与自动化',
    en: 'DATA & AUTOMATION',
    items: ['Power BI', 'Power Query', 'Excel VBA', 'SQL', 'Power Automate', 'SharePoint Lists'],
  },
  {
    code: 'C',
    title: '系统与语言',
    en: 'SYSTEMS & LANGUAGES',
    items: ['SAP', 'JDE', '金蝶', '普通话', '英语 CET-6：535'],
  },
];
