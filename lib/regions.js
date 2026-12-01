import { normalizeArabic } from "./arabic.js";

/**
 * مناطق المملكة العربية السعودية الـ13 ومدنها الرئيسية.
 * تُستخدم لقوائم الاختيار ولتحديد منطقة كل وظيفة من مدينتها الحقيقية.
 */
export const REGIONS = [
  {
    key: "riyadh",
    nameAr: "الرياض",
    cities: ["الرياض", "الخرج", "الدرعية", "المجمعة", "الزلفي", "شقراء", "الدوادمي", "القويعية", "وادي الدواسر", "الأفلاج", "السليل", "حوطة بني تميم", "عفيف", "رماح", "حريملاء", "ثادق", "المزاحمية", "ضرما", "الغاط", "مرات"],
  },
  {
    key: "makkah",
    nameAr: "مكة المكرمة",
    cities: ["مكة المكرمة", "جدة", "الطائف", "رابغ", "القنفذة", "الليث", "خليص", "الجموم", "الكامل", "أضم", "بحرة"],
  },
  {
    key: "madinah",
    nameAr: "المدينة المنورة",
    cities: ["المدينة المنورة", "ينبع", "العلا", "بدر", "خيبر", "الحناكية", "المهد", "وادي الفرع"],
  },
  {
    key: "qassim",
    nameAr: "القصيم",
    cities: ["بريدة", "عنيزة", "الرس", "البكيرية", "المذنب", "البدائع", "رياض الخبراء", "عيون الجواء", "الشماسية", "الأسياح", "النبهانية", "ضرية"],
  },
  {
    key: "eastern",
    nameAr: "الشرقية",
    cities: ["الدمام", "الخبر", "الظهران", "الأحساء", "الهفوف", "المبرز", "الجبيل", "القطيف", "سيهات", "صفوى", "بقيق", "رأس تنورة", "حفر الباطن", "الخفجي", "النعيرية", "قرية العليا"],
  },
  {
    key: "asir",
    nameAr: "عسير",
    cities: ["أبها", "خميس مشيط", "بيشة", "محايل عسير", "رجال ألمع", "تثليث", "ظهران الجنوب", "سراة عبيدة", "النماص", "بلقرن", "المجاردة", "البرك", "أحد رفيدة"],
  },
  {
    key: "tabuk",
    nameAr: "تبوك",
    cities: ["تبوك", "الوجه", "ضباء", "حقل", "تيماء", "أملج", "البدع"],
  },
  {
    key: "hail",
    nameAr: "حائل",
    cities: ["حائل", "بقعاء", "الغزالة", "الشنان", "موقق", "الشملي", "سميراء", "الحائط"],
  },
  {
    key: "northern-borders",
    nameAr: "الحدود الشمالية",
    cities: ["عرعر", "رفحاء", "طريف", "العويقيلة", "شعبة نصاب"],
  },
  {
    key: "jazan",
    nameAr: "جازان",
    cities: ["جازان", "صبيا", "أبو عريش", "صامطة", "بيش", "فرسان", "الدرب", "العارضة", "أحد المسارحة", "الحرث", "الريث", "الطوال"],
  },
  {
    key: "najran",
    nameAr: "نجران",
    cities: ["نجران", "شرورة", "حبونا", "بدر الجنوب", "ثار", "يدمة", "خباش"],
  },
  {
    key: "bahah",
    nameAr: "الباحة",
    cities: ["الباحة", "بلجرشي", "المندق", "المخواة", "العقيق", "قلوة", "غامد الزناد", "الحجرة"],
  },
  {
    key: "jawf",
    nameAr: "الجوف",
    cities: ["سكاكا", "القريات", "دومة الجندل", "طبرجل", "صوير"],
  },
];

/** أسماء إنجليزية شائعة للمدن والمناطق، تُترجم إلى الاسم العربي الرسمي. */
const ENGLISH_CITIES = {
  riyadh: "الرياض",
  jeddah: "جدة",
  jiddah: "جدة",
  mecca: "مكة المكرمة",
  makkah: "مكة المكرمة",
  taif: "الطائف",
  medina: "المدينة المنورة",
  madinah: "المدينة المنورة",
  yanbu: "ينبع",
  "al ula": "العلا",
  alula: "العلا",
  dammam: "الدمام",
  khobar: "الخبر",
  dhahran: "الظهران",
  jubail: "الجبيل",
  ahsa: "الأحساء",
  hofuf: "الهفوف",
  qatif: "القطيف",
  buraidah: "بريدة",
  buraydah: "بريدة",
  unayzah: "عنيزة",
  onizah: "عنيزة",
  hail: "حائل",
  tabuk: "تبوك",
  abha: "أبها",
  "khamis mushait": "خميس مشيط",
  bisha: "بيشة",
  jazan: "جازان",
  jizan: "جازان",
  najran: "نجران",
  arar: "عرعر",
  sakaka: "سكاكا",
  skaka: "سكاكا",
  qurayyat: "القريات",
  baha: "الباحة",
  baljurashi: "بلجرشي",
};

const REGION_BY_KEY = new Map(REGIONS.map(region => [region.key, region]));
const CITY_LOOKUP = new Map();

for (const region of REGIONS) {
  for (const city of region.cities) {
    CITY_LOOKUP.set(normalizeArabic(city), { city, regionKey: region.key });
  }
  CITY_LOOKUP.set(normalizeArabic(region.nameAr), { city: region.nameAr, regionKey: region.key });
  CITY_LOOKUP.set(normalizeArabic(`منطقة ${region.nameAr}`), { city: region.nameAr, regionKey: region.key });
}

const ALIAS_LOOKUP = new Map(
  Object.entries(ENGLISH_CITIES).map(([english, arabic]) => [normalizeArabic(english), arabic])
);

export function regionByKey(key) {
  return REGION_BY_KEY.get(String(key || "")) || null;
}

export function regionNameAr(key) {
  return REGION_BY_KEY.get(String(key || ""))?.nameAr || "";
}

/** يعيد منطقة المدينة العربية (أو الإنجليزية) إن كانت سعودية معروفة. */
export function regionForCity(city) {
  const value = String(city || "").trim();
  if (!value) return null;
  const hit = CITY_LOOKUP.get(normalizeArabic(value));
  if (!hit) return null;
  return REGION_BY_KEY.get(hit.regionKey) || null;
}

/** يوحّد اسم المدينة إلى الصيغة العربية الرسمية إن كان معروفًا. */
export function canonicalCity(city) {
  const value = String(city || "").trim();
  if (!value) return "";
  const normalized = normalizeArabic(value);
  const hit = CITY_LOOKUP.get(normalized);
  if (hit) return hit.city;
  return ALIAS_LOOKUP.get(normalized) || value;
}

/** يبحث عن أول مدينة سعودية مذكورة داخل نص (عنوان، موقع، وصف). */
export function findSaudiCity(...texts) {
  const haystack = normalizeArabic(texts.filter(Boolean).join(" | "));
  if (!haystack) return "";
  const candidates = [...CITY_LOOKUP.entries()].sort((a, b) => b[0].length - a[0].length);
  for (const [needle, hit] of candidates) {
    if (needle.length >= 3 && haystack.includes(needle)) return hit.city;
  }
  return "";
}

/** يحدد المنطقة من نص حر (مدينة أو اسم منطقة). */
export function findSaudiRegion(...texts) {
  const haystack = normalizeArabic(texts.filter(Boolean).join(" | "));
  if (!haystack) return null;
  for (const region of REGIONS) {
    if (haystack.includes(normalizeArabic(region.nameAr))) return region;
  }
  for (const region of REGIONS) {
    for (const city of region.cities) {
      if (haystack.includes(normalizeArabic(city))) return region;
    }
  }
  return null;
}

export const REGION_OPTIONS = REGIONS.map(region => ({ value: region.key, label: region.nameAr }));
