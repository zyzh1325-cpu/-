/**
 * أدوات التعريب والتطبيع النصي لمنصة مسار.
 * لا تُنشئ أي بيانات غير موجودة في الإعلان الأصلي؛ الترجمة هنا للعناوين
 * والمصطلحات، أما نص الوصف الكامل فيُعرض من المصدر مع ملخص عربي للحقول الحقيقية.
 */

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeArabic(input) {
  return String(input ?? "")
    .toLowerCase()
    .replace(TASHKEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function cleanHtml(html) {
  return String(html ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function excerpt(text, max = 320) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/* ------------------------------ المدينة والمكان ------------------------------ */

const CITY_NAMES = {
  riyadh: "الرياض",
  "الرياض": "الرياض",
  jeddah: "جدة",
  "جدة": "جدة",
  jeddah: "جدة",
  dammam: "الدمام",
  "الدمام": "الدمام",
  khobar: "الخبر",
  "الخبر": "الخبر",
  dhahran: "الظهران",
  makkah: "مكة المكرمة",
  mecca: "مكة المكرمة",
  "مكة": "مكة المكرمة",
  madinah: "المدينة المنورة",
  medina: "المدينة المنورة",
  "المدينة": "المدينة المنورة",
  taif: "الطائف",
  tabuk: "تبوك",
  abha: "أبها",
  buraidah: "بريدة",
  qassim: "القصيم",
  hofuf: "الهفوف",
  jubail: "الجبيل",
  yanbu: "ينبع",
  najran: "نجران",
  jazan: "جازان",
  hail: "حائل",
};

const COUNTRY_NAMES = {
  "saudi arabia": "السعودية",
  "united arab emirates": "الإمارات",
  uae: "الإمارات",
  qatar: "قطر",
  kuwait: "الكويت",
  bahrain: "البحرين",
  oman: "عُمان",
  "middle east": "الشرق الأوسط",
  worldwide: "عالميًا",
  anywhere: "عالميًا",
  global: "عالميًا",
  international: "دوليًا",
  "united states": "الولايات المتحدة",
  usa: "الولايات المتحدة",
  "united kingdom": "المملكة المتحدة",
  uk: "المملكة المتحدة",
  canada: "كندا",
  germany: "ألمانيا",
  france: "فرنسا",
  spain: "إسبانيا",
  italy: "إيطاليا",
  netherlands: "هولندا",
  portugal: "البرتغال",
  ireland: "أيرلندا",
  poland: "بولندا",
  sweden: "السويد",
  switzerland: "سويسرا",
  norway: "النرويج",
  denmark: "الدنمارك",
  finland: "فنلندا",
  austria: "النمسا",
  belgium: "بلجيكا",
  czechia: "التشيك",
  "czech republic": "التشيك",
  greece: "اليونان",
  hungary: "هنغاريا",
  romania: "رومانيا",
  bulgaria: "بلغاريا",
  croatia: "كرواتيا",
  serbia: "صربيا",
  estonia: "إستونيا",
  lithuania: "ليتوانيا",
  latvia: "لاتفيا",
  slovakia: "سلوفاكيا",
  slovenia: "سلوفينيا",
  cyprus: "قبرص",
  malta: "مالطا",
  luxembourg: "لوكسمبورغ",
  ukraine: "أوكرانيا",
  turkey: "تركيا",
  india: "الهند",
  pakistan: "باكستان",
  bangladesh: "بنغلاديش",
  philippines: "الفلبين",
  indonesia: "إندونيسيا",
  malaysia: "ماليزيا",
  singapore: "سنغافورة",
  vietnam: "فيتنام",
  thailand: "تايلاند",
  japan: "اليابان",
  china: "الصين",
  "south korea": "كوريا الجنوبية",
  "hong kong": "هونغ كونغ",
  taiwan: "تايوان",
  australia: "أستراليا",
  "new zealand": "نيوزيلندا",
  brazil: "البرازيل",
  mexico: "المكسيك",
  argentina: "الأرجنتين",
  colombia: "كولومبيا",
  chile: "تشيلي",
  peru: "بيرو",
  nigeria: "نيجيريا",
  kenya: "كينيا",
  ghana: "غانا",
  "south africa": "جنوب أفريقيا",
  egypt: "مصر",
  morocco: "المغرب",
  tunisia: "تونس",
  algeria: "الجزائر",
  jordan: "الأردن",
  lebanon: "لبنان",
  iraq: "العراق",
  yemen: "اليمن",
  sudan: "السودان",
  libya: "ليبيا",
  emea: "أوروبا والشرق الأوسط وأفريقيا",
  apac: "آسيا والمحيط الهادئ",
  americas: "الأمريكتان",
  europe: "أوروبا",
};

export function translatePlace(value) {
  const key = String(value ?? "").trim().toLowerCase();
  if (!key) return "";
  return COUNTRY_NAMES[key] || CITY_NAMES[key] || String(value).trim();
}

export function translatePlaces(list) {
  return (Array.isArray(list) ? list : []).map(translatePlace).filter(Boolean);
}

export function detectCity(...texts) {
  const haystack = normalizeArabic(texts.filter(Boolean).join(" "));
  if (!haystack) return "";
  for (const [key, value] of Object.entries(CITY_NAMES)) {
    const needle = normalizeArabic(key);
    if (needle && haystack.includes(needle)) return value;
  }
  return "";
}

/* ------------------------------ مجالات العمل ------------------------------ */

const FIELD_RULES = [
  [/human resources|recruit|talent acquisition|people ops|hr\b/i, "الموارد البشرية"],
  [/customer (support|success|service)|customer care|help ?desk/i, "خدمة العملاء"],
  [/data (science|analyst|engineering|analysis)|machine learning|analytics|business intelligence|statistic/i, "البيانات والتحليلات"],
  [/devops|infrastructure|site reliability|cloud|platform engineering/i, "البنية السحابية والتشغيل"],
  [/security|cyber/i, "الأمن السيبراني"],
  [/quality assurance|\bqa\b|test engineer|testing/i, "ضمان الجودة"],
  [/software|developer|engineering|frontend|front-end|backend|back-end|full ?stack|mobile|web|programmer|architect/i, "تقنية المعلومات"],
  [/design|ux|ui\b|graphic|illustrat|creative/i, "التصميم"],
  [/market|seo|content|social media|growth|brand|communications|public relations/i, "التسويق والاتصال"],
  [/account|financ|audit|bookkeep|tax|payroll|treasur/i, "المحاسبة والمالية"],
  [/sales|business development|account executive|partnership/i, "المبيعات"],
  [/legal|attorney|lawyer|counsel|paralegal|compliance/i, "القانون والامتثال"],
  [/nurse|medical|clinical|health|pharmac|doctor|physician|therapist/i, "الرعاية الصحية"],
  [/teach|tutor|instructor|education|trainer|curriculum/i, "التعليم والتدريب"],
  [/mechanical|civil|electrical|industrial|engineer/i, "الهندسة"],
  [/logistics|supply chain|procurement|warehouse|operation/i, "العمليات واللوجستيات"],
  [/admin|assistant|coordinator|office manager|secretar|reception/i, "الإدارة والأعمال"],
  [/project management|program manager|project manager|product manager|scrum|delivery manager/i, "إدارة المشاريع والمنتجات"],
];

export function mapField(categories, title = "") {
  const haystack = [...(Array.isArray(categories) ? categories : []), title].join(" ");
  if (!haystack.trim()) return "غير محدد";
  for (const [pattern, label] of FIELD_RULES) {
    if (pattern.test(haystack)) return label;
  }
  return "غير محدد";
}

/* --------------------------- نوع الدوام والمستوى --------------------------- */

const TYPE_MAP = [
  [/^full[\s-]?time$/i, "دوام كامل"],
  [/^part[\s-]?time$/i, "دوام جزئي"],
  [/^contract(or)?$/i, "عقد"],
  [/^temporary$/i, "مؤقت"],
  [/^intern(ship)?$/i, "تدريب"],
  [/^freelance$/i, "عمل حر"],
  [/^permanent$/i, "دوام كامل"],
  [/^volunteer$/i, "تطوع"],
];

export function mapEmploymentType(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const labels = [];
  for (const item of list) {
    const value = String(item ?? "").trim();
    if (!value) continue;
    const hit = TYPE_MAP.find(([pattern]) => pattern.test(value));
    if (hit) labels.push(hit[1]);
    else labels.push(value);
  }
  return [...new Set(labels)].join(" / ") || "غير محدد";
}

const SENIORITY_MAP = [
  [/^intern(ship)?$/i, { label: "تدريب", level: "internship" }],
  [/^entry([\s-]?level)?$/i, { label: "حديث التخرج / مبتدئ", level: "entry" }],
  [/^junior$/i, { label: "مبتدئ", level: "entry" }],
  [/^associate$/i, { label: "مبتدئ", level: "entry" }],
  [/^mid([\s-]?level)?$/i, { label: "متوسط الخبرة", level: "mid" }],
  [/^midweight$/i, { label: "متوسط الخبرة", level: "mid" }],
  [/^director$/i, { label: "قيادي", level: "senior" }],
  [/^(head|vp|chief)$/i, { label: "قيادي", level: "senior" }],
  [/^senior$/i, { label: "خبير", level: "senior" }],
  [/^staff$/i, { label: "خبير", level: "senior" }],
  [/^lead$/i, { label: "قيادي", level: "senior" }],
  [/^(manager|director|head|vp|executive|chief)$/i, { label: "قيادي", level: "senior" }],
];

export function mapSeniority(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const labels = [];
  const levels = [];
  for (const item of list) {
    const rawValue = String(item ?? "").trim();
    if (!rawValue) continue;
    for (const part of rawValue.split(/[,،/]+/)) {
      const value = part.trim();
      if (!value) continue;
      const hit = SENIORITY_MAP.find(([pattern]) => pattern.test(value));
      if (hit) {
        labels.push(hit[1].label);
        levels.push(hit[1].level);
      } else if (/^any$/i.test(value)) {
        continue;
      } else {
        labels.push(value);
      }
    }
  }
  return {
    label: [...new Set(labels)].join(" / ") || "غير محدد في الإعلان",
    levels: [...new Set(levels)],
  };
}

export function experienceBucket({ levels, employmentTypeRaw, title }) {
  if (/intern/i.test(employmentTypeRaw) || levels.includes("internship")) return "internship";
  if (levels.includes("entry")) return "entry";
  if (levels.includes("mid")) return "mid";
  if (levels.includes("senior")) return "senior";
  if (/intern|trainee|graduate/i.test(String(title ?? ""))) return "internship";
  return "unknown";
}

/* ------------------------------- الرواتب ------------------------------- */

const PERIOD_LABELS = {
  hourly: "للساعة",
  daily: "لليوم",
  weekly: "للأسبوع",
  fortnightly: "كل أسبوعين",
  monthly: "شهريًا",
  annual: "سنويًا",
  yearly: "سنويًا",
};

const CURRENCY_LABELS = {
  USD: "دولار أمريكي",
  SAR: "ريال سعودي",
  AED: "درهم إماراتي",
  EUR: "يورو",
  GBP: "جنيه إسترليني",
  EGP: "جنيه مصري",
  JOD: "دينار أردني",
  KWD: "دينار كويتي",
  QAR: "ريال قطري",
  BHD: "دينار بحريني",
  OMR: "ريال عماني",
  CAD: "دولار كندي",
  AUD: "دولار أسترالي",
  INR: "روبية هندية",
};

export function formatSalaryAr({ min, max, currency, period }) {
  const low = Number.isFinite(min) ? min : null;
  const high = Number.isFinite(max) ? max : null;
  if (low == null && high == null) return "";
  const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const range = low != null && high != null ? `${nf.format(low)} – ${nf.format(high)}` : nf.format(low ?? high);
  const currencyLabel = currency ? CURRENCY_LABELS[String(currency).toUpperCase()] || String(currency).toUpperCase() : "";
  const periodLabel = period ? PERIOD_LABELS[String(period).toLowerCase()] || "" : "";
  return [range, currencyLabel, periodLabel].filter(Boolean).join(" ");
}

/* --------------------------- ترجمة عناوين الوظائف --------------------------- */

const LEAD_MODIFIERS = {
  senior: "أول",
  sr: "أول",
  junior: "مبتدئ",
  jr: "مبتدئ",
  lead: "قائد",
  head: "رئيس",
  chief: "رئيس",
  assistant: "مساعد",
  associate: "مساعد",
  deputy: "نائب",
  principal: "رئيسي",
  staff: "خبير",
  entry: "مبتدئ",
  graduate: "خريج جديد",
  trainee: "متدرب",
};

const TITLE_PHRASES = [
  ["software engineer", "مهندس برمجيات"],
  ["software developer", "مطور برمجيات"],
  ["frontend developer", "مطور واجهات أمامية"],
  ["front end developer", "مطور واجهات أمامية"],
  ["backend developer", "مطور خوادم"],
  ["back end developer", "مطور خوادم"],
  ["full stack developer", "مطور متكامل"],
  ["fullstack developer", "مطور متكامل"],
  ["web developer", "مطور ويب"],
  ["mobile developer", "مطور تطبيقات جوال"],
  ["data analyst", "محلل بيانات"],
  ["data scientist", "عالم بيانات"],
  ["data engineer", "مهندس بيانات"],
  ["machine learning engineer", "مهندس تعلم آلة"],
  ["devops engineer", "مهندس عمليات تطوير"],
  ["site reliability engineer", "مهندس موثوقية الأنظمة"],
  ["security engineer", "مهندس أمن"],
  ["qa engineer", "مهندس ضمان جودة"],
  ["test engineer", "مهندس اختبار"],
  ["product manager", "مدير منتج"],
  ["project manager", "مدير مشاريع"],
  ["program manager", "مدير برامج"],
  ["account manager", "مدير حسابات"],
  ["marketing manager", "مدير تسويق"],
  ["marketing specialist", "أخصائي تسويق"],
  ["digital marketing", "تسويق رقمي"],
  ["social media", "وسائل التواصل الاجتماعي"],
  ["content writer", "كاتب محتوى"],
  ["copywriter", "كاتب إعلانات"],
  ["graphic designer", "مصمم جرافيك"],
  ["product designer", "مصمم منتجات"],
  ["ux designer", "مصمم تجربة مستخدم"],
  ["ui designer", "مصمم واجهات"],
  ["ux ui designer", "مصمم تجربة وواجهة مستخدم"],
  ["customer support", "دعم العملاء"],
  ["customer service", "خدمة العملاء"],
  ["customer success", "نجاح العملاء"],
  ["support specialist", "أخصائي دعم"],
  ["sales representative", "ممثل مبيعات"],
  ["sales manager", "مدير مبيعات"],
  ["business development", "تطوير أعمال"],
  ["human resources", "موارد بشرية"],
  ["hr specialist", "أخصائي موارد بشرية"],
  ["talent acquisition", "استقطاب المواهب"],
  ["recruiter", "مسؤول توظيف"],
  ["accountant", "محاسب"],
  ["accounting", "محاسبة"],
  ["financial analyst", "محلل مالي"],
  ["finance manager", "مدير مالية"],
  ["auditor", "مدقق حسابات"],
  ["administrative assistant", "مساعد إداري"],
  ["executive assistant", "مساعد تنفيذي"],
  ["office manager", "مدير مكتب"],
  ["operations manager", "مدير عمليات"],
  ["supply chain", "سلسلة إمداد"],
  ["logistics", "لوجستيات"],
  ["procurement", "مشتريات"],
  ["civil engineer", "مهندس مدني"],
  ["mechanical engineer", "مهندس ميكانيكي"],
  ["electrical engineer", "مهندس كهربائي"],
  ["industrial engineer", "مهندس صناعي"],
  ["project coordinator", "منسق مشاريع"],
  ["project engineer", "مهندس مشاريع"],
  ["registered nurse", "ممرض مسجل"],
  ["nurse", "ممرض"],
  ["pharmacist", "صيدلي"],
  ["teacher", "معلم"],
  ["instructor", "مدرب"],
  ["translator", "مترجم"],
  ["legal counsel", "مستشار قانوني"],
  ["paralegal", "مساعد قانوني"],
  ["lawyer", "محامٍ"],
  ["attorney", "محامٍ"],
  ["technician", "فني"],
  ["supervisor", "مشرف"],
  ["coordinator", "منسق"],
  ["specialist", "أخصائي"],
  ["consultant", "مستشار"],
  ["analyst", "محلل"],
  ["manager", "مدير"],
  ["director", "مدير"],
  ["engineer", "مهندس"],
  ["developer", "مطور"],
  ["designer", "مصمم"],
  ["assistant", "مساعد"],
  ["representative", "ممثل"],
  ["administrator", "مسؤول"],
  ["officer", "موظف"],
  ["executive", "تنفيذي"],
  ["intern", "متدرب"],
  ["internship", "تدريب"],
  ["writer", "كاتب"],
  ["editor", "محرر"],
  ["producer", "منتج"],
  ["architect", "معماري"],
  ["researcher", "باحث"],
  ["scientist", "عالم"],
  ["technician", "فني"],
];

const TITLE_WORDS = {
  software: "برمجيات",
  engineer: "مهندس",
  engineering: "هندسة",
  developer: "مطور",
  development: "تطوير",
  frontend: "واجهات أمامية",
  backend: "خوادم",
  fullstack: "متكامل",
  stack: "",
  web: "ويب",
  mobile: "تطبيقات جوال",
  data: "بيانات",
  analyst: "محلل",
  analysis: "تحليل",
  analytics: "تحليلات",
  scientist: "عالم",
  learning: "تعلم",
  machine: "آلة",
  artificial: "اصطناعي",
  intelligence: "ذكاء",
  ai: "ذكاء اصطناعي",
  cloud: "سحابة",
  security: "أمن",
  cybersecurity: "أمن سيبراني",
  devops: "عمليات التطوير",
  qa: "ضمان الجودة",
  test: "اختبار",
  testing: "اختبار",
  product: "منتج",
  manager: "مدير",
  management: "إدارة",
  project: "مشاريع",
  program: "برامج",
  marketing: "تسويق",
  digital: "رقمي",
  media: "وسائل",
  social: "اجتماعي",
  content: "محتوى",
  writer: "كاتب",
  copywriter: "كاتب إعلانات",
  seo: "تحسين محركات البحث",
  growth: "نمو",
  sales: "مبيعات",
  representative: "ممثل",
  executive: "تنفيذي",
  account: "حسابات",
  customer: "العملاء",
  support: "دعم",
  success: "نجاح",
  service: "خدمة",
  specialist: "أخصائي",
  assistant: "مساعد",
  associate: "مساعد",
  coordinator: "منسق",
  administrator: "مسؤول",
  admin: "إداري",
  officer: "موظف",
  director: "مدير",
  head: "رئيس",
  lead: "قائد",
  chief: "رئيس",
  designer: "مصمم",
  design: "تصميم",
  ux: "تجربة المستخدم",
  ui: "واجهة المستخدم",
  graphic: "جرافيك",
  accountant: "محاسب",
  accounting: "محاسبة",
  finance: "مالية",
  financial: "مالي",
  audit: "تدقيق",
  auditor: "مدقق",
  tax: "ضرائب",
  payroll: "رواتب",
  resources: "موارد",
  human: "بشرية",
  recruiter: "مسؤول توظيف",
  recruitment: "توظيف",
  talent: "مواهب",
  operations: "عمليات",
  operation: "عمليات",
  logistics: "لوجستيات",
  supply: "إمداد",
  chain: "سلسلة",
  procurement: "مشتريات",
  legal: "قانوني",
  counsel: "مستشار",
  attorney: "محامٍ",
  lawyer: "محامٍ",
  paralegal: "مساعد قانوني",
  compliance: "امتثال",
  nurse: "ممرض",
  medical: "طبي",
  clinical: "سريري",
  health: "صحي",
  pharmacist: "صيدلي",
  teacher: "معلم",
  tutor: "مدرس",
  instructor: "مدرب",
  trainer: "مدرب",
  education: "تعليم",
  researcher: "باحث",
  research: "بحث",
  intern: "متدرب",
  internship: "تدريب",
  trainee: "متدرب",
  junior: "مبتدئ",
  senior: "أول",
  mid: "متوسط",
  level: "مستوى",
  remote: "عن بعد",
  freelance: "حر",
  contractor: "متعاون",
  technician: "فني",
  mechanic: "ميكانيكي",
  driver: "سائق",
  receptionist: "موظف استقبال",
  supervisor: "مشرف",
  business: "أعمال",
  strategy: "استراتيجية",
  consultant: "مستشار",
  consulting: "استشارات",
  communications: "اتصال",
  relations: "علاقات",
  public: "عام",
  brand: "علامة تجارية",
  editor: "محرر",
  producer: "منتج",
  architect: "معماري",
  civil: "مدني",
  mechanical: "ميكانيكي",
  electrical: "كهربائي",
  industrial: "صناعي",
  translator: "مترجم",
  and: "",
  of: "",
  the: "",
  for: "",
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * ترجمة عنوان الوظيفة اعتمادًا على قاموس مصطلحات واضح.
 * تُرجع "" عندما لا تتوفر تغطية كافية حتى لا يُعرض عنوان مضلل.
 */
export function translateTitle(rawTitle) {
  const originalTitle = String(rawTitle ?? "").trim();
  if (/[\u0600-\u06FF]/.test(originalTitle)) return originalTitle;
  let text = String(rawTitle ?? "")
    .replace(/\((?:[^)]*)\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\b[mfwdх]{1,3}\s*\/\s*[mfwdх]{1,3}\s*\/\s*[mfwdх]{1,3}\b/gi, " ")
    .replace(/[|•·]/g, " ")
    .replace(/[–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!text) return "";

  const tokens = text.split(/[^a-z0-9+.#]+/).filter(Boolean);
  if (!tokens.length) return "";

  const modifiers = [];
  while (tokens.length && LEAD_MODIFIERS[tokens[0]]) {
    modifiers.push(LEAD_MODIFIERS[tokens.shift()]);
  }
  const core = tokens.join(" ");
  if (!core) return "";

  let translated = "";
  const exact = TITLE_PHRASES.find(([en]) => en === core);
  if (exact) {
    translated = exact[1];
  } else {
    // تقسيم العنوان إلى وحدات: عبارة معروفة أولًا ثم كلمة مفردة
    const units = [];
    let index = 0;
    while (index < tokens.length) {
      let matched = null;
      for (const [en, ar] of TITLE_PHRASES) {
        const words = en.split(" ");
        if (words.length < 2) continue;
        if (words.every((word, offset) => tokens[index + offset] === word)) {
          matched = { size: words.length, ar };
          break;
        }
      }
      if (matched) {
        units.push(matched.ar);
        index += matched.size;
        continue;
      }
      const token = tokens[index];
      units.push(token in TITLE_WORDS ? TITLE_WORDS[token] : "");
      index += 1;
    }
    const known = units.filter(Boolean);
    if (known.length === 0) return "";
    // العربية تبدأ بالاسم الأساسي، لذا نعكس ترتيب الوحدات الإنجليزية
    translated = [...known].reverse().join(" ");
  }

  const suffix = [...new Set(modifiers)].join(" ");
  const result = `${translated} ${suffix}`.replace(/\s+/g, " ").trim();
  return result;
}

/* ------------------------- التصنيف والملخص العربي ------------------------- */

export function availabilityFor(restrictions) {
  const list = (Array.isArray(restrictions) ? restrictions : []).map(item => String(item ?? "").trim()).filter(Boolean);
  if (!list.length) return { key: "global", label: "متاح عالميًا" };
  if (list.some(item => /saudi/i.test(item))) return { key: "saudi", label: "متاح للسعودية" };
  if (list.some(item => /united arab emirates|qatar|kuwait|bahrain|oman|middle east|emea/i.test(item))) {
    return { key: "gulf", label: "متاح لدول الخليج والشرق الأوسط" };
  }
  if (list.some(item => /worldwide|anywhere|global|international/i.test(item))) {
    return { key: "global", label: "متاح عالميًا" };
  }
  return null;
}

export function buildArabicSummary(job) {
  const parts = [];
  const place = job.cityAr && job.cityAr !== "عن بُعد" ? `في ${job.cityAr}` : "بنظام العمل عن بُعد";
  parts.push(`فرصة ${job.typeAr && job.typeAr !== "غير محدد" ? job.typeAr : "عمل"} لدى ${job.company} ${place}.`);
  if (job.fieldAr && job.fieldAr !== "غير محدد") parts.push(`المجال: ${job.fieldAr}.`);
  if (job.experienceAr && job.experienceAr !== "غير محدد في الإعلان") {
    parts.push(`المستوى المذكور في الإعلان: ${job.experienceAr}.`);
  }
  if (job.availabilityAr) parts.push(`${job.availabilityAr}.`);
  if (job.locationDetailAr) parts.push(`نطاق التوظيف: ${job.locationDetailAr}.`);
  parts.push(
    `الوصف والمتطلبات التفصيلية منشورة في الإعلان الأصلي على ${job.sourceLabelAr}؛ راجعها قبل التقديم عبر رابط المصدر.`
  );
  return parts.join(" ");
}

export const EXPERIENCE_OPTIONS = [
  { value: "entry", label: "بدون خبرة / حديث التخرج" },
  { value: "internship", label: "تدريب وتمهير" },
  { value: "mid", label: "خبرة متوسطة" },
  { value: "senior", label: "خبرة عالية / قيادي" },
];
