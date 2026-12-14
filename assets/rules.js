/* ============================================================
   أمان AI — محرّك القواعد المحلية (يعمل بالكامل داخل المتصفح، بلا إنترنت)
   ============================================================ */
(function (global) {
  "use strict";

  var SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "cutt.ly", "rb.gy", "shorturl.at", "rebrand.ly", "tiny.cc", "s.id", "lnk.to", "t.ly",
    "shorte.st", "adf.ly", "bl.ink", "short.io", "clck.ru", "v.gd", "u.to", "x.co"];

  var RISKY_TLDS = [".zip", ".mov", ".top", ".xyz", ".click", ".link", ".info", ".tk", ".ml",
    ".ga", ".cf", ".gq", ".work", ".live", ".icu", ".rest", ".cam", ".buzz", ".loan",
    ".support", ".help", ".cyou", ".sbs", ".monster", ".quest", ".shop", ".store"];

  var BRANDS = [
    { name: "paypal", domains: ["paypal.com"] },
    { name: "apple", domains: ["apple.com", "icloud.com"] },
    { name: "google", domains: ["google.com", "gmail.com", "youtube.com"] },
    { name: "microsoft", domains: ["microsoft.com", "office.com", "outlook.com", "live.com"] },
    { name: "facebook", domains: ["facebook.com", "fb.com"] },
    { name: "instagram", domains: ["instagram.com"] },
    { name: "whatsapp", domains: ["whatsapp.com", "wa.me"] },
    { name: "netflix", domains: ["netflix.com"] },
    { name: "amazon", domains: ["amazon.com", "amazon.eg", "amazon.ae", "amazon.sa"] },
    { name: "dhl", domains: ["dhl.com", "dhl.de"] },
    { name: "aramex", domains: ["aramex.com"] },
    { name: "fedex", domains: ["fedex.com"] },
    { name: "vodafone", domains: ["vodafone.com", "vodafone.com.eg"] },
    { name: "orange", domains: ["orange.com", "orange.eg"] },
    { name: "etisalat", domains: ["etisalat.eg", "eand.com"] },
    { name: "instapay", domains: ["instapay.today"] },
    { name: "fawry", domains: ["fawry.com"] },
    { name: "nbe", domains: ["nbe.com.eg"] },
    { name: "cib", domains: ["cibeg.com"] },
    { name: "qnb", domains: ["qnbalahli.com"] },
    { name: "banquemisr", domains: ["banquemisr.com"] },
    { name: "hsbc", domains: ["hsbc.com", "hsbc.com.eg"] },
    { name: "binance", domains: ["binance.com"] },
    { name: "steam", domains: ["steampowered.com", "steamcommunity.com"] },
    { name: "linkedin", domains: ["linkedin.com"] },
    { name: "tiktok", domains: ["tiktok.com"] }
  ];

  /* ---------------- helpers ---------------- */

  function norm(s) { return (s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/\s+/g, " ").trim(); }

  function levenshtein(a, b) {
    a = a || ""; b = b || "";
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  function extractUrls(text) {
    var re = /((?:https?:\/\/|www\.)[^\s<>"'«»]+|(?:[a-z0-9-]+\.)+(?:com|net|org|eg|sa|ae|io|co|info|xyz|top|link|click|zip|tk|ml|cf|gq|site|online|shop|store|live|app|me)(?:\/[^\s<>"'«»]*)?)/gi;
    var out = [], seen = {}, m;
    while ((m = re.exec(text || "")) !== null) {
      var u = m[1].replace(/[.,;:!?)\]»]+$/, "");
      if (u.length < 5) continue;
      if (/^\d+\.\d+\.\d+\.\d+/.test(u) === false && !/[a-z]/i.test(u)) continue;
      if (seen[u.toLowerCase()]) continue;
      seen[u.toLowerCase()] = 1;
      out.push(u);
    }
    return out.slice(0, 8);
  }

  function registrable(host) {
    var parts = String(host || "").toLowerCase().split(".").filter(Boolean);
    if (parts.length < 2) return parts.join(".");
    var twoLevel = ["com.eg", "com.sa", "com.ae", "co.uk", "org.uk", "com.tr", "com.kw", "com.qa", "com.jo", "net.eg", "org.eg"];
    var last2 = parts.slice(-2).join(".");
    if (twoLevel.indexOf(last2) !== -1 && parts.length >= 3) return parts.slice(-3).join(".");
    return last2;
  }

  /* ---------------- link analysis ---------------- */

  function analyzeLink(rawInput) {
    var raw = String(rawInput || "").trim();
    var findings = [];
    var notes = [];
    if (!raw) return null;

    var candidate = raw;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
      candidate = "http://" + candidate;
      notes.push("لم تبدأ الكتابة بـ http أو https، فتم التعامل معها كنطاق.");
    }

    var u;
    try { u = new URL(candidate); }
    catch (e) { return { valid: false, findings: [], notes: notes }; }

    var host = (u.hostname || "").toLowerCase();
    var hostNoWww = host.replace(/^www\./, "");
    var reg = registrable(hostNoWww);
    var path = (u.pathname || "").toLowerCase() + (u.search || "").toLowerCase();

    function add(weight, text) { findings.push({ weight: weight, text: text }); }

    if (u.protocol === "http:") add(2, "الرابط يستخدم اتصالًا غير مشفّر (http) بدلًا من https.");

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(4, "الرابط يستخدم عنوان IP مباشرًا بدلًا من اسم نطاق معروف.");

    if (/^\[|:/.test(host) || u.port) add(3, "الرابط يحدد منفذًا صريحًا، وهو أمر غير معتاد في صفحات الخدمات العادية.");

    if (hostNoWww.indexOf("xn--") !== -1) add(4, "النطاق مكتوب بترميز punycode، وهو أسلوب شائع لتهجئة مموهة تشبه حروفًا عربية أو لاتينية.");

    if (raw.indexOf("@") !== -1 && raw.split("://")[1] && raw.split("://")[1].indexOf("@") !== -1) {
      add(5, "الرابط يحتوي على الرمز @، وهو ما يُستخدم لإخفاء النطاق الحقيقي الذي ستُفتح عليه الصفحة.");
    }

    var shortHit = SHORTENERS.filter(function (s) { return hostNoWww === s || hostNoWww.slice(-(s.length + 1)) === "." + s; });
    if (shortHit.length) add(3, "الرابط يستخدم خدمة تقصير روابط (" + shortHit[0] + ") تُخفي الوجهة الحقيقية.");

    var subCount = hostNoWww.split(".").length - reg.split(".").length;
    if (subCount >= 3) add(3, "الرابط يحتوي على عدد كبير من النطاقات الفرعية (" + subCount + ")، وهو نمط متكرر في صفحات التصيّد.");

    RISKY_TLDS.forEach(function (tld) {
      if (hostNoWww.slice(-tld.length) === tld) add(2, "امتداد النطاق (" + tld + ") شائع في المواقع المؤقتة ومحاولات الاحتيال.");
    });

    var brandFound = null;
    BRANDS.forEach(function (b) {
      if (brandFound) return;
      if (hostNoWww.indexOf(b.name) === -1) return;
      var owns = b.domains.some(function (d) { return reg === d; });
      if (!owns) { brandFound = b; add(5, "الرابط يستخدم اسم علامة معروفة (" + b.name + ") داخل نطاق لا تملكه."); }
    });

    if (!brandFound) {
      var labels = reg.split(".").slice(0, -1);
      labels.forEach(function (label) {
        BRANDS.forEach(function (b) {
          if (brandFound) return;
          var d = levenshtein(label, b.name);
          if (d > 0 && d <= 2 && label.length >= 4) {
            brandFound = b;
            add(4, "اسم النطاق (" + label + ") تهجئة قريبة من (" + b.name + ") وليس نطاقه الرسمي.");
          }
        });
      });
    }

    var dashCount = (hostNoWww.match(/-/g) || []).length;
    if (dashCount >= 2) add(1, "اسم النطاق يحتوي على شرطات متعددة، وهو نمط شائع في نطاقات الاحتيال.");

    if (/\d{4,}/.test(hostNoWww)) add(1, "اسم النطاق يحتوي على سلسلة أرقام طويلة.");

    if (/(login|signin|verify|verification|secure|account|update|confirm|auth|wallet|payment|billing|otp|unlock)/.test(path)) {
      add(3, "مسار الرابط يحاكي صفحات الدخول أو التحقق أو الدفع.");
    }

    if (raw.length > 120) add(1, "الرابط طويل جدًا (" + raw.length + " حرفًا)، وهو أسلوب لإخفاء الجزء المهم.");
    if (/%[0-9a-f]{2}%[0-9a-f]{2}/i.test(raw)) add(2, "الرابط يحتوي على ترميز مزدوج للمحارف (double encoding).");
    if (/\.(zip|mov|exe|apk|scr|js|html?)$/i.test(u.pathname || "")) add(3, "الرابط يشير إلى ملف قابل للتنزيل أو التشغيل، وهو أسلوب شائع لنشر البرمجيات الخبيثة.");
    if ((raw.match(/[?&]/g) || []).length >= 4) add(1, "الرابط يحمل عددًا كبيرًا من المعاملات، وهو نمط تتبّع أو تصيّد.");

    var score = findings.reduce(function (s, f) { return s + f.weight; }, 0);
    var level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";

    return {
      valid: true,
      host: host,
      domain: reg,
      level: level,
      score: score,
      findings: findings,
      notes: notes,
      display: u.href
    };
  }

  /* ---------------- message rules ---------------- */

  var MESSAGE_RULES = [
    { w: 3, id: "urgency", label: "لهجة استعجال أو ضغط زمني", re: /(فور[ًا]?|عاجل|حال[ًا]|بسرعة|الآن|خلال\s*\d+\s*(دقيق|ساع)|آخر فرصة|قبل أن يفوت|اليوم فقط|لا تتأخر|تنتهي المهلة|مدة محدودة)/i },
    { w: 3, id: "threat", label: "تهديد بإيقاف أو إغلاق حساب", re: /(إيقاف\s*(الحساب|حسابك|البطاقة|الخدمة)|إغلاق\s*(الحساب|حسابك|بطاقتك)|تعليق\s*(الحساب|حسابك|بطاقتك)|سيتم\s*(حظر|إيقاف|إلغاء|تجميد)|تجميد\s*(الحساب|حسابك)|إجراء قانوني|غرامة|حسابك\s*(سيُغلق|سيغلق|سيُوقف))/ },
    { w: 4, id: "credentials", label: "طلب كلمة مرور أو رمز تحقق أو بيانات بطاقة", re: /(كلمة\s*(المرور|السر)|رمز\s*(التحقق|التأكيد|المرور|سري)|(^|[^\w])(OTP|PIN|CVV|CVC)([^\w]|$)|بيانات\s*(البطاقة|البنكية|حسابك)|الرقم\s*(السري|القومي)|تاريخ\s*انتهاء\s*البطاقة|الاسم\s*على\s*البطاقة|رقم\s*البطاقة)/i },
    { w: 3, id: "money", label: "وعود مالية أو جوائز أو رسوم", re: /(جائزة|جوائز|فزت|ربحت|كسبت|مليون|مبالغ?\s*(كبيرة|مالية)|(تحويل|إيداع)\s*(مبلغ|مالي)|شحنة|رسوم\s*(شحن|جمركية|تخليص|إدارية)|استرداد\s*مبلغ|كوبون|قسيمة|عائد\s*استثماري)/ },
    { w: 2, id: "impersonation", label: "ادعاء التمثيل لجهة معروفة", re: /((ال)?بنك|بريد\s*(مصر|السعودية)|فودافون|اتصالات|أورنج|وي|انستاباي|InstaPay|فوري|Fawry|DHL|أرامكس|Aramex|FedEx|PayPal|باي\s*بال|فريق\s*(الدعم|الأمن)|خدمة\s*العملاء|WhatsApp|واتساب)/i },
    { w: 2, id: "data", label: "طلب بيانات شخصية", re: /(رقم\s*(الهاتف|الموبايل|المحمول)|الرقم\s*القومي|رقم\s*الهوية|تاريخ\s*الميلاد|عنوان\s*(السكن|الإقامة)|بياناتك\s*الشخصية)/ },
    { w: 2, id: "cta", label: "دعوة للضغط على رابط أو تحديث البيانات", re: /((اضغط|انقر)\s*(هنا|على\s*الرابط|الرابط)|سجّل\s*(دخول|الدخول)|تحديث\s*(بياناتك|بيانات\s*حسابك|معلوماتك)|أدخل\s*(بياناتك|بياناتك\s*البنكية|معلوماتك)|من\s*خلال\s*الرابط|عبر\s*الرابط\s*(التالي|أدناه))/ },
    { w: 1, id: "generic", label: "تحية عامة غير مخصصة", re: /(عزيزي\s*(العميل|المستخدم|المشترك)|عميلنا\s*العزيز|Dear\s*(Customer|User|Client)|Valued\s*Customer)/i },
    { w: 1, id: "grammar", label: "صياغة غير طبيعية أو علامات ترقيم مبالغ فيها", re: /(!!+|\?\?+|[\u0600-\u06FF]{1,3}\s+[A-Za-z]{2,})/ }
  ];

  function analyzeMessage(text, deep) {
    var body = norm(text);
    if (!body) return null;

    var findings = [];
    MESSAGE_RULES.forEach(function (r) {
      var m = body.match(r.re);
      if (!m) return;
      findings.push({ weight: r.w, id: r.id, label: r.label, sample: String(m[0]).trim() });
    });

    var urls = extractUrls(body);
    var linkResults = urls.map(function (u) { return { url: u, res: analyzeLink(u) }; });

    var linkWeight = 0;
    linkResults.forEach(function (l) {
      if (!l.res || !l.res.valid) return;
      linkWeight += l.res.level === "high" ? 4 : l.res.level === "medium" ? 2 : 0;
    });
    if (urls.length) {
      findings.push({
        weight: Math.min(4, 1 + linkWeight),
        id: "link",
        label: "تحتوي على رابط خارجي",
        sample: urls[0]
      });
    }

    if (deep) {
      if (/(إذا\s*لم\s*(تكن|تقم|تتخذ)|وإلا|لتجنب)/.test(body)) {
        findings.push({ weight: 2, id: "psych", label: "أسلوب نفسي: تهديد ضمني بخسارة إذا لم تتصرف", sample: "لتجنب إغلاق الحساب" });
      }
      if (/(عزيزي|عميلنا)/.test(body) && !/(اسمك|أستاذ|مهندس|دكتور)/.test(body)) {
        findings.push({ weight: 1, id: "psych2", label: "أسلوب نفسي: خطاب عام لا يعرف اسمك", sample: "عزيزي العميل" });
      }
    }

    var score = findings.reduce(function (s, f) { return s + f.weight; }, 0);
    var level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";

    return {
      valid: true,
      level: level,
      score: score,
      findings: findings,
      urls: urls,
      linkResults: linkResults,
      length: body.length
    };
  }

  global.AmanRules = { analyzeMessage: analyzeMessage, analyzeLink: analyzeLink, extractUrls: extractUrls };
})(window);
