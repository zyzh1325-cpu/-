/*
  مسار يستخدم عقد API موحدًا عبر خادم المنصة: GET {apiBase}/jobs.
  لا تضع مفاتيح مزود الوظائف هنا. في التطوير الثابت فقط، تُعرض بيانات العرض الموسومة بوضوح.
*/
const DEMO_JOBS = [
  {id:"demo-1", title:"مساعد تسويق رقمي", company:"مدى الإبداع", city:"جدة", field:"التسويق", type:"دوام كامل", mode:"حضوري", experience:"بدون خبرة", qualification:"الدبلوم", salary:"6,000 – 7,500 ر.س", postedAt:"2026-11-27T09:00:00Z", description:"فرصة توضيحية لبداية المسيرة في التسويق الرقمي. الإعلان في وضع العرض وليس فرصة توظيف حقيقية.", requirements:["لا تُشترط خبرة سابقة في هذا المثال.","اهتمام بمنصات التواصل وصناعة المحتوى."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"م", logoClass:"logo-orange"},
  {id:"demo-2", title:"مطور واجهات أمامية مبتدئ", company:"حلول السحابة", city:"عن بُعد", field:"تقنية المعلومات", type:"دوام كامل", mode:"عن بُعد", experience:"حديث التخرج", qualification:"البكالوريوس", salary:"7,000 – 9,000 ر.س", postedAt:"2026-11-26T09:00:00Z", description:"مثال توضيحي لفرصة تقنية عن بُعد. ليس إعلانًا حقيقيًا.", requirements:["معرفة بأساسيات HTML وCSS وJavaScript.","الوظيفة مناسبة كمثال لحديثي التخرج."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"س", logoClass:"logo-green"},
  {id:"demo-3", title:"منسق موارد بشرية", company:"شركة أبعاد", city:"الرياض", field:"الموارد البشرية", type:"دوام كامل", mode:"هجين", experience:"بدون خبرة", qualification:"البكالوريوس", salary:"6,000 – 7,000 ر.س", postedAt:"2026-11-25T09:00:00Z", description:"بيانات عرض تجريبية لشرح المرشحات فقط. لا تمثل وظيفة متاحة.", requirements:["مثال على إعلان لا يتطلب خبرة.","بكالوريوس في الموارد البشرية أو إدارة الأعمال."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"ب", logoClass:"logo-blue"},
  {id:"demo-4", title:"محلل بيانات متدرب", company:"مجموعة أفق", city:"الدمام", field:"تقنية المعلومات", type:"تدريب", mode:"هجين", experience:"تدريب", qualification:"الدبلوم", salary:"4,500 – 5,500 ر.س", postedAt:"2026-11-24T09:00:00Z", description:"مثال توضيحي لفرصة تدريبية، وليس إعلانًا حقيقيًا.", requirements:["طالب في السنة الأخيرة أو حديث تخرج.","معرفة أساسية ببرنامج Excel."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"أ", logoClass:"logo-dark"},
  {id:"demo-5", title:"مصمم تجربة مستخدم مبتدئ", company:"نواة التقنية", city:"الرياض", field:"التصميم", type:"دوام كامل", mode:"هجين", experience:"حديث التخرج", qualification:"البكالوريوس", salary:"7,000 – 8,500 ر.س", postedAt:"2026-11-23T09:00:00Z", description:"بيانات عرض تساعد على تجربة البحث والفلترة، ولا تمثل إعلان توظيف قائمًا.", requirements:["نماذج أعمال أو مشاريع تصميم.","معرفة بأداة Figma ومبادئ التصميم."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"ن", logoClass:"logo-blue"},
  {id:"demo-6", title:"محاسب مساعد", company:"ركائز الأعمال", city:"جدة", field:"المحاسبة والمالية", type:"دوام جزئي", mode:"حضوري", experience:"بدون خبرة", qualification:"الثانوية", salary:"5,000 – 6,000 ر.س", postedAt:"2026-11-22T09:00:00Z", description:"مثال تجريبي لتوضيح فلترة المؤهل ونوع الدوام، وليس وظيفة حقيقية.", requirements:["هذا المثال لا يشترط خبرة.","دقة في إدخال البيانات واستخدام الجداول."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"ر", logoClass:"logo-orange"},
  {id:"demo-7", title:"ممثل خدمة عملاء", company:"مدى الإبداع", city:"عن بُعد", field:"خدمة العملاء", type:"دوام كامل", mode:"عن بُعد", experience:"بدون خبرة", qualification:"الثانوية", salary:"5,500 – 6,500 ر.س", postedAt:"2026-11-21T09:00:00Z", description:"مثال توضيحي لدور خدمة عملاء عن بُعد، غير متاح للتقديم.", requirements:["التواصل الجيد.","مثال مناسب لمرشح يبحث عن فرصة أولى."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"م", logoClass:"logo-orange"},
  {id:"demo-8", title:"مساعد مشاريع", company:"شركة أبعاد", city:"الرياض", field:"الإدارة والأعمال", type:"عقد", mode:"هجين", experience:"مبتدئ", qualification:"الدبلوم", salary:"6,500 – 8,000 ر.س", postedAt:"2026-11-20T09:00:00Z", description:"مثال لمرشحات الخبرة والمؤهل. هذه البيانات ليست إعلانًا حقيقيًا.", requirements:["مهارات تنظيم وتواصل جيدة.","إجادة أساسيات Microsoft Office."], sourceLabel:"بيانات توضيحية", sourceUrl:"", logo:"ب", logoClass:"logo-blue"}
];
const PAGE_SIZE = 6;
const API_BASE = String(window.MASAR_CONFIG?.apiBase || "").trim().replace(/\/$/, "");
const list = document.querySelector("#jobList");
const keyword = document.querySelector("#keyword");
const locationSelect = document.querySelector("#location");
const fieldFilter = document.querySelector("#fieldFilter");
const experienceFilter = document.querySelector("#experienceFilter");
const typeFilter = document.querySelector("#typeFilter");
const qualificationFilter = document.querySelector("#qualificationFilter");
const emptyState = document.querySelector("#emptyState");
const dataStatus = document.querySelector("#dataStatus");
let page = 1;
let total = 0;
let currentJobs = [];
let debounceTimer;
let activeRequest;
const savedKey = "masar-saved-jobs";
const appliedKey = "masar-applied-jobs";
const readStore = key => { try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
const legacyDemoIds = {0:"demo-5",1:"demo-1",2:"demo-2",3:"demo-4",4:"demo-8",5:"demo-6"};
const migrateStoredIds = key => readStore(key).map(id => legacyDemoIds[String(id)] || String(id));
let savedJobs = migrateStoredIds(savedKey);
let appliedJobs = migrateStoredIds(appliedKey);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const normalize = text => String(text || "").trim().toLocaleLowerCase("ar").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي");
function safeHttpsUrl(value) { try { const url = new URL(String(value || "")); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } }
function formatApiSalary(job) {
  if (job.minSalary == null && job.maxSalary == null) return "";
  const currency = job.currency || "";
  const period = {hourly:"للساعة",weekly:"للأسبوع",fortnightly:"كل أسبوعين",monthly:"شهريًا",annual:"سنويًا"}[job.salaryPeriod] || "";
  const amount = value => new Intl.NumberFormat("ar-SA", {maximumFractionDigits:0}).format(value);
  const range = job.minSalary != null && job.maxSalary != null ? `${amount(job.minSalary)} – ${amount(job.maxSalary)}` : amount(job.minSalary ?? job.maxSalary);
  return `${range}${currency ? ` ${currency}` : ""}${period ? ` ${period}` : ""}`;
}

function filters() {
  return {q:keyword.value.trim(), city:locationSelect.value, field:fieldFilter.value, experience:experienceFilter.value, type:typeFilter.value, qualification:qualificationFilter.value, sort:document.querySelector("#sort").value};
}
function experienceMatches(job, selected) {
  const value = normalize(`${job.experience || ""} ${job.seniority || ""}`);
  if (selected === "no-experience") return /بدون خبرة|لا يشترط خبرة|no experience/i.test(value);
  if (selected === "graduate") return /حديث التخرج|خريج|graduate|intern/i.test(value);
  if (selected === "entry") return /مبتدئ|junior|entry.level|0.?2/i.test(value);
  if (selected === "experienced") return /متوسط|خبير|senior|mid.level|manager/i.test(value);
  return true;
}
function demoMatches(job, f) {
  return (!f.q || normalize(`${job.title} ${job.company}`).includes(normalize(f.q))) &&
    (!f.city || normalize(job.city).includes(normalize(f.city)) || (f.city === "عن بُعد" && job.mode === "عن بُعد")) &&
    (!f.field || job.field === f.field) && experienceMatches(job, f.experience) &&
    (!f.type || (f.type === "عن بُعد" ? job.mode === "عن بُعد" : job.type === f.type)) &&
    (!f.qualification || job.qualification === f.qualification || job.qualification === "لا يشترط");
}
function apiQuery(f) {
  const params = new URLSearchParams({page:String(page), pageSize:String(PAGE_SIZE), sort:f.sort || "newest"});
  for (const [key,value] of Object.entries(f)) if (value && key !== "sort") params.set(key,value);
  return params;
}
function normalizeApiJob(job) {
  return {...job,
    id:String(job.id ?? job.guid ?? job.sourceId ?? ""),
    title:job.title || "وظيفة بدون عنوان",
    company:job.company || job.companyName || "جهة التوظيف",
    city:job.city || job.location || (job.locationRestrictions?.join("، ")) || "غير محدد",
    field:job.field || job.category || job.categories?.[0] || "غير محدد",
    type:job.type || job.employmentType || "غير محدد",
    mode:job.mode || (job.remote || Array.isArray(job.locationRestrictions) ? "عن بُعد" : "حضوري"),
    experience:job.experience || (Array.isArray(job.seniority) ? job.seniority.join("، ") : job.seniority) || "غير محدد",
    qualification:job.qualification || "غير محدد",
    salary:job.salary || formatApiSalary(job),
    postedAt:job.postedAt || job.pubDate || job.publicationDate || "",
    description:job.description || job.excerpt || "",
    requirements:Array.isArray(job.requirements) ? job.requirements : [],
    sourceLabel:job.sourceLabel || job.source || job.provider || "مصدر غير محدد",
    sourceUrl:safeHttpsUrl(job.sourceUrl || job.applicationLink || job.url),
    applicationUrl:safeHttpsUrl(job.applicationUrl || job.applicationLink || job.url),
    logo:job.logo || String(job.company || job.companyName || "و").slice(0,1),
    logoClass:job.logoClass || "logo-blue",
    demo:false
  };
}
function updatePagination() {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  document.querySelector("#pageInfo").textContent = `صفحة ${page} من ${pageCount}`;
  document.querySelector("#prevPage").disabled = page <= 1;
  document.querySelector("#nextPage").disabled = page >= pageCount;
  document.querySelector("#pagination").hidden = total === 0;
}
function renderJobs(jobs) {
  currentJobs = jobs;
  list.innerHTML = jobs.map(job => {
    const id = String(job.id), isSaved = savedJobs.includes(id);
    const source = job.demo ? `<span class="source-label demo-label">بيانات توضيحية</span>` : job.sourceUrl ? `<a class="source-label" href="${escapeHTML(job.sourceUrl)}" target="_blank" rel="noopener noreferrer">المصدر: ${escapeHTML(job.sourceLabel)}</a>` : `<span class="source-label">المصدر غير محدد</span>`;
    return `<article class="job-card"><div class="job-top"><div class="job-identity"><span class="company-mark ${escapeHTML(job.logoClass)}">${escapeHTML(job.logo)}</span><div><h3 class="job-title">${escapeHTML(job.title)}</h3><span class="company-name">${escapeHTML(job.company)}</span></div></div><button class="save-job ${isSaved ? "saved" : ""}" aria-label="${isSaved ? "إزالة من" : "حفظ"} المفضلة: ${escapeHTML(job.title)}" aria-pressed="${isSaved}" data-save="${escapeHTML(id)}" type="button">${isSaved ? "♥" : "♡"}</button></div><div class="job-tags"><span class="job-tag type">${escapeHTML(job.type)}</span><span class="job-tag">⌖ ${escapeHTML(job.city)}</span><span class="job-tag">${escapeHTML(job.experience)}</span><span class="job-tag">${escapeHTML(job.qualification)}</span></div><div class="job-meta"><span>${escapeHTML(job.field)}</span>${source}</div><div class="job-bottom"><span class="salary">${escapeHTML(job.salary || "الراتب غير محدد")}</span><span class="job-age">${escapeHTML(formatDate(job.postedAt))}</span><button class="details-button" type="button" data-job="${escapeHTML(id)}">التفاصيل ←</button></div></article>`;
  }).join("");
  document.querySelector("#resultsCount").textContent = `عرض ${jobs.length} من ${total} وظيفة`;
  emptyState.hidden = total > 0;
  list.querySelectorAll("[data-save]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.save;
    savedJobs = savedJobs.includes(id) ? savedJobs.filter(item => item !== id) : [...savedJobs, id];
    try { localStorage.setItem(savedKey, JSON.stringify(savedJobs)); } catch {}
    renderJobs(currentJobs);
  }));
  list.querySelectorAll("[data-job]").forEach(button => button.addEventListener("click", () => openJobDetails(currentJobs.find(job => String(job.id) === button.dataset.job))));
  updatePagination();
}
function formatDate(value) {
  if (!value) return "تاريخ النشر غير محدد";
  const date = typeof value === "number" ? new Date(value < 1e12 ? value * 1000 : value) : new Date(value);
  return Number.isNaN(date.getTime()) ? "تاريخ النشر غير محدد" : `نُشر ${new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {dateStyle:"medium"}).format(date)}`;
}
async function loadJobs() {
  const f = filters();
  if (API_BASE) {
    activeRequest?.abort(); activeRequest = new AbortController();
    dataStatus.textContent = "جارٍ جلب الوظائف من مصدر المنصة…"; dataStatus.className = "data-status loading";
    try {
      const response = await fetch(`${API_BASE}/jobs?${apiQuery(f)}`, {headers:{Accept:"application/json"}, signal:activeRequest.signal, credentials:"same-origin"});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const jobs = Array.isArray(payload.data) ? payload.data : payload.jobs;
      if (!Array.isArray(jobs)) throw new Error("صيغة استجابة الوظائف غير صحيحة");
      total = Number(payload.total ?? payload.totalCount ?? jobs.length);
      page = Number(payload.page ?? page);
      renderJobs(jobs.map(normalizeApiJob));
      const refreshed = payload.updatedAt ? ` آخر تحديث: ${formatDate(payload.updatedAt)}.` : "";
      dataStatus.textContent = `الوظائف معروضة من المصدر المرتبط بالخادم. تحقق من المصدر الأصلي قبل التقديم.${refreshed}`;
      dataStatus.className = "data-status live";
    } catch (error) {
      if (error.name === "AbortError") return;
      total = 0; renderJobs([]);
      dataStatus.textContent = "تعذر جلب الوظائف من الخادم. تحقق من اتصال الـBackend، ولم نعرض بيانات تجريبية على أنها وظائف حقيقية.";
      dataStatus.className = "data-status error";
    }
    return;
  }
  const matches = DEMO_JOBS.filter(job => demoMatches(job, f));
  matches.sort((a,b) => (new Date(b.postedAt) - new Date(a.postedAt)) * (f.sort === "oldest" ? -1 : 1));
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  if (page > pages) page = pages;
  total = matches.length;
  dataStatus.textContent = "وضع العرض: البيانات التالية أمثلة توضيحية وليست وظائف حقيقية. اربط Backend لعرض فرص موثقة.";
  dataStatus.className = "data-status demo-status";
  renderJobs(matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(job => ({...job, demo:true})));
}
function scheduleSearch(resetPage = true) {
  if (resetPage) page = 1;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(loadJobs, 250);
}
function openJobDetails(job) {
  if (!job) return;
  const logo = document.querySelector("#dialogLogo");
  logo.textContent = job.logo || "و"; logo.className = `company-mark ${job.logoClass || "logo-blue"}`;
  document.querySelector("#dialogTitle").textContent = job.title;
  document.querySelector("#dialogCompany").textContent = job.company;
  document.querySelector("#dialogTags").innerHTML = [job.type, job.city, job.field, job.experience, job.qualification].map(tag => `<span>${escapeHTML(tag)}</span>`).join("");
  document.querySelector("#dialogDescription").textContent = job.description || "لا يوجد وصف إضافي.";
  document.querySelector("#dialogRequirements").innerHTML = (job.requirements || []).map(item => `<li>${escapeHTML(item)}</li>`).join("");
  const apply = document.querySelector("#applyButton"), interest = document.querySelector("#interestButton"), note = document.querySelector("#applyNote"), id = String(job.id);
  interest.hidden = !job.demo;
  interest.disabled = appliedJobs.includes(id);
  interest.textContent = appliedJobs.includes(id) ? "تم حفظ اهتمامك على هذا الجهاز ✓" : "سجّل اهتمامًا تجريبيًا";
  interest.onclick = () => {
    if (!appliedJobs.includes(id)) appliedJobs.push(id);
    try { localStorage.setItem(appliedKey, JSON.stringify(appliedJobs)); } catch {}
    interest.textContent = "تم حفظ اهتمامك على هذا الجهاز ✓"; interest.disabled = true;
    note.textContent = "حُفظ الاهتمام محليًا فقط؛ لم يُرسل طلب توظيف إلى أي جهة.";
  };
  if (job.demo) {
    apply.hidden = true; apply.removeAttribute("href"); apply.setAttribute("aria-disabled","true"); apply.classList.add("disabled");
    note.textContent = "هذه بيانات توضيحية؛ لا يوجد تقديم لهذه الوظيفة.";
  } else if (job.applicationUrl) {
    apply.hidden = false; apply.href = job.applicationUrl; apply.setAttribute("aria-disabled","false"); apply.classList.remove("disabled");
    note.textContent = `رابط التقديم والمصدر: ${job.sourceLabel || "جهة النشر"}. ستغادر منصة مسار عند المتابعة.`;
  } else {
    apply.hidden = false; apply.removeAttribute("href"); apply.setAttribute("aria-disabled","true"); apply.classList.add("disabled");
    note.textContent = "لا يتوفر رابط تقديم في بيانات الإعلان.";
  }
  document.querySelector("#jobDialog").showModal();
}
for (const id of ["location","fieldFilter","experienceFilter","typeFilter","qualificationFilter","sort"]) document.querySelector(`#${id}`).addEventListener("change", () => {
  document.querySelectorAll(".filter-chip").forEach(chip => chip.setAttribute("aria-pressed", String(chip.dataset.quick === experienceFilter.value)));
  scheduleSearch();
});
keyword.addEventListener("input", () => scheduleSearch());
keyword.addEventListener("keydown", event => { if (event.key === "Enter") { clearTimeout(debounceTimer); loadJobs(); } });
document.querySelector("#searchButton").addEventListener("click", () => { clearTimeout(debounceTimer); loadJobs(); document.querySelector("#jobs").scrollIntoView({behavior:"smooth"}); });
document.querySelector("#clearFilters").addEventListener("click", () => {
  keyword.value = ""; locationSelect.value = ""; fieldFilter.value = ""; experienceFilter.value = ""; typeFilter.value = ""; qualificationFilter.value = ""; document.querySelector("#sort").value = "newest";
  document.querySelectorAll(".filter-chip").forEach(chip => chip.setAttribute("aria-pressed","false")); scheduleSearch();
});
document.querySelectorAll(".filter-chip").forEach(button => button.addEventListener("click", () => {
  const next = experienceFilter.value === button.dataset.quick ? "" : button.dataset.quick;
  experienceFilter.value = next;
  document.querySelectorAll(".filter-chip").forEach(chip => chip.setAttribute("aria-pressed", String(chip.dataset.quick === next)));
  scheduleSearch();
}));
document.querySelector("#allJobs").addEventListener("click", event => { event.preventDefault(); document.querySelector("#clearFilters").click(); });
document.querySelector("#prevPage").addEventListener("click", () => { if (page > 1) { page--; loadJobs(); } });
document.querySelector("#nextPage").addEventListener("click", () => { if (page < Math.ceil(total / PAGE_SIZE)) { page++; loadJobs(); } });
const menuToggle = document.querySelector(".menu-toggle"), mainNav = document.querySelector(".main-nav");
menuToggle.addEventListener("click", () => { const open = mainNav.classList.toggle("mobile-open"); menuToggle.setAttribute("aria-expanded", String(open)); });
mainNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => { mainNav.classList.remove("mobile-open"); menuToggle.setAttribute("aria-expanded","false"); }));
document.querySelector("#closeDialog").addEventListener("click", () => document.querySelector("#jobDialog").close());
document.querySelector("#jobDialog").addEventListener("click", event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
loadJobs();
