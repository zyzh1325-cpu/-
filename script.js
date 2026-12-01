/* منصة مسار — منطق الواجهة. كل البيانات تأتي من /api (مصادر وظائف حقيقية). */
(() => {
  "use strict";

  const state = {
    q: "",
    city: "",
    mode: "",
    field: "",
    type: "",
    experience: "",
    source: "",
    sort: "newest",
    page: 1,
    pageSize: 6,
    total: 0,
    jobs: [],
    savedJobs: [],
    savedIds: new Set(),
    user: null,
    currentJob: null,
    currentJobId: null,
    pendingSaveId: null,
    loading: false,
  };

  const $ = id => document.getElementById(id);
  const dateFormatter = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      ...options,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const error = new Error(payload?.error || "تعذر إكمال الطلب. حاول مرة أخرى.");
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function debounce(fn, wait = 400) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  function validPostedDate(job) {
    if (!job?.postedAt) return null;
    const date = new Date(job.postedAt);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function postedDateLabel(job) {
    const date = validPostedDate(job);
    return date ? dateFormatter.format(date) : "";
  }

  /* الوقت المنقضي منذ النشر — يعتمد على تاريخ النشر الحقيقي فقط. */
  function postedSinceLabel(job) {
    const date = validPostedDate(job);
    if (!date) return "";
    const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
    if (days === 0) return "نُشر اليوم";
    if (days === 1) return "منذ يوم";
    if (days === 2) return "منذ يومين";
    if (days <= 10) return `منذ ${days} أيام`;
    if (days <= 13) return "منذ أسبوع";
    if (days <= 17) return "منذ أسبوعين";
    if (days < 30) return `منذ ${Math.floor(days / 7)} أسابيع`;
    const months = Math.floor(days / 30);
    if (months <= 1) return "منذ شهر";
    if (months === 2) return "منذ شهرين";
    return `منذ ${months} أشهر`;
  }

  function postedLabel(job) {
    const since = postedSinceLabel(job);
    if (!since) return "تاريخ النشر غير متوفر";
    const date = postedDateLabel(job);
    return date ? `${since} · ${date}` : since;
  }

  function setStatus(kind, message) {
    const box = $("dataStatus");
    if (!box) return;
    box.className = `data-status ${kind}`;
    box.textContent = message;
  }

  function showMessage(text) {
    const box = $("dataStatus");
    if (!box) return;
    box.className = "data-status error";
    box.innerHTML = `${escapeHtml(text)} <button type="button" class="retry-btn" id="retryBtn">إعادة المحاولة</button>`;
    $("retryBtn")?.addEventListener("click", () => loadJobs());
  }

  /* ------------------------------- عرض الوظائف ------------------------------- */

  function jobCard(job) {
    const saved = state.savedIds.has(job.id);
    const title = job.titleAr || job.title;
    const subtitle = job.titleAr ? `${job.company} · ${job.title}` : job.company;
    const experience = job.experienceAr ? `الخبرة: ${job.experienceAr}` : "الخبرة: غير محددة";
    const since = postedSinceLabel(job);
    const postedDate = postedDateLabel(job);
    const applyUrl = /^https?:\/\//i.test(job.applicationUrl || "") ? job.applicationUrl : "";
    const tags = [
      `<span class="job-tag type">${escapeHtml(job.cityAr)}</span>`,
      job.workModeAr ? `<span class="job-tag mode mode-${escapeHtml(job.workMode || "onsite")}">${escapeHtml(job.workModeAr)}</span>` : "",
      `<span class="job-tag experience">${escapeHtml(experience)}</span>`,
      `<span class="job-tag">${escapeHtml(job.typeAr)}</span>`,
      `<span class="job-tag">${escapeHtml(job.fieldAr)}</span>`,
      job.tamheer ? '<span class="job-tag tamheer">تمهير</span>' : "",
    ];
    if (job.salaryAr) tags.push(`<span class="job-tag salary-tag">${escapeHtml(job.salaryAr)}</span>`);

    return `<article class="job-card" data-job-id="${escapeHtml(job.id)}">
      <div class="job-top">
        <div class="job-identity">
          <span class="company-mark logo-blue">${escapeHtml(job.logo || "و")}</span>
          <div>
            <h3 class="job-title">${escapeHtml(title)}</h3>
            <span class="company-name">${escapeHtml(subtitle)}</span>
          </div>
        </div>
        <button class="save-job${saved ? " saved" : ""}" type="button" data-save="${escapeHtml(job.id)}" aria-pressed="${saved}" aria-label="${saved ? "إلغاء حفظ الوظيفة" : "حفظ الوظيفة في المفضلة"}">${saved ? "★" : "☆"}</button>
      </div>
      <div class="job-tags">${tags.filter(Boolean).join("")}</div>
      <div class="job-bottom">
        <span class="job-age">${escapeHtml(since || "تاريخ النشر غير متوفر")}${postedDate ? `<span class="job-date">${escapeHtml(postedDate)}</span>` : ""}</span>
        <span class="source-label" title="مصدر الوظيفة">المصدر: ${escapeHtml(job.sourceLabel)}</span>
        ${applyUrl ? `<a class="card-apply" href="${escapeHtml(applyUrl)}" target="_blank" rel="noopener noreferrer nofollow">تقديم مباشر ←</a>` : ""}
        <button class="details-button" type="button" data-details="${escapeHtml(job.id)}">التفاصيل ←</button>
      </div>
    </article>`;
  }

  function renderJobs() {
    const list = $("jobList");
    const empty = $("emptyState");
    if (!list) return;
    if (!state.jobs.length) {
      list.innerHTML = "";
      empty.hidden = false;
      $("resultsCount").textContent = "";
    } else {
      empty.hidden = true;
      list.innerHTML = state.jobs.map(jobCard).join("");
      const from = (state.page - 1) * state.pageSize + 1;
      const to = from + state.jobs.length - 1;
      $("resultsCount").textContent = `عرض ${from}–${to} من ${state.total} وظيفة`;
    }
    renderPagination();
  }

  function renderPagination() {
    const pagination = $("pagination");
    if (!pagination) return;
    const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
    pagination.hidden = pages <= 1;
    $("pageInfo").textContent = `صفحة ${state.page} من ${pages}`;
    $("prevPage").disabled = state.page <= 1;
    $("nextPage").disabled = state.page >= pages;
  }

  function renderFavorites() {
    const list = $("favoriteList");
    const empty = $("favoritesEmpty");
    if (!list) return;
    if (!state.user) {
      list.innerHTML = "";
      empty.hidden = false;
      empty.textContent = "سجّل الدخول لعرض الوظائف المحفوظة في حسابك.";
      return;
    }
    if (!state.savedJobs.length) {
      list.innerHTML = "";
      empty.hidden = false;
      empty.textContent = "لم تحفظ أي وظيفة بعد. اضغط رمز النجمة في أي وظيفة لإضافتها هنا.";
      return;
    }
    empty.hidden = true;
    list.innerHTML = state.savedJobs.map(jobCard).join("");
  }

  function renderCompanies(companies) {
    const box = $("companyList");
    if (!box) return;
    if (!companies?.length) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = companies
      .map(company => `<span><span class="company-symbol logo-blue">${escapeHtml(company.logo || "و")}</span>${escapeHtml(company.name)}</span>`)
      .join("");
  }

  function updateFacets(facets) {
    if (!facets) return;
    fillCitySelect($("location"), facets.cityGroups, facets.cities, "كل المدن");
    fillCitySelect($("cityFilter"), facets.cityGroups, facets.cities, "كل المدن");
    fillSelect($("fieldFilter"), facets.fields, "كل المجالات");
    fillSelect($("typeFilter"), facets.types, "كل أنواع التوظيف");
    fillSelect($("sourceFilter"), facets.sources, "كل المصادر");
    const modeSelect = $("modeFilter");
    if (modeSelect && Array.isArray(facets.modes)) {
      const counts = new Map(facets.modes.map(mode => [mode.value, mode.count]));
      Array.from(modeSelect.options).forEach(option => {
        if (!option.value) return;
        const count = counts.get(option.value) || 0;
        option.textContent = `${option.dataset.label || (option.dataset.label = option.textContent.replace(/\s*\(\d+\)$/, ""))} (${count})`;
      });
    }
  }

  function fillCitySelect(select, groups, cities, placeholder) {
    if (!select) return;
    const current = select.value;
    if (Array.isArray(groups) && groups.length) {
      const options = groups
        .map(group => `<optgroup label="${escapeHtml(group.label)}">${group.cities
          .map(city => `<option value="${escapeHtml(city.value)}">${escapeHtml(city.label)}${city.count ? ` (${city.count})` : ""}</option>`)
          .join("")}</optgroup>`)
        .join("");
      select.innerHTML = `<option value="">${placeholder}</option>${options}`;
    } else {
      fillSelect(select, cities, placeholder);
    }
    if (current) select.value = current;
  }

  function fillSelect(select, options, placeholder) {
    if (!select || !Array.isArray(options)) return;
    const current = select.value;
    const items = options
      .map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)} (${option.count})</option>`)
      .join("");
    select.innerHTML = `<option value="">${placeholder}</option>${items}`;
    if (current && options.some(option => option.value === current)) select.value = current;
  }

  /* --------------------------------- التحميل --------------------------------- */

  async function loadJobs({ scroll = false } = {}) {
    if (state.loading) return;
    state.loading = true;
    setStatus("loading", "جارٍ تحميل الوظائف من المصادر…");
    const params = new URLSearchParams({
      page: String(state.page),
      pageSize: String(state.pageSize),
      sort: state.sort,
    });
    for (const key of ["q", "city", "mode", "field", "type", "experience", "source"]) {
      if (state[key]) params.set(key, state[key]);
    }
    try {
      const result = await api(`/api/jobs?${params.toString()}`);
      state.jobs = Array.isArray(result.data) ? result.data : [];
      state.total = Number(result.total) || 0;
      if (state.page > 1 && !state.jobs.length) {
        state.page = Math.max(1, Math.ceil(state.total / state.pageSize));
        state.loading = false;
        return loadJobs();
      }
      renderJobs();
      updateFacets(result.facets);
      if (result.error) {
        setStatus("error", "تعذر تحديث بعض المصادر الآن. تُعرض الوظائف المتاحة من آخر تحديث ناجح.");
      } else if (state.total) {
        setStatus("live", `تُعرض ${state.total} وظيفة متاحة الآن، الأحدث أولًا.`);
      } else {
        setStatus("live", "لا توجد وظائف مطابقة للفلاتر الحالية. جرّب مدينة أو نوع دوام آخر.");
      }
      if (scroll) $("jobs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      state.jobs = [];
      renderJobs();
      showMessage(error.message || "تعذر تحميل الوظائف. تأكد من الاتصال ثم أعد المحاولة.");
    } finally {
      state.loading = false;
    }
  }

  async function loadMeta() {
    try {
      const meta = await api("/api/meta");
      const options = Array.isArray(meta.experienceOptions) ? meta.experienceOptions : [];
      const html = options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join("");
      $("experienceFilter").innerHTML = `<option value="">كل المستويات</option>${html}`;
      $("profileExperience").innerHTML = html;
    } catch {
      $("experienceFilter").innerHTML = '<option value="">كل المستويات</option>';
    }
  }

  async function loadCompanies() {
    try {
      const data = await api("/api/companies");
      renderCompanies(data.companies);
    } catch {
      renderCompanies([]);
    }
  }

  async function loadSession() {
    try {
      const data = await api("/api/auth/me");
      applySession(data.user, data.savedJobs);
    } catch {
      applySession(null, []);
    }
  }

  function applySession(user, savedJobs = []) {
    state.user = user || null;
    state.savedJobs = Array.isArray(savedJobs) ? savedJobs : [];
    state.savedIds = new Set(state.savedJobs.map(job => job.id));
    renderAccount();
    renderProfile();
    renderJobs();
    renderFavorites();
  }

  function renderAccount() {
    const loggedIn = Boolean(state.user);
    $("loginLink").hidden = loggedIn;
    $("signupLink").hidden = loggedIn;
    $("accountChip").hidden = !loggedIn;
    $("logoutBtn").hidden = !loggedIn;
    if (loggedIn) {
      $("accountName").textContent = state.user.name;
      $("accountAvatar").textContent = String(state.user.name || "م").trim().slice(0, 1);
    }
  }

  function renderProfile() {
    const form = $("profileForm");
    const guest = $("profileGuest");
    if (!form || !guest) return;
    if (!state.user) {
      form.hidden = true;
      guest.hidden = false;
      return;
    }
    guest.hidden = true;
    form.hidden = false;
    form.elements.name.value = state.user.name || "";
    form.elements.email.value = state.user.email || "";
    form.elements.city.value = state.user.city || "";
    form.elements.field.value = state.user.field || "";
    form.elements.experience.value = state.user.experience || "entry";
    form.elements.education.value = state.user.education || "";
    form.elements.skills.value = (state.user.skills || []).join("، ");
    form.elements.bio.value = state.user.bio || "";
    $("profileStatus").textContent = "";
  }

  /* -------------------------------- المفضلة -------------------------------- */

  async function toggleSave(jobId) {
    if (!state.user) {
      state.pendingSaveId = jobId;
      openAuth("login", "سجّل الدخول أو أنشئ حسابًا لحفظ الوظيفة في مفضلتك.");
      return;
    }
    const saved = state.savedIds.has(jobId);
    try {
      const result = saved
        ? await api(`/api/me/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" })
        : await api("/api/me/saved", { method: "POST", body: JSON.stringify({ jobId }) });
      state.savedJobs = result.savedJobs || [];
      state.savedIds = new Set(state.savedJobs.map(job => job.id));
      renderJobs();
      renderFavorites();
      updateDialogSave();
    } catch (error) {
      if (error.status === 401) {
        state.user = null;
        renderAccount();
        openAuth("login", "انتهت الجلسة. سجّل الدخول من جديد.");
        return;
      }
      showMessage(error.message || "تعذر تحديث المفضلة.");
    }
  }

  function updateDialogSave() {
    const button = $("dialogSave");
    const jobId = state.currentJob?.id || state.currentJobId;
    if (!button || !jobId) return;
    const saved = state.savedIds.has(jobId);
    button.textContent = saved ? "إزالة من المفضلة" : "حفظ في المفضلة";
    button.dataset.saved = saved ? "true" : "false";
  }

  /* ------------------------------ تفاصيل الوظيفة ------------------------------ */

  async function openJob(jobId) {
    const dialog = $("jobDialog");
    if (!dialog) return;
    state.currentJobId = jobId;
    state.currentJob = state.jobs.find(job => job.id === jobId)
      || state.savedJobs.find(job => job.id === jobId)
      || { id: jobId };
    const saveButton = $("dialogSave");
    if (saveButton) saveButton.disabled = true;
    updateDialogSave();
    $("dialogTitle").textContent = "جارٍ تحميل التفاصيل…";
    $("dialogCompany").textContent = "";
    $("dialogTags").innerHTML = "";
    $("dialogFacts").innerHTML = "";
    $("dialogDescription").textContent = "";
    $("dialogOriginal").textContent = "";
    $("applyButton").removeAttribute("href");
    $("applyButton").classList.add("disabled");
    $("applyNote").textContent = "";
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");

    try {
      const data = await api(`/api/jobs/${encodeURIComponent(jobId)}`);
      const job = data.job;
      state.currentJob = job;
      state.currentJobId = job.id;
      const saveButton = $("dialogSave");
      if (saveButton) saveButton.disabled = false;
      $("dialogTitle").textContent = job.titleAr || job.title;
      $("dialogCompany").textContent = job.titleAr ? `${job.company} · ${job.title}` : job.company;
      $("dialogLogo").textContent = job.logo || "و";
      $("dialogLogo").className = "company-mark logo-blue";
      $("dialogTags").innerHTML = [
        job.cityAr,
        job.workModeAr,
        job.typeAr,
        job.fieldAr,
        job.experienceAr,
        job.availabilityAr,
      ]
        .filter(Boolean)
        .map(tag => `<span>${escapeHtml(tag)}</span>`)
        .join("");
      $("dialogFacts").innerHTML = `
        <div><small>المدينة</small><b>${escapeHtml(job.cityAr)}</b></div>
        <div><small>نوع العمل</small><b>${escapeHtml(job.workModeAr || "غير محدد")}</b></div>
        <div><small>مستوى الخبرة</small><b>${escapeHtml(job.experienceAr || "غير محدد")}</b></div>
        <div><small>تاريخ النشر</small><b>${escapeHtml(postedLabel(job))}</b></div>
        <div><small>نوع التوظيف</small><b>${escapeHtml(job.typeAr)}</b></div>
        <div><small>المصدر</small><b>${escapeHtml(job.sourceLabel)}</b></div>
        ${job.salaryAr ? `<div><small>الراتب المذكور</small><b>${escapeHtml(job.salaryAr)}</b></div>` : ""}`;
      $("dialogDescription").textContent = job.descriptionAr || "";
      $("dialogOriginal").textContent = job.descriptionOriginal || "لا يتوفر نص إضافي من المصدر.";
      const apply = $("applyButton");
      apply.href = job.applicationUrl;
      apply.classList.remove("disabled");
      apply.innerHTML = `التقديم عبر ${escapeHtml(job.sourceLabelAr || job.sourceLabel)} <span>←</span>`;
      $("applyNote").innerHTML = `يفتح رابط الإعلان الأصلي على ${escapeHtml(job.sourceLabel)} في نافذة جديدة.`;
      updateDialogSave();
    } catch (error) {
      $("dialogTitle").textContent = "تعذر تحميل تفاصيل الوظيفة";
      $("dialogDescription").textContent = error.message;
    }
  }

  function closeDialog() {
    const dialog = $("jobDialog");
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  /* ------------------------------- الدخول والحساب ------------------------------- */

  function openAuth(tab = "login", message = "") {
    const dialog = $("authDialog");
    if (!dialog) return;
    switchAuthTab(tab);
    $("authError").textContent = message;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const form = tab === "signup" ? $("signupForm") : $("loginForm");
    form?.elements.email?.focus();
  }

  function closeAuth() {
    const dialog = $("authDialog");
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    $("authError").textContent = "";
  }

  function switchAuthTab(tab) {
    const isSignup = tab === "signup";
    $("loginForm").hidden = isSignup;
    $("signupForm").hidden = !isSignup;
    $("loginTab").classList.toggle("selected", !isSignup);
    $("signupTab").classList.toggle("selected", isSignup);
    $("loginTab").setAttribute("aria-selected", String(!isSignup));
    $("signupTab").setAttribute("aria-selected", String(isSignup));
    $("authTitle").textContent = isSignup ? "إنشاء حساب في مسار" : "تسجيل الدخول إلى مسار";
    $("authError").textContent = "";
  }

  async function handleAuthSubmit(event, mode) {
    event.preventDefault();
    const form = event.currentTarget;
    const errorBox = $("authError");
    errorBox.textContent = "";
    const payload = {
      email: form.elements.email.value.trim(),
      password: form.elements.password.value,
    };
    if (mode === "signup") {
      payload.name = form.elements.name.value.trim();
      payload.city = form.elements.city?.value.trim() || "";
    }
    if (!payload.email || !payload.password) {
      errorBox.textContent = "يرجى إكمال الحقول المطلوبة.";
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const data = await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      applySession(data.user, data.user?.savedJobs || []);
      closeAuth();
      form.reset();
      if (state.pendingSaveId) {
        const jobId = state.pendingSaveId;
        state.pendingSaveId = null;
        await toggleSave(jobId);
      }
      $("profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      errorBox.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  }

  async function handleLogout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* حتى لو فشل الطلب نُحدّث الواجهة */
    }
    applySession(null, []);
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $("profileStatus");
    status.textContent = "جارٍ الحفظ…";
    const payload = {
      name: form.elements.name.value.trim(),
      city: form.elements.city.value.trim(),
      field: form.elements.field.value.trim(),
      experience: form.elements.experience.value,
      education: form.elements.education.value.trim(),
      skills: form.elements.skills.value,
      bio: form.elements.bio.value,
    };
    try {
      const data = await api("/api/me", { method: "PATCH", body: JSON.stringify(payload) });
      state.user = data.user;
      state.savedJobs = data.user.savedJobs || state.savedJobs;
      state.savedIds = new Set(state.savedJobs.map(job => job.id));
      renderAccount();
      status.textContent = "تم حفظ بياناتك بنجاح.";
    } catch (error) {
      status.textContent = error.message;
    }
  }

  /* --------------------------------- الأحداث --------------------------------- */

  function syncCity(value) {
    state.city = value;
    $("location").value = value;
    $("cityFilter").value = value;
  }

  function readFilters() {
    state.mode = $("modeFilter")?.value || "";
    state.field = $("fieldFilter").value;
    state.type = $("typeFilter").value;
    state.experience = $("experienceFilter").value;
    state.source = $("sourceFilter").value;
    state.sort = $("sort").value || "newest";
    document.querySelectorAll(".filter-chip").forEach(chip => {
      chip.setAttribute("aria-pressed", String(chip.dataset.quick === state.experience));
      chip.classList.toggle("selected", chip.dataset.quick === state.experience);
    });
  }

  function resetFilters() {
    state.q = "";
    $("keyword").value = "";
    syncCity("");
    if ($("modeFilter")) $("modeFilter").value = "";
    state.mode = "";
    $("fieldFilter").value = "";
    $("typeFilter").value = "";
    $("experienceFilter").value = "";
    $("sourceFilter").value = "";
    $("sort").value = "newest";
    readFilters();
    state.page = 1;
    loadJobs({ scroll: true });
  }

  function bindEvents() {
    const runSearch = () => {
      state.q = $("keyword").value.trim();
      state.page = 1;
      loadJobs({ scroll: true });
    };

    $("searchButton")?.addEventListener("click", runSearch);
    $("keyword")?.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        runSearch();
      }
    });
    $("keyword")?.addEventListener("input", debounce(runSearch, 450));

    $("location")?.addEventListener("change", event => {
      syncCity(event.target.value);
      state.page = 1;
      loadJobs();
    });
    $("cityFilter")?.addEventListener("change", event => {
      syncCity(event.target.value);
      state.page = 1;
      loadJobs();
    });

    $("modeFilter")?.addEventListener("change", event => {
      state.mode = event.target.value;
      state.page = 1;
      loadJobs();
    });

    for (const id of ["fieldFilter", "typeFilter", "experienceFilter", "sourceFilter", "sort"]) {
      $(id)?.addEventListener("change", () => {
        readFilters();
        state.page = 1;
        loadJobs();
      });
    }

    $("clearFilters")?.addEventListener("click", resetFilters);
    $("allJobs")?.addEventListener("click", event => {
      event.preventDefault();
      resetFilters();
    });

    document.querySelectorAll(".filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        const value = chip.dataset.quick;
        $("experienceFilter").value = state.experience === value ? "" : value;
        readFilters();
        state.page = 1;
        loadJobs({ scroll: true });
      });
    });

    $("prevPage")?.addEventListener("click", () => {
      if (state.page <= 1) return;
      state.page -= 1;
      loadJobs({ scroll: true });
    });
    $("nextPage")?.addEventListener("click", () => {
      state.page += 1;
      loadJobs({ scroll: true });
    });

    document.addEventListener("click", event => {
      const saveButton = event.target.closest("[data-save]");
      if (saveButton) {
        event.preventDefault();
        event.stopPropagation();
        toggleSave(saveButton.dataset.save);
        return;
      }
      const detailsButton = event.target.closest("[data-details]");
      if (detailsButton) {
        event.preventDefault();
        openJob(detailsButton.dataset.details);
        return;
      }
      const applyLink = event.target.closest("a.card-apply");
      if (applyLink) return;
      const card = event.target.closest(".job-card");
      if (card?.dataset.jobId) openJob(card.dataset.jobId);    });

    $("closeDialog")?.addEventListener("click", closeDialog);
    $("jobDialog")?.addEventListener("click", event => {
      if (event.target === $("jobDialog")) closeDialog();
    });
    $("dialogSave")?.addEventListener("click", () => {
      const jobId = state.currentJob?.id || state.currentJobId;
      if (jobId) toggleSave(jobId);
    });

    $("loginLink")?.addEventListener("click", event => {
      event.preventDefault();
      openAuth("login");
    });
    $("signupLink")?.addEventListener("click", event => {
      event.preventDefault();
      openAuth("signup");
    });
    $("profileLoginBtn")?.addEventListener("click", () => openAuth("login"));
    $("closeAuth")?.addEventListener("click", closeAuth);
    $("authDialog")?.addEventListener("click", event => {
      if (event.target === $("authDialog")) closeAuth();
    });
    document.querySelectorAll("[data-auth-tab]").forEach(tab => {
      tab.addEventListener("click", () => switchAuthTab(tab.dataset.authTab));
    });
    $("loginForm")?.addEventListener("submit", event => handleAuthSubmit(event, "login"));
    $("signupForm")?.addEventListener("submit", event => handleAuthSubmit(event, "signup"));
    $("logoutBtn")?.addEventListener("click", handleLogout);
    $("profileForm")?.addEventListener("submit", handleProfileSubmit);

    const menuToggle = document.querySelector(".menu-toggle");
    const nav = $("mainNav");
    menuToggle?.addEventListener("click", () => {
      const open = nav.classList.toggle("mobile-open");
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
    });
    nav?.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        nav.classList.remove("mobile-open");
        menuToggle?.setAttribute("aria-expanded", "false");
        nav.querySelectorAll("a").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
      });
    });
  }

  function init() {
    bindEvents();
    loadMeta();
    loadSession();
    loadJobs();
    loadCompanies();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
