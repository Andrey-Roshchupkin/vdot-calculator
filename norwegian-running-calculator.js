(function () {
  var STORAGE_KEY = 'norwegian-running-calculator.form.v1';
  var FIELD_IDS = [
    'dist',
    'mm',
    'ss',
    'maxHr',
    'ltHr',
    'slowSec',
    'hrOffStrict',
    'hrOffLoose',
  ];

  var LANG_CODES = ['ru', 'hy', 'en'];
  var LANG_KEY = { ru: 'langRu', hy: 'langHy', en: 'langEn' };
  var currentLang = 'ru';
  var DICT = {};

  function L() {
    return DICT[currentLang] || DICT.ru || {};
  }

  function fill(str, ctx) {
    if (str == null) return '';
    var s = String(str);
    if (!ctx) return s;
    return s.replace(/\{\{(\w+)\}\}/g, function (_, k) {
      return ctx[k] != null && ctx[k] !== undefined ? String(ctx[k]) : '';
    });
  }

  function loadLocales(done) {
    Promise.all(
      LANG_CODES.map(function (code) {
        return fetch('locales/' + code + '.json')
          .then(function (r) {
            if (!r.ok) throw new Error('locale ' + code);
            return r.json();
          })
          .then(function (json) {
            return [code, json];
          });
      }),
    )
      .then(function (pairs) {
        pairs.forEach(function (p) {
          DICT[p[0]] = p[1];
        });
        done();
      })
      .catch(function () {
        done();
      });
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el && text != null) el.textContent = text;
  }

  function applyDomI18n() {
    var l = L();
    if (!l || !l.meta) return;
    document.documentElement.lang = l.meta.htmlLang || 'ru';
    document.title = l.meta.pageTitle || '';
    setText('appH1', l.h1);
    var sub = document.getElementById('appSubtitle');
    if (sub) sub.innerHTML = l.subtitleHtml || '';
    setText('glossarySummary', l.glossarySummary);
    var ul = document.getElementById('glossaryList');
    if (ul && Array.isArray(l.glossaryItems)) {
      ul.innerHTML = l.glossaryItems
        .map(function (item) {
          return '<li>' + item + '</li>';
        })
        .join('');
    }
    setText('secMode', l.modeSectionTitle);
    var rg = document.getElementById('modeRadiogroup');
    if (rg) rg.setAttribute('aria-label', l.modeRadiogroupAria);
    setText('labelModeNo', l.modeNo);
    setText('labelModeJd', l.modeJd);
    setText('secFields', l.fieldsSectionTitle);
    setText('labelDist', l.distLabel);
    setText('hintDist', l.distHint);
    var distSel = document.getElementById('dist');
    if (distSel) {
      [
        ['5000', 'dist5k'],
        ['10000', 'dist10k'],
        ['15000', 'dist15k'],
        ['21097', 'distHalf'],
      ].forEach(function (pair) {
        var opt = distSel.querySelector('option[value="' + pair[0] + '"]');
        if (opt && l[pair[1]]) opt.textContent = l[pair[1]];
      });
    }
    setText('labelRaceResult', l.raceResultLabel);
    setText('hintMm', l.minutes);
    setText('hintSs', l.seconds);
    setText('labelMaxHr', l.maxHrLabel);
    setText('hintMaxHr', l.maxHrHint);
    setText('labelLtHr', l.ltHrLabel);
    setText('hintLtHr', l.ltHrHint);
    setText('labelSlowSec', l.slowSecLabel);
    setText('hintSlowSec', l.slowSecHint);
    setText('labelHrCap', l.hrCapLabel);
    setText('hintHrCap', l.hrCapHint);
    setText('labelHrStrict', l.hrStrictLabel);
    setText('labelHrLoose', l.hrLooseLabel);
    setText('secTable', l.tableSectionTitle);
    setText('thKind', l.thKind);
    setText('thPace', l.thPace);
    setText('thHr', l.thHr);
    var sw = document.getElementById('langSwitch');
    if (sw) sw.setAttribute('aria-label', l.langSwitcherAria || '');
    LANG_CODES.forEach(function (code) {
      var btn = document.querySelector('.lang-btn[data-lang="' + code + '"]');
      if (btn) {
        var lk = LANG_KEY[code];
        if (lk && l[lk]) {
          btn.textContent = l[lk];
          btn.setAttribute('aria-label', l[lk]);
        }
        btn.classList.toggle('is-active', code === currentLang);
        btn.setAttribute('aria-pressed', code === currentLang ? 'true' : 'false');
      }
    });
  }

  function setLang(lang, doSave) {
    if (LANG_CODES.indexOf(lang) < 0) return;
    currentLang = lang;
    applyDomI18n();
    setModeHint();
    if (doSave !== false) saveForm();
    recalc();
  }

  function bindLangSwitch() {
    LANG_CODES.forEach(function (code) {
      var btn = document.querySelector('.lang-btn[data-lang="' + code + '"]');
      if (btn) {
        btn.addEventListener('click', function () {
          if (currentLang !== code) setLang(code, true);
        });
      }
    });
  }

  function loadForm() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      FIELD_IDS.forEach(function (id) {
        if (data[id] === undefined || data[id] === null) return;
        var el = document.getElementById(id);
        if (!el) return;
        el.value = String(data[id]);
      });
      if (data.mode === 'jd') {
        var jd = document.getElementById('modeJd');
        if (jd) jd.checked = true;
      } else {
        var no = document.getElementById('modeNo');
        if (no) no.checked = true;
      }
      if (data.locale && LANG_CODES.indexOf(data.locale) >= 0) {
        currentLang = data.locale;
      }
    } catch (e) {}
  }

  function saveForm() {
    try {
      var data = {};
      FIELD_IDS.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) data[id] = el.value;
      });
      var m = document.querySelector('input[name="mode"]:checked');
      data.mode = m ? m.value : 'no';
      data.locale = currentLang;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function vo2FromVelocity(vMPerMin) {
    return -4.6 + 0.182258 * vMPerMin + 0.000104 * vMPerMin * vMPerMin;
  }

  function percentVo2MaxForRaceMinutes(minutes) {
    return (
      0.8 +
      0.1894393 * Math.exp(-0.012778 * minutes) +
      0.2989558 * Math.exp(-0.1932605 * minutes)
    );
  }

  function vdotFromRace(distanceM, totalSec) {
    var minutes = totalSec / 60;
    var v = distanceM / minutes;
    var vo2 = vo2FromVelocity(v);
    var pct = percentVo2MaxForRaceMinutes(minutes);
    return vo2 / pct;
  }

  function velocityForVo2(targetVo2) {
    var lo = 120;
    var hi = 420;
    var i;
    for (i = 0; i < 45; i++) {
      var mid = (lo + hi) / 2;
      if (vo2FromVelocity(mid) < targetVo2) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  var FRAC = { E: 0.69, M: 0.85, T: 0.885, I: 0.97, R: 1.045 };

  function secPerKmFromFrac(vdot, frac) {
    var vel = velocityForVo2(frac * vdot);
    return 1000 / (vel / 60);
  }

  function formatPace(secPerKm) {
    var m = Math.floor(secPerKm / 60);
    var s = Math.round(secPerKm % 60);
    if (s === 60) {
      m += 1;
      s = 0;
    }
    var suf = (L() && L().pacePerKm) || ' /км';
    return m + ':' + String(s).padStart(2, '0') + suf;
  }

  function clampHr(a, b) {
    var lo = Math.min(a, b);
    var hi = Math.max(a, b);
    return Math.round(lo) + '–' + Math.round(hi);
  }

  function parseNum(id, fallback) {
    var el = document.getElementById(id);
    var n = parseFloat(el && el.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function getMode() {
    return document.getElementById('modeJd') &&
      document.getElementById('modeJd').checked
      ? 'jd'
      : 'no';
  }

  function setModeHint() {
    var m = getMode();
    var l = L();
    document.body.setAttribute('data-mode', m);
    var hint = document.getElementById('modeHint');
    if (!hint) return;
    if (m === 'no') {
      hint.textContent = l.modeHintNo || '';
    } else {
      hint.textContent = l.modeHintJd || '';
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function tipBodyHtml(plain) {
    return escapeHtml(String(plain)).replace(/\r\n|\n/g, '<br>');
  }

  var tipActiveWrap = null;
  var tipIdCounter = 0;

  function closestKindTitle(node) {
    if (!node || !node.closest) return null;
    return node.closest('.kind-title');
  }

  function hideKindTip() {
    if (tipActiveWrap) {
      tipActiveWrap.classList.remove('is-tip-visible');
      tipActiveWrap.setAttribute('aria-expanded', 'false');
      var t = tipActiveWrap.querySelector('.tooltiptext');
      if (t) {
        t.style.left = '';
        t.style.top = '';
        t.setAttribute('aria-hidden', 'true');
      }
      tipActiveWrap = null;
    }
  }

  function positionKindTip(wrap, e) {
    var tip = wrap.querySelector('.tooltiptext');
    if (!tip) return;
    var pad = 10;
    var gap = 12;
    var w = tip.offsetWidth;
    var h = tip.offsetHeight;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var x = e.clientX - w / 2;
    x = Math.max(pad, Math.min(x, vw - w - pad));
    var yAbove = e.clientY - h - gap;
    var yBelow = e.clientY + gap;
    var y;
    if (yAbove >= pad) {
      y = yAbove;
    } else if (yBelow + h <= vh - pad) {
      y = yBelow;
    } else {
      y = Math.max(pad, Math.min(yAbove, vh - h - pad));
    }
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function showKindTip(wrap, e) {
    if (tipActiveWrap !== wrap) {
      hideKindTip();
      tipActiveWrap = wrap;
    }
    wrap.classList.add('is-tip-visible');
    wrap.setAttribute('aria-expanded', 'true');
    var tip = wrap.querySelector('.tooltiptext');
    if (tip) tip.setAttribute('aria-hidden', 'false');
    positionKindTip(wrap, e);
  }

  function row(kindName, sub, paceStr, hrStr, onlyJd, tipPlain) {
    var c = onlyJd ? ' class="only-jd"' : '';
    var tipId = 'tt-' + tipIdCounter++;
    var nameEl = tipPlain
      ? '<span class="kind-title" tabindex="0" role="button" aria-haspopup="true" aria-expanded="false" aria-describedby="' +
        tipId +
        '">' +
        escapeHtml(kindName) +
        '<span class="tooltiptext" id="' +
        tipId +
        '" role="tooltip" aria-hidden="true">' +
        tipBodyHtml(tipPlain) +
        '</span></span>'
      : escapeHtml(kindName);
    var subHtml = sub
      ? '<span class="muted">' + escapeHtml(sub) + '</span>'
      : '';
    return (
      '<tr' +
      c +
      '><td class="kind">' +
      nameEl +
      subHtml +
      '</td><td class="num">' +
      paceStr +
      '</td><td class="num">' +
      hrStr +
      '</td></tr>'
    );
  }

  function recalc() {
    setModeHint();
    tipIdCounter = 0;
    var l = L();
    var dist =
      parseInt(document.getElementById('dist').value, 10) || 5000;
    var mm = parseNum('mm', 0);
    var ss = parseNum('ss', 0);
    var totalSec = mm * 60 + ss;
    var maxHr = parseNum('maxHr', 185);
    var lt = parseNum('ltHr', 157);
    var slow = parseNum('slowSec', 6);
    var oStrict = parseNum('hrOffStrict', 7);
    var oLoose = parseNum('hrOffLoose', 5);
    var mode = getMode();

    var tbody = document.getElementById('tbody');
    var vdotLine = document.getElementById('vdotLine');

    if (totalSec <= 90) {
      hideKindTip();
      tbody.innerHTML =
        '<tr class="empty-state"><td colspan="3">' +
        escapeHtml(l.emptyStateTime || '') +
        '</td></tr>';
      vdotLine.textContent = '';
      saveForm();
      return;
    }

    var vdot = vdotFromRace(dist, totalSec);
    var ssDisp = Math.min(59, Math.max(0, Math.floor(ss)));
    var mmDisp = Math.max(0, Math.floor(mm));
    vdotLine.innerHTML = fill(l.vdotLine || '', {
      vdot: vdot.toFixed(1),
      km: String(dist / 1000),
      time: mmDisp + ':' + String(ssDisp).padStart(2, '0'),
    });

    var pE = secPerKmFromFrac(vdot, FRAC.E);
    var pM = secPerKmFromFrac(vdot, FRAC.M);
    var pT = secPerKmFromFrac(vdot, FRAC.T);
    var pI = secPerKmFromFrac(vdot, FRAC.I);
    var pR = secPerKmFromFrac(vdot, FRAC.R);

    var recHrCap = Math.floor(0.7 * maxHr);
    var easyHr = clampHr(0.64 * maxHr, Math.min(0.78 * maxHr, lt - 8));
    var html = '';

    var bigOff = Math.max(oStrict, oLoose);
    var smallOff = Math.min(oStrict, oLoose);
    var qualHrLo = lt - bigOff - 8;
    var qualHrHi = lt - smallOff;

    var subCtx = { slow: slow };

    if (mode === 'jd' && l.rowsJd && l.rowsJd.length) {
      var pacesJd = [pE + 50, pE, pM, pT, pI, pR];
      var ctxJd = {
        recHrCap: recHrCap,
        easyHr: easyHr,
        marHr: clampHr(0.72 * maxHr, 0.86 * maxHr),
        thrHr: clampHr(0.82 * maxHr, 0.92 * maxHr),
        thrLt: clampHr(0.92 * lt, 1.0 * lt),
        intHr: clampHr(0.88 * maxHr, 0.96 * maxHr),
        repHr: clampHr(0.92 * maxHr, 0.99 * maxHr),
        lt: lt,
        bpm: l.bpm,
        jdRecHrNote: l.jdRecHrNote,
      };
      l.rowsJd.forEach(function (def, idx) {
        var paceStr = formatPace(pacesJd[idx]);
        var hrHtml = fill(def.hrTpl, ctxJd);
        html += row(
          def.name,
          fill(def.sub, subCtx),
          paceStr,
          hrHtml,
          true,
          def.tip,
        );
      });
    } else if (mode !== 'jd' && l.rowsNo && l.rowsNo.length) {
      var tempoNor = pT + Math.round(slow * 0.45);
      var cruiseNor = pT + slow;
      var intNor = pI + slow;
      var pacesNo = [
        pE + 48,
        pE,
        (pE + pM) / 2,
        tempoNor,
        cruiseNor,
        intNor,
        pR + slow + 4,
      ];
      var ctxNo = {
        recHrCap: recHrCap,
        noRecHrNote: fill(l.noRecHrNote, { maxHr: maxHr }),
        easyHr: easyHr,
        aerHr: clampHr(0.7 * maxHr, 0.84 * maxHr),
        tempoHr: clampHr(Math.round(0.82 * lt), lt - 4),
        qualHr: clampHr(qualHrLo, qualHrHi),
        repCap: lt - smallOff,
        lt: lt,
        maxHr: maxHr,
        small: smallOff,
        big: bigOff,
        belowLt: fill(l.belowLtNote, { lt: lt }),
        belowThresholdSpan: fill(l.belowThresholdSpan, {
          small: smallOff,
          big: bigOff,
          lt: lt,
        }),
        notAboveHr: l.notAboveHr,
        bpm: l.bpm,
        slow: slow,
      };
      l.rowsNo.forEach(function (def, idx) {
        var paceStr = formatPace(pacesNo[idx]);
        var hrHtml = fill(def.hrTpl, ctxNo);
        html += row(
          def.name,
          fill(def.sub, subCtx),
          paceStr,
          hrHtml,
          false,
          def.tip,
        );
      });
    }

    hideKindTip();
    tbody.innerHTML = html;
    saveForm();
  }

  (function bindKindTips() {
    var tbodyEl = document.getElementById('tbody');
    if (!tbodyEl) return;
    tbodyEl.addEventListener('pointermove', function (e) {
      var wrap = closestKindTitle(e.target);
      if (wrap && tbodyEl.contains(wrap)) {
        showKindTip(wrap, e);
      } else {
        hideKindTip();
      }
    });
    tbodyEl.addEventListener('pointerleave', function (e) {
      var rel = e.relatedTarget;
      if (!rel || !tbodyEl.contains(rel)) {
        hideKindTip();
      }
    });
    tbodyEl.addEventListener('focusin', function (e) {
      var wrap = closestKindTitle(e.target);
      if (!wrap || !tbodyEl.contains(wrap)) return;
      var rect = wrap.getBoundingClientRect();
      showKindTip(wrap, {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top,
      });
    });
    tbodyEl.addEventListener('focusout', function (e) {
      var wrap = closestKindTitle(e.target);
      if (!wrap) return;
      var rel = e.relatedTarget;
      if (rel && wrap.contains(rel)) return;
      if (tipActiveWrap === wrap) hideKindTip();
    });
    document.addEventListener(
      'scroll',
      function () {
        hideKindTip();
      },
      true
    );
    window.addEventListener('resize', hideKindTip);
  })();

  loadLocales(function () {
    loadForm();
    applyDomI18n();
    bindLangSwitch();

    FIELD_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', recalc);
        el.addEventListener('change', recalc);
      }
    });
    var modeNo = document.getElementById('modeNo');
    var modeJd = document.getElementById('modeJd');
    if (modeNo) modeNo.addEventListener('change', recalc);
    if (modeJd) modeJd.addEventListener('change', recalc);

    recalc();
  });
})();
