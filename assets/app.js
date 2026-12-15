/* ============================================================
   أمان AI — واجهة التطبيق
   ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var LS_AI = "aman.ai.config.v1";
  var AI_DEFAULT = {
    endpoint: "https://aman-ai-eg.netlify.app/.netlify/functions/analyze",
    model: "llama-3.3-70b-versatile",
    key: ""
  };
  var LS_HISTORY = "aman.history.v1";

  /* ---------------- tabs ---------------- */

  var tabs = $$(".tab");
  var panels = $$(".panel");

  function showTab(name) {
    tabs.forEach(function (t) {
      var on = t.dataset.tab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) { p.hidden = p.dataset.kind !== name; });
    $$(".nav-link").forEach(function (n) { n.classList.toggle("is-active", name === "msg" && n.getAttribute("href") === "#analyzer"); });
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function () { showTab(t.dataset.tab); });
    t.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      var i = tabs.indexOf(t);
      var next = e.key === "ArrowLeft" ? (i + 1) % tabs.length : (i - 1 + tabs.length) % tabs.length;
      tabs[next].focus();
      showTab(tabs[next].dataset.tab);
    });
  });

  /* ---------------- counters ---------------- */

  function wireCounter(inputId, counterId, clearId) {
    var input = $("#" + inputId), counter = $("#" + counterId), clear = $("#" + clearId);
    function sync() {
      var n = input.value.length;
      counter.textContent = n.toLocaleString("en-US") + " / 5,000";
      clear.hidden = n === 0;
    }
    input.addEventListener("input", sync);
    clear.addEventListener("click", function () {
      input.value = "";
      sync();
      input.focus();
    });
    sync();
    return input;
  }

  var msgInput = wireCounter("msg-input", "msg-counter", "msg-clear");
  var linkInput = wireCounter("link-input", "link-counter", "link-clear");

  /* ---------------- small DOM helpers ---------------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function section(title, contentNode) {
    var s = el("div", "result-section");
    if (title) s.appendChild(el("h4", null, title));
    s.appendChild(contentNode);
    return s;
  }

  function list(items) {
    var ul = el("ul");
    (items || []).forEach(function (i) { ul.appendChild(el("li", null, i)); });
    return ul;
  }

  function para(text) { return el("p", null, text); }

  function clearResults(host) { host.innerHTML = ""; }

  var LEVEL_TEXT = {
    high: { title: "خطورة عالية — غالبًا محاولة احتيال", cls: "is-high" },
    medium: { title: "خطورة متوسطة — مؤشرات تستدعي الحذر", cls: "is-medium" },
    low: { title: "خطورة منخفضة — لا مؤشرات قوية" }
  };

  var ICON_WARN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l8.6 15.2H3.4L12 3.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9.6v4.2M12 16.3v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var ICON_INFO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v5M12 7.9v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var ICON_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 12.2l2.6 2.6 5-5.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function levelIcon(level) {
    if (level === "high") return ICON_WARN;
    if (level === "medium") return ICON_INFO;
    return ICON_OK;
  }

  function resultHead(level, titleText, badgeText) {
    var head = el("div", "result-head");
    var lv = el("div", "result-level");
    lv.innerHTML = levelIcon(level);
    lv.appendChild(el("span", null, titleText));
    head.appendChild(lv);
    if (badgeText) head.appendChild(el("span", "result-badge", badgeText));
    return head;
  }

  function actionsBar(host, textForCopy) {
    var bar = el("div", "result-actions");
    var copy = el("button", "btn btn-secondary");
    copy.type = "button";
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 6.6V5.4A1.4 1.4 0 0 0 13.6 4H5.4A1.4 1.4 0 0 0 4 5.4v8.2A1.4 1.4 0 0 0 5.4 15h1.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span>نسخ</span>';
    copy.addEventListener("click", function () {
      var text = textForCopy();
      var done = function () { copy.lastChild.textContent = "تم النسخ"; setTimeout(function () { copy.lastChild.textContent = "نسخ"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else { fallbackCopy(text); done(); }
    });

    var dl = el("button", "btn btn-secondary");
    dl.type = "button";
    dl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10M8 10.4l4 4 4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>تنزيل</span>';
    dl.addEventListener("click", function () {
      var blob = new Blob(["\ufeff" + textForCopy()], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "aman-ai-report.txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });

    var pr = el("button", "btn btn-secondary");
    pr.type = "button";
    pr.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5M7 18H5.4A1.4 1.4 0 0 1 4 16.6v-4.2A1.4 1.4 0 0 1 5.4 11h13.2A1.4 1.4 0 0 1 20 12.4v4.2A1.4 1.4 0 0 1 18.6 18H17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="7" y="15" width="10" height="5.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span>طباعة</span>';
    pr.addEventListener("click", function () { window.print(); });

    var again = el("button", "btn btn-secondary");
    again.type = "button";
    again.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M3.6 4.8v4.4h4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>تحليل جديد</span>';
    again.addEventListener("click", function () {
      clearResults(host);
      var panel = host.closest(".panel");
      var field = $(".field", panel);
      if (field) { field.value = ""; field.dispatchEvent(new Event("input")); field.focus(); }
    });

    bar.appendChild(copy);
    bar.appendChild(dl);
    bar.appendChild(pr);
    bar.appendChild(again);
    return bar;
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }

  /* ---------------- history ---------------- */

  function readHistory() {
    try { return JSON.parse(localStorage.getItem(LS_HISTORY) || "[]"); } catch (e) { return []; }
  }

  function historyEnabled() {
    try { return localStorage.getItem(LS_HISTORY + ".on") === "1"; } catch (e) { return false; }
  }

  function recordHistory(kind, level) {
    if (!historyEnabled()) return;
    var arr = readHistory();
    arr.unshift({ t: Date.now(), kind: kind, level: level });
    try { localStorage.setItem(LS_HISTORY, JSON.stringify(arr.slice(0, 30))); } catch (e) { /* ignore */ }
    renderHistory();
  }

  var LEVEL_AR = { high: "مرتفعة", medium: "متوسطة", low: "منخفضة" };

  function renderHistory() {
    var box = $("#history-body");
    var list_ = readHistory();
    box.innerHTML = "";
    if (!list_.length) {
      box.appendChild(el("p", "history-empty", "لا توجد تحليلات محفوظة على هذا الجهاز بعد."));
      return;
    }
    var ul = el("ul", "history-list");
    list_.forEach(function (row) {
      var li = el("li", "history-item");
      var d = new Date(row.t);
      var when = d.toLocaleDateString("ar-EG", { day: "2-digit", month: "2-digit" }) + " · " + d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
      li.appendChild(el("span", null, (row.kind === "link" ? "فحص رابط" : "فحص رسالة") + " — " + when));
      var lv = el("span", "lv " + row.level, "خطورة " + (LEVEL_AR[row.level] || row.level));
      li.appendChild(lv);
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  var histToggle = $("#history-toggle");
  histToggle.checked = historyEnabled();
  $("#history-body").hidden = !histToggle.checked;
  histToggle.addEventListener("change", function () {
    try { localStorage.setItem(LS_HISTORY + ".on", histToggle.checked ? "1" : "0"); } catch (e) { /* ignore */ }
    $("#history-body").hidden = !histToggle.checked;
    if (histToggle.checked) renderHistory();
  });
  if (histToggle.checked) renderHistory();

  /* ---------------- local rule results ---------------- */

  function renderLocalMessage(host, text) {
    var deep = $("#msg-deep").checked;
    var res = window.AmanRules.analyzeMessage(text, deep);
    clearResults(host);
    if (!res) return;

    var meta = LEVEL_TEXT[res.level];
    var card = el("div", "result " + meta.cls);
    card.appendChild(resultHead(res.level, meta.title, null));

    if (res.findings.length) {
      var ul = el("ul");
      res.findings.forEach(function (f) {
        var li = el("li", null, f.label);
        if (f.sample && f.sample.length <= 90) li.appendChild(el("span", "quote-line", "«" + f.sample + "»"));
        ul.appendChild(li);
      });
      card.appendChild(section("المؤشرات التي تم رصدها:", ul));
    } else {
      card.appendChild(section("المؤشرات التي تم رصدها:", para("لم تُرصد مؤشرات معروفة في القواعد المحلية. ده مش ضمان إن الرسالة سليمة، خصوصًا لو جاية من مصدر مش معروف.")));
    }

    if (res.linkResults.length) {
      var wrap = el("div");
      wrap.appendChild(para("الروابط غير قابلة للنقر ولم تُفتح. الفحص شكلي فقط (النطاق والتهجئة)، ولم يُجرَ فحص سمعة عبر الإنترنت."));
      res.linkResults.forEach(function (l) {
        if (!l.res || !l.res.valid) return;
        var item = el("div", "link-item");
        item.appendChild(el("span", "url", l.res.display));
        var reasons = l.res.findings.map(function (f) { return f.text; }).join(" ");
        item.appendChild(el("span", "reason", reasons || "لا مؤشرات شكلية واضحة على هذا الرابط."));
        wrap.appendChild(item);
      });
      card.appendChild(section("الروابط المستخرجة", wrap));
    }

    if (res.level !== "low") {
      var steps = ["لا تضغط على أي رابط في الرسالة قبل التحقق من المصدر.",
        "اتصل بالجهة على الرقم المطبوع على بطاقتك أو الموقع الرسمي.",
        "لا تشارك كلمة مرور أو رمز تحقق مع أي شخص.",
        "لو أدخلت بياناتك فعلًا، تواصل مع البنك فورًا لتأمين الحساب."];
      card.appendChild(section("ماذا تفعل الآن", list(steps)));
    }

    card.appendChild(el("p", "result-foot", "نتيجة تجريبية بقواعد محلية داخل متصفحك، وليست تحليلًا بالذكاء الاصطناعي. لم يُرسل أي نص خارج جهازك."));
    card.appendChild(actionsBar(host, function () { return localText("رسالة", res); }));
    host.appendChild(card);
    recordHistory("msg", res.level);
  }

  function renderLocalLink(host, text) {
    var res = window.AmanRules.analyzeLink(text);
    clearResults(host);
    if (!res) return;

    if (!res.valid) {
      host.appendChild(el("p", "error-box", "مش قادر أقرأ الرابط ده كنطاق صالح. جرّب تكتبه بالشكل example.com أو https://example.com."));
      return;
    }

    var meta = LEVEL_TEXT[res.level];
    var card = el("div", "result " + meta.cls);
    card.appendChild(resultHead(res.level, meta.title, null));

    var rows = el("div");
    var kv = el("p");
    kv.appendChild(el("b", null, "النطاق: "));
    kv.appendChild(document.createTextNode(res.domain));
    rows.appendChild(kv);
    rows.appendChild(para("الفحص شكلي فقط: لم يُفتح الرابط ولم يُجرَ فحص سمعة عبر الإنترنت، ووجود رابط وحده ليس دليلًا على الاحتيال."));
    card.appendChild(section("ملخص الفحص", rows));

    if (res.findings.length) {
      card.appendChild(section("المؤشرات التي تم رصدها:", list(res.findings.map(function (f) { return f.text; }))));
    } else {
      card.appendChild(section("المؤشرات التي تم رصدها:", para("لا مؤشرات شكلية واضحة في القواعد المحلية. لسه لازم تتأكد من المصدر بنفسك قبل أي إدخال بيانات.")));
    }

    if (res.level !== "low") {
      card.appendChild(section("ماذا تفعل الآن", list([
        "لا تفتح الرابط من الرسالة؛ ادخل على الموقع بكتابة العنوان الرسمي بنفسك.",
        "لو الرابط بيدّعي إنه بنك أو شركة شحن، اتصل بالجهة على رقمها الرسمي.",
        "متدخلش كلمة مرور ولا بيانات بطاقة على صفحة وصلت لها من رسالة."
      ])));
    }

    card.appendChild(el("p", "result-foot", "نتيجة تجريبية بقواعد محلية داخل متصفحك، وليست تحليلًا بالذكاء الاصطناعي. لم يُرسل أي نص خارج جهازك."));
    card.appendChild(actionsBar(host, function () { return localText("رابط", res); }));
    host.appendChild(card);
    recordHistory("link", res.level);
  }

  function localText(kind, res) {
    var lines = ["أمان AI — فحص سريع بالقواعد المحلية", "النوع: " + kind, "المستوى: " + LEVEL_TEXT[res.level].title, ""];
    if (res.findings && res.findings.length) {
      lines.push("المؤشرات:");
      res.findings.forEach(function (f) { lines.push("- " + (f.text || f.label) + (f.sample ? " («" + f.sample + "»)" : "")); });
    } else { lines.push("لا مؤشرات معروفة في القواعد المحلية."); }
    if (res.linkResults && res.linkResults.length) {
      lines.push("", "الروابط:");
      res.linkResults.forEach(function (l) { if (l.res && l.res.valid) lines.push("- " + l.res.display); });
    }
    lines.push("", "نتيجة تجريبية بقواعد محلية داخل المتصفح، وليست تحليلًا بالذكاء الاصطناعي.");
    return lines.join("\n");
  }

  /* ---------------- examples ---------------- */

  var EXAMPLES = {
    bank: "تم إيقاف حسابك البنكي مؤقتًا. حدّث بياناتك فورًا عبر الرابط التالي لتجنب إغلاق الحساب: https://example.com/verify",
    prize: "مبروك! فزت بجائزة 50,000 جنيه في السحب السنوي. أرسل بيانات بطاقتك خلال 24 ساعة لاستلام الجائزة.",
    shipment: "شحنتك متأخرة في الجمارك. ادفع رسوم التخليص 45 جنيه عبر الرابط خلال 24 ساعة وإلا سيتم إرجاع الطرد: http://dhl-track.xyz/pay",
    normal: "أهلًا أنس، المحاضرة اتأجلت للساعة 11 بكرة. لو محتاج السلايدات قولي وأبعتها.",
    "link-demo": "https://example.com",
    "link-typo": "http://paypa1-secure-login.verify-account.top/confirm?id=88213"
  };

  $$("[data-example]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.dataset.example;
      var target = key.indexOf("link") === 0 ? linkInput : msgInput;
      target.value = EXAMPLES[key] || "";
      target.dispatchEvent(new Event("input"));
      target.focus();
      clearResults(key.indexOf("link") === 0 ? $("#link-results") : $("#msg-results"));
    });
  });

  /* ---------------- AI config ---------------- */

  function getAIConfig() {
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem(LS_AI) || "null"); } catch (e) { stored = null; }
    if (!stored || typeof stored !== "object") {
      return { endpoint: AI_DEFAULT.endpoint, model: AI_DEFAULT.model, key: "" };
    }
    return {
      endpoint: String(stored.endpoint || "").trim() || AI_DEFAULT.endpoint,
      model: String(stored.model || "").trim() || AI_DEFAULT.model,
      key: String(stored.key || "").trim()
    };
  }

  var aiEndpoint = $("#ai-endpoint"), aiModel = $("#ai-model"), aiKey = $("#ai-key"), aiStatus = $("#ai-status");

  (function fillSettings() {
    var cfg = getAIConfig();
    if (!cfg) return;
    aiEndpoint.value = cfg.endpoint || "";
    aiModel.value = cfg.model || "";
    aiKey.value = cfg.key || "";
    aiStatus.textContent = "الإعدادات محفوظة على هذا الجهاز.";
  })();

  $("#ai-save").addEventListener("click", function () {
    var cfg = {
      endpoint: (aiEndpoint.value || "").trim() || AI_DEFAULT.endpoint,
      model: (aiModel.value || "").trim(),
      key: (aiKey.value || "").trim()
    };
    if (!cfg.model) {
      aiStatus.style.color = "#f88b7c";
      aiStatus.textContent = "لازم تدخل اسم الموديل قبل الحفظ.";
      return;
    }
    try {
      localStorage.setItem(LS_AI, JSON.stringify(cfg));
      aiStatus.style.color = "";
      aiStatus.textContent = "تم الحفظ. التحليل بالذكاء الاصطناعي جاهز للاستخدام على هذا المتصفح.";
    } catch (e) {
      aiStatus.style.color = "#f88b7c";
      aiStatus.textContent = "المتصفح رفض حفظ الإعدادات (يمكن يكون التخزين معطّلًا).";
    }
  });

  $("#ai-forget").addEventListener("click", function () {
    try { localStorage.removeItem(LS_AI); } catch (e) { /* ignore */ }
    aiEndpoint.value = ""; aiModel.value = ""; aiKey.value = "";
    aiStatus.style.color = "";
    aiStatus.textContent = "تم حذف المفتاح والإعدادات من هذا المتصفح.";
  });

  /* ---------------- AI request ---------------- */

  function systemPrompt(kind, deep) {
    var schema = '{"risk_level":"مرتفعة|متوسطة|منخفضة","confidence":"مرتفعة|متوسطة|منخفضة","classification":"احتيال محتمل|مشبوه|يبدو سليمًا","summary":"...","sender_goal":"...","claimed_entity":"...","data_targeted":["..."],"psychological_tactics":[{"name":"...","quote":"..."}],"evidence":["..."],"suspicious_signals":["..."],"links":[{"url":"...","reason":"..."}],"missing_evidence":["..."],"next_steps":["..."],"confidence_reason":"...","verdict":"..."}';
    var head = kind === "link"
      ? "أنت محلل أمني عربي خبير في كشف صفحات التصيّد. حلّل الرابط النصي التالي دون فتحه ودون افتراض محتواه. اعتمد فقط على شكل النطاق والمسار والتهجئة. "
      : "أنت محلل أمني عربي خبير في كشف رسائل الاحتيال. حلّل نص الرسالة التالي. ";
    var deepNote = deep ? "افحص أيضًا الأساليب النفسية والجهة المدّعاة والبيانات المستهدفة بتفصيل." : "";
    return head + deepNote + " اكتب كل القيم بالعربية الفصحى المبسطة. لا تخترع معلومات غير موجودة، ولو الدليل ضعيف قل ذلك في missing_evidence. أعد JSON فقط بدون أي نص إضافي أو Markdown، بنفس هذه المفاتيح: " + schema;
  }

  function parseJsonLoose(text) {
    var t = String(text || "").trim();
    t = t.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try { return JSON.parse(t); } catch (e) { /* continue */ }
    var i = t.indexOf("{"), j = t.lastIndexOf("}");
    if (i !== -1 && j > i) {
      try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { /* ignore */ }
    }
    return null;
  }

  function showAiNotice(host) {
    clearResults(host);
    var box = el("div", "notice");
    box.appendChild(el("h4", null, "التحليل بالذكاء الاصطناعي غير مُهيّأ على هذا الموقع"));
    box.appendChild(el("p", null, "التحليل بالذكاء الاصطناعي بيشتغل من خلال سيرفر الموقع، ومش محتاج مفتاح من عندك. لو السيرفر مش متاح دلوقتي، استخدم الفحص السريع بالقواعد المحلية اللي بيعمل بدون إنترنت، أو أضف مفتاحك الخاص من تبويب «خصوصيتك أولًا»."));
    var btn = el("button", "btn btn-secondary btn-sm", "افتح الإعدادات");
    btn.type = "button";
    btn.addEventListener("click", function () {
      showTab("priv");
      var d = $("#ai-settings");
      if (d) { d.open = true; d.scrollIntoView({ block: "center" }); }
      $("#ai-key").focus();
    });
    box.appendChild(btn);
    host.appendChild(box);
  }

  function renderAiResult(host, data, cfg, kind, rawText) {
    clearResults(host);
    if (!data) {
      var box = el("div", "notice");
      box.appendChild(el("h4", null, "رد المزوّد لم يكن JSON مفهومًا"));
      box.appendChild(para("دي استجابة الموديل كما وصلت، بدون أي تعديل:"));
      var pre = el("pre");
      pre.style.whiteSpace = "pre-wrap";
      pre.style.direction = "rtl";
      pre.textContent = String(rawText || "").slice(0, 4000);
      box.appendChild(pre);
      host.appendChild(box);
      return;
    }

    var lvlWord = String(data.risk_level || "").trim();
    var level = /مرتفع/.test(lvlWord) ? "high" : /متوسط/.test(lvlWord) ? "medium" : /منخفض/.test(lvlWord) ? "low" : "medium";
    var meta = LEVEL_TEXT[level];

    var card = el("div", "result " + meta.cls);
    card.appendChild(resultHead(level, "خطورة " + (lvlWord || meta.title), data.confidence ? "الثقة: " + data.confidence : null));

    if (data.classification) {
      var p = el("p", "result-label");
      p.appendChild(el("b", null, "التصنيف: "));
      p.appendChild(document.createTextNode(data.classification));
      card.appendChild(p);
    }

    if (data.summary) card.appendChild(section("ملخص الرسالة", para(data.summary)));
    if (data.sender_goal) card.appendChild(section("الهدف المحتمل للمرسل", para(data.sender_goal)));

    if (data.claimed_entity) {
      var ent = el("div");
      ent.appendChild(para(data.claimed_entity));
      ent.appendChild(el("p", "quote-line", "لا يمكن التحقق من هوية المرسل الحقيقية من النص."));
      card.appendChild(section("الجهة التي تدّعي تمثيلها", ent));
    }

    if (Array.isArray(data.data_targeted) && data.data_targeted.length) {
      card.appendChild(section("البيانات التي يحاول الحصول عليها", list(data.data_targeted)));
    }

    if (Array.isArray(data.psychological_tactics) && data.psychological_tactics.length) {
      var psy = el("div");
      data.psychological_tactics.forEach(function (t) {
        var name = typeof t === "string" ? t : (t.name || "");
        psy.appendChild(el("p", null, "• " + name));
        if (t && t.quote) psy.appendChild(el("p", "quote-line", "«" + t.quote + "»"));
      });
      card.appendChild(section("الأساليب النفسية المستخدمة", psy));
    }

    if (Array.isArray(data.evidence) && data.evidence.length) {
      card.appendChild(section("الأدلة النصية", list(data.evidence)));
    }

    if (Array.isArray(data.suspicious_signals) && data.suspicious_signals.length) {
      var tags = el("div", "tag-list");
      data.suspicious_signals.forEach(function (s) { tags.appendChild(el("span", "tag", String(s))); });
      card.appendChild(section("العلامات المشبوهة", tags));
    }

    if (Array.isArray(data.links) && data.links.length) {
      var lw = el("div");
      lw.appendChild(para("غير قابلة للنقر ولم تُفتح. الفحص شكلي فقط (النطاق والتهجئة)، ولم يُجرَ فحص سمعة عبر الإنترنت."));
      data.links.forEach(function (l) {
        var item = el("div", "link-item");
        item.appendChild(el("span", "url", typeof l === "string" ? l : (l.url || "")));
        if (l && l.reason) item.appendChild(el("span", "reason", l.reason));
        lw.appendChild(item);
      });
      card.appendChild(section("الروابط المستخرجة", lw));
    }

    if (Array.isArray(data.missing_evidence) && data.missing_evidence.length) {
      card.appendChild(section("أدلة ناقصة لا يمكن التأكد منها", list(data.missing_evidence)));
    }

    if (Array.isArray(data.next_steps) && data.next_steps.length) {
      card.appendChild(section("ماذا تفعل الآن", list(data.next_steps)));
    }

    if (data.confidence_reason) card.appendChild(section("مستوى الثقة", para(data.confidence_reason)));
    if (data.verdict) card.appendChild(section("النتيجة النهائية", para(data.verdict)));

    card.appendChild(actionsBar(host, function () { return aiText(data, cfg); }));
    card.appendChild(el("p", "result-foot", "تحليل بالذكاء الاصطناعي (" + modelShown(cfg) + ") وقد يخطئ؛ تحقّق دائمًا من المصدر الرسمي. لا يُحفظ النص أو النتيجة."));
    host.appendChild(card);

    if (kind === "msg" || kind === "link") recordHistory(kind, level);
  }

  function aiText(data, cfg) {
    var out = ["أمان AI — تحليل بالذكاء الاصطناعي", "الموديل: " + modelShown(cfg), ""];
    var order = [
      ["risk_level", "مستوى الخطورة"], ["confidence", "الثقة"], ["classification", "التصنيف"],
      ["summary", "ملخص الرسالة"], ["sender_goal", "الهدف المحتمل للمرسل"], ["claimed_entity", "الجهة التي تدّعي تمثيلها"]
    ];
    order.forEach(function (o) { if (data[o[0]]) out.push(o[1] + ": " + data[o[0]]); });
    function arr(k, label) {
      if (!Array.isArray(data[k]) || !data[k].length) return;
      out.push("", label + ":");
      data[k].forEach(function (i) {
        if (typeof i === "string") out.push("- " + i);
        else if (i && i.url) out.push("- " + i.url + (i.reason ? " — " + i.reason : ""));
        else if (i && i.name) out.push("- " + i.name + (i.quote ? " («" + i.quote + "»)" : ""));
      });
    }
    arr("data_targeted", "البيانات المستهدفة");
    arr("psychological_tactics", "الأساليب النفسية");
    arr("evidence", "الأدلة النصية");
    arr("suspicious_signals", "العلامات المشبوهة");
    arr("links", "الروابط");
    arr("missing_evidence", "أدلة ناقصة");
    arr("next_steps", "ماذا تفعل الآن");
    if (data.confidence_reason) out.push("", "مستوى الثقة: " + data.confidence_reason);
    if (data.verdict) out.push("", "النتيجة النهائية: " + data.verdict);
    out.push("", "تحليل بالذكاء الاصطناعي وقد يخطئ؛ تحقّق دائمًا من المصدر الرسمي.");
    return out.join("\n");
  }

  var AI_TIMEOUT_MS = 30000;
  var APP_BUILD = "2026-12-15e";

  function modelShown(cfg) {
    if (cfg && (cfg.key || (cfg.endpoint && cfg.endpoint !== AI_DEFAULT.endpoint))) {
      return cfg.model || "غير محدد";
    }
    return "موديل سيرفر الموقع";
  }

  function aiHost(endpoint) {
    try { return new URL(endpoint).host; } catch (e) { return String(endpoint || ""); }
  }

  function aiServerMessage(body) {
    var msg = body;
    try {
      var j = JSON.parse(body);
      msg = (j.error && (j.error.message || j.error.code)) || j.message || body;
    } catch (e) { /* keep raw */ }
    return String(msg || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
  }

  function arCount(n, one, two, few) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + " " + few;
    return n + " " + one;
  }

  function dailyLimitInfo(seconds) {
    var body;
    if (seconds && seconds > 0) {
      var h = Math.floor(seconds / 3600);
      var m = Math.round((seconds % 3600) / 60);
      var when = h > 0
        ? (arCount(h, "ساعة", "ساعتين", "ساعات") + (m > 0 ? " و" + arCount(m, "دقيقة", "دقيقتين", "دقايق") : ""))
        : arCount(m, "دقيقة", "دقيقتين", "دقايق");
      body = "الحد اليومي للتحليل بالذكاء الاصطناعي خلص عند المزوّد، وبيتجدد تلقائيًا بعد حوالي " + when + ". مفيش حاجة تعملها غير إنك تستنى التجديد. وفي الوقت ده الفحص السريع بالقواعد المحلية شغال من غير إنترنت وبيطلع نتيجة فورًا.";
    } else {
      body = "الحد اليومي للتحليل بالذكاء الاصطناعي خلص عند المزوّد، وبيتجدد تلقائيًا خلال ساعات. مفيش حاجة تعملها غير إنك تستنى التجديد. وفي الوقت ده الفحص السريع بالقواعد المحلية شغال من غير إنترنت وبيطلع نتيجة فورًا.";
    }
    return { title: "الحد اليومي للتحليل خلص", body: body, local: true };
  }

  function aiErrorInfo(status) {
    if (status === 429) return {
      title: "الخدمة مشغولة دلوقتي",
      body: "عدد الطلبات على الموديل اتعدّى الحد المسموح مؤقتًا. استنى دقيقة وجرّب تاني."
    };
    if (status === 401 || status === 403) return {
      title: "السيرفر رفض الطلب",
      body: "لو بتستخدم مزوّدك الخاص، اتأكد من المفتاح واسم الموديل. ولو بتستخدم سيرفر الموقع، اضغط «حذف المفتاح» في تبويب «خصوصيتك أولًا» وجرّب تاني."
    };
    if (status === 400) return {
      title: "الموديل مش قادر يطلّع تحليل للرسالة دي",
      body: "جرّب تقصّر النص شوية أو تشيل الرموز الغريبة، وبعدين جرّب تاني. ولو الرسالة قصيرة، جرّب تاني بعد شوية."
    };
    if (status === 404) return {
      title: "مسار التحليل مش موجود",
      body: "عنوان السيرفر اللي الصفحة بتبعت له مش شغال. لو كنت غيّرت الإعدادات، ارجّعها من تبويب «خصوصيتك أولًا»."
    };
    if (status === 413) return {
      title: "الرسالة أطول من المسموح",
      body: "قصّر النص شوية وجرّب تاني."
    };
    if (status >= 500) return {
      title: "السيرفر مش راضي يرد",
      body: "غالبًا ضغط أو مشكلة مؤقتة عند مزوّد الخدمة. جرّب تاني بعد شوية."
    };
    return {
      title: "تعذّر إكمال التحليل",
      body: "حصل خطأ غير متوقع وقت التحليل. جرّب تاني، ولو المشكلة مستمرة استخدم الفحص السريع بالقواعد المحلية."
    };
  }

  function scrollToResults(host) {
    try {
      var r = host.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight - 140) {
        host.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } catch (e) { /* ignore */ }
  }

  function showAiError(host, info, detail, retry) {
    clearResults(host);
    var box = el("div", "error-box");
    var head = el("div", null, info.title);
    head.style.fontWeight = "600";
    head.style.marginBottom = "6px";
    box.appendChild(head);
    box.appendChild(para(info.body));
    if (detail) {
      var d = el("div", null, detail);
      d.style.fontSize = "0.78rem";
      d.style.opacity = "0.75";
      d.style.marginTop = "6px";
      d.style.wordBreak = "break-word";
      box.appendChild(d);
    }
    if (info.local) {
      var localBtn = el("button", "btn btn-secondary btn-sm", "افحص بالقواعد المحلية");
      localBtn.type = "button";
      localBtn.style.marginInlineEnd = "8px";
      localBtn.addEventListener("click", function () {
        var target = document.querySelector(host === linkResults ? "#link-local" : "#msg-local");
        if (target) target.click();
      });
      box.appendChild(localBtn);
    }
    var btn = el("button", "btn btn-secondary btn-sm", info.local ? "جرّب تاني بعد التجديد" : "جرّب تاني");
    btn.type = "button";
    btn.addEventListener("click", retry);
    box.appendChild(btn);
    host.appendChild(box);
    scrollToResults(host);
  }

  function runAI(host, text, kind, deep, button) {
    var cfg = getAIConfig();
    if (!cfg || !cfg.model) { showAiNotice(host); return; }

    var endpoint = cfg.endpoint || AI_DEFAULT.endpoint;
    var custom = !!cfg.key || endpoint !== AI_DEFAULT.endpoint;
    var label = button.querySelector("span");
    var original = label.textContent;
    button.disabled = true;
    label.textContent = "جارٍ التحليل...";
    clearResults(host);

    var loading = el("div", "notice");
    var sp = el("span", "spinner");
    sp.style.marginInlineEnd = "8px";
    loading.appendChild(sp);
    var statusLine = el("span", null, custom ? "بيفكر… 0 ثانية" : "بيفكر… 0 ثانية");
    loading.appendChild(statusLine);
    var sub = el("p", null, custom
      ? "ببعت النص للمزوّد اللي انت اخترته. مفيش حفظ للنص بعد ما التحليل يخلص."
      : "ببعت النص لسيرفر الموقع. مفيش حفظ للنص بعد ما التحليل يخلص.");
    sub.style.margin = "8px 0 0";
    sub.style.opacity = "0.8";
    loading.appendChild(sub);
    host.appendChild(loading);
    scrollToResults(host);

    var started = Date.now();
    var ticker = setInterval(function () {
      statusLine.textContent = "بيفكر… " + Math.round((Date.now() - started) / 1000) + " ثانية";
    }, 1000);

    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
    var timedOut = false;
    var timer = null;
    if (ctrl) {
      timer = setTimeout(function () { timedOut = true; ctrl.abort(); }, AI_TIMEOUT_MS);
    }

    function finish() {
      clearInterval(ticker);
      if (timer) clearTimeout(timer);
      button.disabled = false;
      label.textContent = original;
    }

    var payload = {
      model: cfg.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt(kind, deep) },
        { role: "user", content: text }
      ]
    };

    var headers = { "Content-Type": "application/json" };
    if (cfg.key) headers["Authorization"] = "Bearer " + cfg.key;

    var opts = { method: "POST", headers: headers, body: JSON.stringify(payload) };
    if (ctrl) opts.signal = ctrl.signal;

    var retry = function () { runAI(host, text, kind, deep, button); };

    function fail(info, raw) {
      var parts = [];
      if (custom) parts.push("المزوّد: " + aiHost(endpoint));
      if (raw) parts.push(raw);
      parts.push("نسخة الصفحة " + APP_BUILD);
      showAiError(host, info, parts.join(" · "), retry);
    }

    fetch(endpoint, opts).then(function (resp) {
      return resp.text().then(function (body) {
        return { ok: resp.ok, status: resp.status, body: body };
      });
    }).then(function (r) {
      if (!r.ok) {
        var info = aiErrorInfo(r.status);
        var errBody = null;
        try { errBody = JSON.parse(r.body); } catch (e) { errBody = null; }
        var errCode = errBody && errBody.error && errBody.error.code;
        if (errCode === "daily_limit") {
          info = dailyLimitInfo(errBody.error.retry_after_seconds);
        }
        fail(info, "كود " + r.status + " · " + aiServerMessage(r.body));
        return;
      }
      var j = null;
      try { j = JSON.parse(r.body); } catch (e) { j = null; }
      if (!j) {
        fail({ title: "رد غير مفهوم من السيرفر", body: "السيرفر رد بحاجة مش تحليل. جرّب تاني بعد شوية." }, aiServerMessage(r.body));
        return;
      }
      var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!content && j.choices && j.choices[0] && j.choices[0].text) content = j.choices[0].text;
      if (!content) {
        fail({ title: "الرد وصل بدون تحليل", body: "الموديل رد من غير نتيجة. جرّب تاني." }, "");
        return;
      }
      renderAiResult(host, parseJsonLoose(content), cfg, kind, content);
      scrollToResults(host);
    }).catch(function (err) {
      if (timedOut || (err && err.name === "AbortError")) {
        fail({
          title: "التحليل خد وقت أطول من المتوقع",
          body: "وقفنا الطلب بعد " + Math.round(AI_TIMEOUT_MS / 1000) + " ثانية من غير نتيجة. جرّب تاني، ولو الرسالة طويلة قصّرها شوية، أو استخدم الفحص السريع بالقواعد المحلية اللي بيشتغل من غير إنترنت."
        }, "انتهت المهلة");
        return;
      }
      fail({
        title: "مش قادر أوصل للسيرفر",
        body: "اتأكد من اتصال الإنترنت وجرّب تاني. ولو المشكلة مستمرة، الفحص السريع بالقواعد المحلية شغال من غير إنترنت."
      }, (err && err.message ? String(err.message).slice(0, 120) : ""));
    }).then(finish);
  }

  /* ---------------- wiring buttons ---------------- */

  var msgResults = $("#msg-results"), linkResults = $("#link-results");

  $("#msg-local").addEventListener("click", function () {
    var t = msgInput.value.trim();
    if (!t) { clearResults(msgResults); msgResults.appendChild(el("p", "error-box", "اكتب نص الرسالة الأول، أو اختار مثالًا من تحت.")); msgInput.focus(); return; }
    renderLocalMessage(msgResults, t);
  });

  $("#msg-ai").addEventListener("click", function () {
    var t = msgInput.value.trim();
    if (!t) { clearResults(msgResults); msgResults.appendChild(el("p", "error-box", "اكتب نص الرسالة الأول، أو اختار مثالًا من تحت.")); msgInput.focus(); return; }
    runAI(msgResults, t, "msg", $("#msg-deep").checked, this);
  });

  $("#link-local").addEventListener("click", function () {
    var t = linkInput.value.trim();
    if (!t) { clearResults(linkResults); linkResults.appendChild(el("p", "error-box", "اكتب الرابط الأول، أو اختار مثالًا من تحت.")); linkInput.focus(); return; }
    renderLocalLink(linkResults, t);
  });

  $("#link-ai").addEventListener("click", function () {
    var t = linkInput.value.trim();
    if (!t) { clearResults(linkResults); linkResults.appendChild(el("p", "error-box", "اكتب الرابط الأول، أو اختار مثالًا من تحت.")); linkInput.focus(); return; }
    runAI(linkResults, t, "link", false, this);
  });

  $("#msg-deep").addEventListener("change", function () {
    if (msgResults.children.length) {
      var t = msgInput.value.trim();
      if (t && msgResults.querySelector(".result")) renderLocalMessage(msgResults, t);
    }
  });

  /* ---------------- quiz ---------------- */

  var QUIZ = [
    { text: "عميلنا العزيز، تم تعليق بطاقتك. أرسل رمز التحقق المكوّن من 6 أرقام خلال 5 دقائق لإعادة تفعيلها.", scam: true,
      why: "البنك ما بيطلبش رمز التحقق في رسالة أبدًا. الضغط الزمني (5 دقائق) وخوف التعليق علامتان كلاسيكيتان." },
    { text: "فريق الأمان: تم تسجيل دخول جديد لحسابك من جهاز غير معروف. لو مش انت، اضغط هنا لتأمين الحساب: http://bit.ly/secure-login", scam: true,
      why: "رابط مقصّر يخفي الوجهة، وخوف من «دخول غير معروف» أسلوب ضغط نفسي شائع." },
    { text: "أهلًا، أنا محمد من الكورس. ممكن تبعتلي ملف المحاضرة لو موجود معاك؟", scam: false,
      why: "رسالة عادية من شخص تعرفه، بدون رابط ولا طلب بيانات حساسة ولا استعجال." },
    { text: "أرامكس: طردك رقم 4471 سيُعاد للمرسل إذا لم تُحدّث عنوان الشحن خلال ساعتين. تحديث العنوان: http://aramex-delivery.info/update", scam: true,
      why: "النطاق مش نطاق أرامكس الرسمي، وفيه تهديد بإرجاع الطرد ومهلة قصيرة جدًا." },
    { text: "بنكك: تم إيداع راتب شهر ديسمبر في حسابك المنتهي بـ 4821. للاستفسار اتصل بخدمة العملاء على الرقم المطبوع على بطاقتك.", scam: false,
      why: "إشعار معلوماتي بدون رابط، وبيوجّهك للرقم الرسمي المطبوع على بطاقتك." }
  ];

  var qi = 0, qscore = 0, qlocked = false;

  function renderQuiz() {
    var q = QUIZ[qi];
    $("#quiz-progress").textContent = "سؤال \u2066" + (qi + 1) + " / " + QUIZ.length + "\u2069 — هل هذه الرسالة مشبوهة؟";
    $("#quiz-quote").textContent = q.text;
    $("#quiz-feedback").innerHTML = "";
    $("#quiz-actions").hidden = false;
    qlocked = false;
  }

  $$("#quiz-actions [data-answer]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (qlocked) return;
      qlocked = true;
      var pickedScam = btn.dataset.answer === "scam";
      var q = QUIZ[qi];
      var correct = pickedScam === q.scam;
      if (correct) qscore++;
      var fb = $("#quiz-feedback");
      fb.innerHTML = "";
      fb.appendChild(el("p", correct ? "ok" : "no", correct ? "إجابة صحيحة." : "مش دقيق."));
      fb.appendChild(para(q.scam ? "الرسالة دي مشبوهة فعلًا. " + q.why : "الرسالة دي تبدو سليمة. " + q.why));
      var next = el("button", "btn btn-secondary", qi + 1 < QUIZ.length ? "السؤال التالي" : "شوف نتيجتك");
      next.type = "button";
      next.addEventListener("click", function () {
        if (qi + 1 < QUIZ.length) { qi++; renderQuiz(); }
        else {
          $("#quiz-progress").textContent = "خلصت الأمثلة الخمسة";
          $("#quiz-quote").textContent = "";
          $("#quiz-actions").hidden = true;
          var fb2 = $("#quiz-feedback");
          fb2.innerHTML = "";
          fb2.appendChild(el("p", "quiz-score", "نتيجتك: " + qscore + " / " + QUIZ.length));
          fb2.appendChild(para(qscore === QUIZ.length ? "ممتاز، عينك بقت متمرّنة على أنماط الاحتيال." : "تمام، وده اللي بيمشي: اقرأ الرسالة بهدوء، وابص على الرابط والمرسل قبل أي ضغطة."));
          var again = el("button", "btn btn-secondary", "أعد المحاولة");
          again.type = "button";
          again.addEventListener("click", function () { qi = 0; qscore = 0; renderQuiz(); });
          fb2.appendChild(again);
        }
      });
      fb.appendChild(next);
    });
  });

  renderQuiz();

  /* ---------------- footer / misc ---------------- */

  $$("[data-goto]").forEach(function (b) {
    b.addEventListener("click", function () {
      showTab(b.dataset.goto);
      $("#analyzer").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  $$("[data-about]").forEach(function (b) {
    b.addEventListener("click", function () {
      var d = $("#about-dialog");
      if (d && d.showModal) d.showModal();
    });
  });

  var toTop = $("#to-top");
  window.addEventListener("scroll", function () {
    toTop.hidden = window.scrollY < 500;
  }, { passive: true });
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  $("#wipe").addEventListener("click", function () {
    try {
      localStorage.removeItem(LS_HISTORY);
      localStorage.removeItem(LS_HISTORY + ".on");
      localStorage.removeItem(LS_AI);
    } catch (e) { /* ignore */ }
    histToggle.checked = false;
    $("#history-body").hidden = true;
    renderHistory();
    aiEndpoint.value = ""; aiModel.value = ""; aiKey.value = "";
    aiStatus.style.color = "";
    aiStatus.textContent = "تم مسح كل البيانات المحفوظة على هذا الجهاز.";
  });

  /* nav highlight on scroll */
  var sections = [["analyzer", "فحص الرسائل"], ["learn", "تعلّم"], ["tips", "نصائح الأمان"]];
  var navLinks = $$(".nav-link");
  window.addEventListener("scroll", function () {
    var y = window.scrollY + 140, current = "فحص الرسائل";
    sections.forEach(function (s) {
      var node = document.getElementById(s[0]);
      if (node && node.offsetTop <= y) current = s[1];
    });
    navLinks.forEach(function (l) { l.classList.toggle("is-active", l.textContent.trim() === current); });
  }, { passive: true });
})();
