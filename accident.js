/* Zurich 隨心保。費率與 zurich-quote-v7.html 的 const D 相同，對照小冊子 ZXS-003-01-2025C。 */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const D = {
    juv: {
      A: { p: 780, death: 200000, hosp: 10000, cash: 350, cashD: 31, extras: [
        ['學校活動額外意外保障', '最高 HK$100,000'],
        ['學校活動額外每日住院津貼', 'HK$150/日（最長14天）'],
        ['家長休假津貼', 'HK$200/日（最長14天）'],
        ['家居裝置費用', 'HK$20,000'],
        ['創傷輔導保障', 'HK$5,000'],
      ] },
      B: { p: 1500, death: 400000, hosp: 20000, cash: 500, cashD: 31, extras: [
        ['學校活動額外意外保障', '最高 HK$150,000'],
        ['學校活動額外每日住院津貼', 'HK$200/日（最長14天）'],
        ['家長休假津貼', 'HK$300/日（最長14天）'],
        ['家居裝置費用', 'HK$25,000'],
        ['創傷輔導保障', 'HK$5,000'],
      ] },
    },
    eld: {
      A: { p12: 2160, p35: 3240, death: 250000, hosp: 10000, cash: 350, cashD: 45, dis: 'HK$1,000/次 · HK$2,000/年度', extras: [
        ['大灣區額外意外保障', '最高 HK$150,000'],
        ['家居護理費用', 'HK$300/日（最長90天）'],
        ['指定疾病意外津貼', 'HK$1,000/次 · HK$2,000/年度'],
        ['家居裝置費用', 'HK$25,000'],
        ['創傷輔導保障', 'HK$5,000'],
      ] },
      B: { p12: 3360, p35: 5040, death: 500000, hosp: 20000, cash: 500, cashD: 45, dis: 'HK$1,500/次 · HK$3,000/年度', extras: [
        ['大灣區額外意外保障', '最高 HK$200,000'],
        ['家居護理費用', 'HK$500/日（最長90天）'],
        ['指定疾病意外津貼', 'HK$1,500/次 · HK$3,000/年度'],
        ['家居裝置費用', 'HK$30,000'],
        ['創傷輔導保障', 'HK$5,000'],
      ] },
    },
    ar: {
      death: { 1: 0.0012, 2: 0.0014, 3: 0.002, 4: 0.0028, 5: 0.0042 },
      hosp: { 1: 0.037, 2: 0.042, 3: 0.067, 4: 0.08, 5: 0.09 },
      wk: { 1: 0.3, 2: 0.35, 3: 0.55, 4: 0.85, 5: 1.25 },
    },
    dOpts: [500000, 1000000, 1500000, 2000000, 3000000, 4000000],
    hOpts: [5000, 10000, 15000, 20000, 30000, 50000],
    wOpts: [1000, 1500, 2000, 2500, 3000, 4000],
    dMax: { 1: 6, 2: 6, 3: 4, 4: 3, 5: 2 },
    hMax: { 1: 6, 2: 5, 3: 4, 4: 3, 5: 2 },
    wMax: { 1: 6, 2: 5, 3: 4, 4: 3, 5: 2 },
    occ: {
      1: '第一類（行政/教師/醫生）',
      2: '第二類（護士/髮型師）',
      3: '第三類（電工/廚師/司機）',
      4: '第四類（搬運/裝修）',
      5: '第五類（地盤工人）',
    },
  };
  const adultExtras = [
    ['公共交通工具意外額外住院津貼', 'HK$200/日（最長14天）'],
    ['配偶休假津貼', 'HK$300/日（最長14天）'],
    ['家居護理費用', 'HK$300/日（最長31天）'],
    ['家居裝置費用', 'HK$30,000'],
    ['創傷輔導保障', 'HK$5,000'],
  ];

  const el = (tag, attrs, ...kids) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === 'class') node.className = value;
      else if (value === true) node.setAttribute(key, '');
      else if (value !== false && value != null) node.setAttribute(key, String(value));
    }
    for (const kid of kids) {
      if (kid == null || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
  };
  const money = (n) => 'HK$' + Math.round(Number(n)).toLocaleString('en-HK');
  const num = (n) => Number(n).toLocaleString('en-HK');
  const famDisc = (count) => (count <= 1 ? 1 : count === 2 ? 0.9 : count <= 5 ? 0.85 : 0.8);
  const typeLabel = { juvenile: '幼青', adult: '成人', elder: '長者' };

  let persons = [];
  let pid = 0;
  let waStyle = 'pro';
  let captureIndex = 0;

  function clampAdult(person) {
    if (person.type !== 'adult') return;
    const occ = person.occ;
    if (person.dOpt > D.dMax[occ]) person.dOpt = D.dMax[occ];
    if (person.hOpt > D.hMax[occ]) person.hOpt = D.hMax[occ];
    if (person.wOpt > D.wMax[occ]) person.wOpt = D.wMax[occ];
  }

  function calcOne(person) {
    if (person.type === 'juvenile') {
      const plan = D.juv[person.plan];
      return {
        base: plan.p,
        lines: [[`幼青計劃${person.plan}（全包）`, plan.p]],
        cov: {
          death: plan.death, hosp: plan.hosp, opd: Math.round(plan.hosp * 0.3),
          cash: plan.cash, cashD: plan.cashD, wk: null, extras: plan.extras,
          type: 'juvenile', plan: person.plan,
        },
      };
    }
    if (person.type === 'elder') {
      const plan = D.eld[person.plan];
      const base = person.ec === '1-2' ? plan.p12 : plan.p35;
      return {
        base,
        lines: [[`長者計劃${person.plan}（${person.ec}類）`, base]],
        cov: {
          death: plan.death, hosp: plan.hosp, opd: Math.round(plan.hosp * 0.3),
          cash: plan.cash, cashD: plan.cashD, wk: null, dis: plan.dis, extras: plan.extras,
          type: 'elder', plan: person.plan,
        },
      };
    }
    const occ = person.occ;
    const deathAmount = D.dOpts[person.dOpt - 1];
    const hospAmount = D.hOpts[person.hOpt - 1];
    const weekAmount = person.wOpt > 0 ? D.wOpts[person.wOpt - 1] : 0;
    const deathPremium = deathAmount * D.ar.death[occ];
    const hospPremium = hospAmount * D.ar.hosp[occ];
    const weekPremium = weekAmount > 0 ? weekAmount * D.ar.wk[occ] : 0;
    const lines = [
      [`意外死亡/傷殘（HK$${num(deathAmount)}×${(D.ar.death[occ] * 100).toFixed(2)}%）`, deathPremium],
      [`住院費用（HK$${num(hospAmount)}×${(D.ar.hosp[occ] * 100).toFixed(2)}%）`, hospPremium],
    ];
    if (weekAmount > 0) lines.push([`每週入息（HK$${num(weekAmount)}×${(D.ar.wk[occ] * 100).toFixed(0)}%）`, weekPremium]);
    return {
      base: deathPremium + hospPremium + weekPremium,
      lines,
      cov: {
        death: deathAmount, hosp: hospAmount, opd: Math.round(hospAmount * 0.3),
        cash: 500, cashD: 31,
        wk: weekAmount > 0 ? { amt: weekAmount, wks: 52 } : null,
        extras: adultExtras, type: 'adult', occ,
      },
    };
  }

  function personName(person, index) {
    const typed = (person.name || '').trim();
    return typed || `受保人${index}`;
  }

  function offerFactor() {
    const input = document.querySelector('input[name="accidentOffer"]:checked');
    return input ? Number(input.value) : 1;
  }
  function ncdFactor() {
    const input = document.querySelector('input[name="accidentNcd"]:checked');
    return input ? Number(input.value) : 0;
  }

  function select(field, value, options) {
    const node = el('select', { 'data-field': field });
    for (const [optionValue, label] of options) {
      const option = el('option', { value: optionValue }, label);
      if (String(optionValue) === String(value)) option.selected = true;
      node.append(option);
    }
    return node;
  }

  function field(label, control) {
    return el('label', { class: 'field' }, label, control);
  }

  function renderPeople() {
    const host = $('#accidentPeople');
    host.replaceChildren();
    persons.forEach((person, index) => {
      clampAdult(person);
      const number = index + 1;
      const card = el('article', { class: 'person-card', 'data-id': person.id });
      const top = el('div', { class: 'person-card__top' },
        el('strong', {}, `受保人 ${number}`),
        el('button', { type: 'button', class: 'secondary-button', 'data-field': 'remove' }, '移除'));
      const name = el('input', { type: 'text', 'data-field': 'name', value: person.name, placeholder: `受保人${number}（如：陳大文）`, maxlength: '40' });
      const type = select('type', person.type, [
        ['juvenile', '幼青（15天–23歲）'],
        ['adult', '成人（18–70歲）'],
        ['elder', '長者（71–80歲）'],
      ]);
      card.append(top, field('名字（選填）', name), field('受保人類別', type));
      if (person.type === 'juvenile' || person.type === 'elder') {
        card.append(field('計劃選項', select('plan', person.plan, [['A', '計劃 A（基本）'], ['B', '計劃 B（增強）']])));
      }
      if (person.type === 'elder') {
        card.append(field('職業類別', select('ec', person.ec, [['1-2', '第一至第二類'], ['3-5', '第三至第五類']])));
      }
      if (person.type === 'adult') {
        const deathMax = D.dMax[person.occ];
        const hospMax = D.hMax[person.occ];
        const weekMax = D.wMax[person.occ];
        card.append(field('職業類別', select('occ', person.occ, [1, 2, 3, 4, 5].map((item) => [item, D.occ[item]]))));
        card.append(field('意外死亡/傷殘保額', select('dOpt', person.dOpt, D.dOpts.slice(0, deathMax).map((amount, item) => [item + 1, 'HK$' + num(amount)]))));
        card.append(field('住院費用保額', select('hOpt', person.hOpt, D.hOpts.slice(0, hospMax).map((amount, item) => [item + 1, 'HK$' + num(amount)]))));
        const toggle = el('input', { type: 'checkbox', 'data-field': 'weekOn' });
        toggle.checked = person.wOpt > 0;
        card.append(el('label', { class: 'check-row' }, toggle, el('span', {}, '每週入息保障（自選，最長52週）')));
        if (person.wOpt > 0) {
          card.append(field('每週賠償額', select('wOpt', person.wOpt, D.wOpts.slice(0, weekMax).map((amount, item) => [item + 1, 'HK$' + num(amount) + '/週']))));
        }
      }
      host.append(card);
    });
    const count = persons.length;
    const factor = famDisc(count);
    $('#accidentFamilyNote').textContent = count <= 1
      ? '現有 1 位或以下，未有家庭折扣。2 位 9 折、3 至 5 位 85 折、6 位或以上 8 折。'
      : `現有 ${count} 位，家庭折扣 ${Math.round((1 - factor) * 100)}%（實付 ${Math.round(factor * 100)}%）。`;
  }

  function benefitList(cov) {
    const rows = [
      ['意外死亡／永久傷殘', money(cov.death)],
      ['住院醫療費用', `${money(cov.hosp)}（每次意外上限）`],
      ['跌打·針灸·物理治療', `${money(cov.opd)}（住院醫療之30%）`],
      ['每日住院現金', `HK$${num(cov.cash)}/日（最長${cov.cashD}天）`],
    ];
    if (cov.wk) rows.push(['每週入息保障', `${money(cov.wk.amt)}/週（最長${cov.wk.wks}週）`]);
    if (cov.dis) rows.push(['長者指定疾病津貼', cov.dis]);
    for (const [label, value] of cov.extras) rows.push([label, value]);
    return rows;
  }

  function priceBlock(title, amount, note) {
    return el('div', {}, el('span', {}, title), el('strong', {}, note ? `${money(amount)}（${note}）` : money(amount)));
  }

  function renderQuote() {
    const error = $('#accidentError');
    const article = $('#accidentQuote');
    persons.forEach(clampAdult);
    if (!persons.length) {
      error.hidden = false;
      error.textContent = '請先加入受保人。';
      article.hidden = true;
      $('#accidentWa').value = '';
      return;
    }
    error.hidden = true;
    article.hidden = false;
    const count = persons.length;
    const family = famDisc(count);
    const offer = offerFactor();
    const ncd = ncdFactor();
    const rows = persons.map((person, index) => ({ ...calcOne(person), person, index: index + 1, name: personName(person, index + 1) }));
    const totalBase = rows.reduce((sum, row) => sum + row.base, 0);
    const year1 = totalBase * family * offer;
    const year2 = totalBase * family * (1 - ncd);
    const customer = $('#accidentCustomer').value.trim();
    const today = new Date().toLocaleDateString('zh-HK', { timeZone: 'Asia/Hong_Kong' });
    const year1Notes = [];
    const year2Notes = [];
    if (count > 1) {
      year1Notes.push(`家庭折扣${Math.round((1 - family) * 100)}%`);
      year2Notes.push(`家庭折扣${Math.round((1 - family) * 100)}%`);
    }
    if (offer < 1) year1Notes.push(`首年優惠${Math.round((1 - offer) * 100)}%`);
    if (ncd > 0) year2Notes.push(`無索償折扣${Math.round(ncd * 100)}%`);

    const overview = el('section', { class: 'accident-sheet', 'data-sheet': 'overview' });
    overview.append(el('header', { class: 'quote-paper__header' }, el('h2', {}, 'Zurich 隨心保參考報價')));
    const facts = el('dl', { class: 'quote-facts' });
    for (const [label, value] of [['產品', '個人意外保險'], ['受保人數', `${count} 位`], ['客戶', customer || '待填'], ['報價日期', today]]) {
      facts.append(el('div', {}, el('dt', {}, label), el('dd', {}, value)));
    }
    overview.append(facts);
    const totals = el('div', { class: 'totals' });
    totals.append(el('div', {}, el('span', {}, '原價年保費合計'), el('strong', {}, money(totalBase))));
    if (year1Notes.length) totals.append(el('div', { class: 'product-discount-line' }, el('span', {}, year1Notes.join(' + ')), el('strong', {}, money(year1 - totalBase))));
    totals.append(el('div', { class: 'grand-total' }, el('span', {}, '首年總保費'), el('strong', { id: 'accidentY1' }, money(year1))));
    totals.append(el('div', { class: 'grand-total' }, el('span', {}, '第二年總保費'), el('strong', { id: 'accidentY2' }, money(year2))));
    overview.append(totals);
    overview.append(el('p', { class: 'disclaimer' }, `首年約每月 ${money(year1 / 12)}；第二年約每月 ${money(year2 / 12)}。${year2Notes.length ? '第二年已計 ' + year2Notes.join(' + ') + '。' : '第二年未計無索償折扣。'}`));
    if (count > 1) {
      const list = el('div', { class: 'quote-lines' });
      for (const row of rows) {
        const y1 = row.base * family * offer;
        list.append(el('div', {}, el('span', {}, `${row.name}（${typeLabel[row.cov.type]}）`), el('strong', { class: 'accident-person-y1', 'data-base': row.base }, `首年 ${money(y1)}`)));
      }
      overview.append(list);
    }

    const sheets = [overview];
    for (const row of rows) {
      const y1 = row.base * family * offer;
      const y2 = row.base * family * (1 - ncd);
      const planLabel = row.cov.type === 'adult' ? `第${row.cov.occ}類職業` : `計劃${row.cov.plan}`;
      const sheet = el('section', { class: 'accident-sheet', 'data-sheet': 'person' });
      sheet.append(el('h3', {}, `${row.name} · ${typeLabel[row.cov.type]} · ${planLabel}`));
      const lines = el('div', { class: 'quote-lines' });
      for (const [label, value] of row.lines) lines.append(el('div', {}, el('span', {}, label), el('strong', {}, money(value))));
      lines.append(el('div', {}, el('span', {}, '原價'), el('strong', {}, `${money(row.base)}/年`)));
      sheet.append(lines);
      const personTotals = el('div', { class: 'totals' });
      personTotals.append(el('div', {}, el('span', {}, '首年保費'), el('strong', { class: 'accident-person-y1' }, money(y1))));
      personTotals.append(el('div', {}, el('span', {}, '第二年保費'), el('strong', { class: 'accident-person-y2' }, money(y2))));
      sheet.append(personTotals);
      const benefits = el('section', { class: 'benefit-summary product-benefit-summary' });
      benefits.append(el('div', { class: 'benefit-summary__heading' }, el('h3', {}, '主要保障內容'), el('span', {}, '港幣 · 最高保障額')));
      const benefitRows = el('div', { class: 'benefit-rows' });
      for (const [label, value] of benefitList(row.cov)) benefitRows.append(el('div', {}, el('span', {}, label), el('strong', {}, value)));
      benefits.append(benefitRows);
      sheet.append(benefits);
      sheets.push(sheet);
    }
    const footer = el('footer', { class: 'quote-paper__footer' }, `報價日期 ${today} · 金額為港幣 · 顯示金額按原工具四捨五入至元 · 費率未改`);
    const disclaimer = el('p', { class: 'disclaimer' }, '來源：隨心保個人意外保險計劃小冊子 ZXS-003-01-2025C 保費表。此報價僅供參考，實際保費、徵費及承保以蘇黎世保險正式核保及保單條款為準。');
    article.replaceChildren(...sheets, disclaimer, footer);
    $('#accidentWa').value = whatsApp(rows, { year1, year2, totalBase, family, offer, ncd, count, customer, today });
  }

  function whatsApp(rows, quote) {
    const lines = [];
    const { year1, year2, totalBase, family, offer, ncd, count, customer, today } = quote;
    if (waStyle === 'pro') {
      lines.push('🛡️ *蘇黎世隨心保 · 個人意外保險*');
      lines.push(`📅 報價日期：${today}`);
      if (customer) lines.push(`👤 客戶：${customer}`);
      lines.push('');
    } else if (waStyle === 'warm') {
      lines.push(`Hello${customer ? ' ' + customer : ''}！`);
      lines.push('');
      lines.push('幫你整理咗一份蘇黎世「隨心保」個人意外保險嘅報價，意外冇得預，有份保障喺手，自己同屋企人都安心啲。');
      lines.push('');
    } else {
      lines.push(`喂${customer ? ' ' + customer : ''}`);
      lines.push('');
      lines.push('幫你計咗蘇黎世「隨心保」意外險。跌親整親嗰刻先嚟後悔就遲，有份傍住個心都定啲：');
      lines.push('');
    }
    lines.push('━━━━━━━━━━━━━━━');
    lines.push(`💰 *保費總覽（${count}位受保人）*`);
    lines.push(`首年總保費：*${money(year1)}/年*`);
    lines.push(`　　　　　約 ${money(year1 / 12)}/月`);
    lines.push(`第二年起：*${money(year2)}/年*`);
    lines.push(`　　　　　約 ${money(year2 / 12)}/月`);
    if (totalBase - year1 > 0.5) lines.push(`首年節省：${money(totalBase - year1)}`);
    if (totalBase - year2 > 0.5) lines.push(`第二年起每年節省：${money(totalBase - year2)}`);
    lines.push('');
    for (const row of rows) {
      const y1 = row.base * family * offer;
      const y2 = row.base * family * (1 - ncd);
      const planLabel = row.cov.type === 'adult' ? `第${row.cov.occ}類職業` : `計劃${row.cov.plan}`;
      lines.push('━━━━━━━━━━━━━━━');
      lines.push(`👤 *${row.name}（${typeLabel[row.cov.type]} · ${planLabel}）*`);
      lines.push('');
      lines.push(`🔹 意外死亡／永久傷殘：*${money(row.cov.death)}*`);
      lines.push(`🔹 住院醫療費用上限：*${money(row.cov.hosp)}* /次`);
      lines.push(`🔹 跌打·針灸·物理治療：*${money(row.cov.opd)}* /次（醫療30%）`);
      lines.push(`🔹 每日住院現金：*HK$${num(row.cov.cash)}/日*（最長${row.cov.cashD}天）`);
      if (row.cov.wk) lines.push(`🔹 每週入息保障：*${money(row.cov.wk.amt)}/週*（最長${row.cov.wk.wks}週）`);
      if (row.cov.dis) lines.push(`🔹 長者指定疾病津貼：${row.cov.dis}`);
      lines.push('');
      lines.push(`💵 首年保費：${money(y1)}`);
      lines.push(`💵 第二年起：${money(y2)}/年`);
      lines.push('');
    }
    lines.push('━━━━━━━━━━━━━━━');
    if (waStyle === 'pro') {
      lines.push('✅ 全球性個人意外保障');
      lines.push('✅ 涵蓋業餘運動（冬季運動·潛水·攀石·騎馬等）');
      lines.push('✅ 終身續保，無須身體檢查');
      lines.push('✅ 蘇黎世保險 · 24小時緊急支援');
    } else if (waStyle === 'warm') {
      lines.push('呢個計劃全球都保，平時做開嘅運動（滑雪、潛水、攀石）都 cover。');
      lines.push('可以一直續保，唔使驗身。蘇黎世有 24 小時緊急支援。');
    } else {
      lines.push('全球保，連冬季運動／潛水／攀石都照保。');
      lines.push('可以保到老，又唔使驗身。跌打針灸物理治療都 claim 到。');
    }
    lines.push('');
    lines.push('此報價僅供參考，實際保費以蘇黎世保險正式核保及保單條款為準。');
    return lines.join('\n');
  }

  async function copyText(text, button) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const fallback = document.createElement('textarea');
      fallback.value = text;
      fallback.style.position = 'fixed';
      fallback.style.top = '0';
      document.body.append(fallback);
      fallback.focus();
      fallback.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      fallback.remove();
    }
    $('#copyStatus').textContent = ok ? '已複製，可以貼到 WhatsApp。' : '未能自動複製，請選取文字後手動複製。';
    if (ok && button) {
      const label = button.textContent;
      button.textContent = '已複製 ✓';
      setTimeout(() => { button.textContent = label; }, 1800);
    }
  }

  function clearCaptureNav() {
    $('#accidentCaptureNav')?.remove();
    document.querySelectorAll('#accidentQuote .accident-sheet').forEach((sheet) => { sheet.hidden = false; });
  }

  function showCapturePage() {
    const sheets = [...document.querySelectorAll('#accidentQuote .accident-sheet')];
    sheets.forEach((sheet, index) => { sheet.hidden = index !== captureIndex; });
    const label = $('#accidentPageLabel');
    if (label) label.textContent = `${captureIndex + 1} / ${sheets.length}`;
  }

  function enterCapture() {
    renderQuote();
    if ($('#accidentQuote').hidden) return;
    clearCaptureNav();
    document.body.classList.add('capture-mode');
    const bar = $('#captureToolbar');
    bar.hidden = false;
    const sheets = [...document.querySelectorAll('#accidentQuote .accident-sheet')];
    if (sheets.length > 1) {
      captureIndex = 0;
      const nav = el('span', { id: 'accidentCaptureNav' },
        el('button', { type: 'button', id: 'accidentPrev' }, '上一頁'),
        ' ',
        el('span', { id: 'accidentPageLabel' }, ''),
        ' ',
        el('button', { type: 'button', id: 'accidentNext' }, '下一頁'));
      bar.append(nav);
      $('#accidentPrev').addEventListener('click', () => {
        captureIndex = Math.max(0, captureIndex - 1);
        showCapturePage();
      });
      $('#accidentNext').addEventListener('click', () => {
        captureIndex = Math.min(sheets.length - 1, captureIndex + 1);
        showCapturePage();
      });
      showCapturePage();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function addPerson(partial) {
    persons.push({
      id: ++pid,
      name: '',
      type: 'adult',
      plan: 'B',
      occ: 1,
      dOpt: 2,
      hOpt: 2,
      wOpt: 0,
      ec: '1-2',
      ...partial,
    });
  }

  function onPeopleEvent(event) {
    const card = event.target.closest('.person-card');
    if (!card) return;
    const person = persons.find((item) => item.id === Number(card.dataset.id));
    if (!person) return;
    const fieldName = event.target.dataset.field;
    if (!fieldName) return;
    if (event.type === 'click' && fieldName !== 'remove') return;
    if (fieldName === 'remove') {
      persons = persons.filter((item) => item !== person);
      renderPeople();
      renderQuote();
      return;
    }
    if (fieldName === 'name') {
      person.name = event.target.value;
      renderQuote();
      return;
    }
    if (fieldName === 'weekOn') {
      person.wOpt = event.target.checked ? 1 : 0;
      clampAdult(person);
      renderPeople();
      renderQuote();
      return;
    }
    if (fieldName === 'occ' || fieldName === 'dOpt' || fieldName === 'hOpt' || fieldName === 'wOpt') person[fieldName] = Number(event.target.value);
    else person[fieldName] = event.target.value;
    if (fieldName === 'type' && person.type === 'adult') {
      person.occ = person.occ || 1;
      person.dOpt = person.dOpt || 2;
      person.hOpt = person.hOpt || 2;
    }
    clampAdult(person);
    renderPeople();
    renderQuote();
  }

  const section = el('main', { id: 'accidentWorkspace', class: 'workspace new-workspace', hidden: true });
  const form = el('form', { id: 'accidentForm', class: 'quote-form' });
  form.append(
    el('h2', {}, '意外保險'),
    el('p', { class: 'intro' }, 'Zurich 隨心保個人意外保險。可加多位受保人，幼青、成人同長者一齊計。'),
    field('客戶名稱（選填）', el('input', { id: 'accidentCustomer', type: 'text', maxlength: '40', placeholder: '報價同 WhatsApp 用' })),
    el('div', { id: 'accidentPeople' }),
    el('button', { type: 'button', class: 'secondary-button', id: 'accidentAdd' }, '加入受保人'),
    el('p', { id: 'accidentFamilyNote', class: 'source-note' }, ''),
    el('fieldset', {},
      el('legend', {}, '首年優惠'),
      el('div', { class: 'segmented segmented--four' },
        ...[['1', '無', '原價'], ['0.9', '九折', '90%'], ['0.85', '八五折', '85%'], ['0.8', '八折', '80%']].map(([value, label, note], index) => {
          const input = el('input', { type: 'radio', name: 'accidentOffer', value });
          if (index === 0) input.checked = true;
          return el('label', {}, input, el('span', {}, label, el('small', {}, note)));
        }))),
    el('fieldset', {},
      el('legend', {}, '第二年起無索償折扣'),
      el('div', { class: 'segmented segmented--four' },
        ...[['0', '無', '0%'], ['0.05', '95折', '5%'], ['0.1', '九折', '10%'], ['0.15', '八五折', '15%']].map(([value, label, note], index) => {
          const input = el('input', { type: 'radio', name: 'accidentNcd', value });
          if (index === 0) input.checked = true;
          return el('label', {}, input, el('span', {}, label, el('small', {}, note)));
        }))),
    el('p', { class: 'source-note' }, '家庭折扣按人數自動乘上：2 人 ×0.9、3 至 5 人 ×0.85、多過 5 人 ×0.8。首年＝原價 × 家庭折扣 × 首年優惠。第二年＝原價 × 家庭折扣 ×（1 − 無索償折扣）。費率沿用隨心保小冊子 ZXS-003-01-2025C，沒有改數字。'),
    el('p', { id: 'accidentError', class: 'error-message', role: 'alert', hidden: true }, ''),
  );
  const aside = el('aside', { class: 'result-panel', 'aria-live': 'polite' });
  aside.append(
    el('article', { id: 'accidentQuote', class: 'quote-paper' }),
    el('div', { class: 'result-actions' },
      el('div', { class: 'tone-row', id: 'accidentTones' },
        ...[['pro', '專業'], ['warm', '親切'], ['plain', '貼地']].map(([value, label]) => el('button', { type: 'button', class: value === 'pro' ? 'dark-button' : 'secondary-button', 'data-tone': value }, label))),
      el('textarea', { id: 'accidentWa', readonly: true, 'aria-label': '隨心保 WhatsApp 文字' }),
      el('button', { type: 'button', class: 'secondary-button', id: 'accidentCopyQuote' }, '複製報價文字'),
      el('button', { type: 'button', class: 'dark-button', id: 'accidentCopyWa' }, '複製 WhatsApp 文字'),
      el('button', { type: 'button', class: 'dark-button', id: 'accidentCapture' }, '截圖模式')),
    el('section', { class: 'document-links' },
      el('div', {}, el('h2', {}, '計價說明'), el('p', {}, '幼青年費 A 780／B 1,500。長者第1–2類 A 2,160／B 3,360，第3–5類 A 3,240／B 5,040。成人死亡費率 0.12／0.14／0.20／0.28／0.42%，住院 3.70／4.20／6.70／8.00／9.00%，每週入息 30／35／55／85／125%。職業上限同原工具 dMax／hMax／wMax。')),
    ),
  );
  section.append(form, aside);
  $('#helperWorkspace').after(section);

  $('#accidentPeople').addEventListener('input', onPeopleEvent);
  $('#accidentPeople').addEventListener('change', onPeopleEvent);
  $('#accidentPeople').addEventListener('click', onPeopleEvent);
  $('#accidentAdd').addEventListener('click', () => { addPerson(); renderPeople(); renderQuote(); });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', (event) => {
    if (event.target.closest('#accidentPeople')) return;
    renderQuote();
  });
  form.addEventListener('change', (event) => {
    if (event.target.closest('#accidentPeople')) return;
    renderQuote();
  });
  $('#accidentTones').addEventListener('click', (event) => {
    const button = event.target.closest('[data-tone]');
    if (!button) return;
    waStyle = button.dataset.tone;
    $('#accidentTones').querySelectorAll('button').forEach((item) => {
      item.className = item === button ? 'dark-button' : 'secondary-button';
    });
    renderQuote();
  });
  $('#accidentCopyQuote').addEventListener('click', () => {
    renderQuote();
    if (!$('#accidentQuote').hidden) copyText($('#accidentQuote').innerText, $('#accidentCopyQuote'));
  });
  $('#accidentCopyWa').addEventListener('click', () => copyText($('#accidentWa').value, $('#accidentCopyWa')));
  $('#accidentCapture').addEventListener('click', enterCapture);
  $('#exitCaptureButton').addEventListener('click', clearCaptureNav);

  addPerson();
  renderPeople();
  renderQuote();
})();
