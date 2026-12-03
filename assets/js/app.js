/* ============================================================
   应用逻辑：状态、渲染、交互
   ============================================================ */
(function(){
  "use strict";

  const $  = (s, el=document) => el.querySelector(s);
  const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));

  /* ---------------- 基础工具 ---------------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => Date.now() + Math.floor(Math.random()*1000);
  const num = v => (v===""||v===null||v===undefined||isNaN(v)) ? 0 : Number(v);
  const pn  = v => (v===""||v===null||v===undefined||isNaN(v)) ? null : Number(v);
  const clamp = (n,min,max) => Math.max(min, Math.min(max, n));
  const pct = (a,b) => b ? Math.round(a/b*100) : 0;
  const avg = arr => arr.length ? arr.reduce((s,x)=>s+x,0)/arr.length : 0;
  const safeFile = s => String(s||"文件").replace(/[\\/:*?"<>|]/g,"_");

  function esc(s){
    return String(s==null?"":s)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }
  function todayISO(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
  function dateCN(iso){
    const d = iso ? new Date(iso+"T00:00:00") : new Date();
    if(isNaN(d)) return iso || "";
    const wk = "日一二三四五六"[d.getDay()];
    return `${d.getMonth()+1}月${d.getDate()}日 周${wk}`;
  }
  function fullDateCN(){
    const d=new Date();
    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 · 周${"日一二三四五六"[d.getDay()]}`;
  }
  function greeting(){
    const h=new Date().getHours();
    if(h<6) return "夜深了";
    if(h<9) return "早上好";
    if(h<12) return "上午好";
    if(h<14) return "中午好";
    if(h<18) return "下午好";
    return "晚上好";
  }
  function semesterWeek(){
    const s = state.semester || {};
    if(!s.start) return 1;
    const start = new Date(s.start + "T00:00:00");
    if(isNaN(start)) return 1;
    const diff = Math.floor((Date.now() - start.getTime()) / 86400000);
    return clamp(Math.floor(diff/7) + 1, 1, s.weeks || 20);
  }

  /* ---------------- 状态 ---------------- */
  let state;
  const ui = { q:{}, status:{} };

  function loadState(){
    let base = clone(DEFAULT_STATE);
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(raw){
        const saved = JSON.parse(raw);
        if(saved && typeof saved === "object"){
          Object.keys(base).forEach(k => { if(saved[k] !== undefined) base[k] = saved[k]; });
        }
      }
    }catch(e){ console.warn("读取本地数据失败", e); }
    // 兼容旧数据：按考试名称补全考试类型
    if(Array.isArray(base.exams)){
      base.exams.forEach(e=>{
        if(!e.type) e.type = /期中/.test(e.name) ? "期中考试" : /期末/.test(e.name) ? "期末考试" : /模拟/.test(e.name) ? "模拟考试" : "月考";
      });
    }
    // 教师账号迁移：旧默认“王雅琴”统一改为“黄思雨”
    if(base.profile && base.profile.name === "王雅琴") base.profile.name = "黄思雨";
    if(base.auth && base.auth.username === "王雅琴"){
      base.auth.username = (base.profile && base.profile.name) || "黄思雨";
    }
    (base.design || []).forEach(d => { if(d.teacher === "王雅琴") d.teacher = "黄思雨"; });
    return base;
  }
  function save(){
    try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch(e){ console.warn("保存失败", e); return false; }
  }

  /* 旧示例名单 → 班级真实名单的一次性迁移 */
  const OLD_TO_NEW_NAME = {
    "张小雨":"陈佳乐", "李泽宇":"陈语凡", "陈思远":"陈语菲", "王一诺":"陈紫嫕",
    "刘子涵":"成灏严", "赵明轩":"付迦然", "孙悦然":"付鑫豪", "周天佑":"何雨檬",
    "吴佳怡":"胡夏天", "郑浩然":"胡亦辰", "冯雨桐":"胡语菲", "何俊杰":"敬可心",
    "许静雯":"李晨榽", "罗嘉豪":"罗嘉豪",
  };
  function migrateRoster(){
    if(state.meta && state.meta.rosterVersion === 2) return;
    if(state.profile){
      if(!state.profile.school || state.profile.school === "实验中学"){
        state.profile.school = "成都教科院附中（成都高新中学）一街校区";
      }
      const cls = state.profile.classes || [];
      if(!cls.length || cls.includes("初二(3)班") || cls.includes("初二(5)班")){
        state.profile.classes = ["初2026级4班"];
      }
    }
    const roster = (typeof STUDENT_ROSTER !== "undefined") ? STUDENT_ROSTER : [];
    (state.exams || []).forEach(exam => {
      const byName = {};
      (exam.rows || []).forEach(r => {
        const nn = OLD_TO_NEW_NAME[r.name] || r.name;
        if(!byName[nn]) byName[nn] = r;
      });
      if(roster.length){
        exam.rows = roster.map((s, i) => {
          const old = byName[s.name];
          const row = { id:i+1, no:String(s.no), name:s.name,
            a: old && old.a != null ? old.a : null,
            b: old && old.b != null ? old.b : null };
          if(old && old.items) row.items = old.items;
          return row;
        });
      }
      if(exam.cls === "初二(3)班" || exam.cls === "初二(5)班" || !exam.cls){
        exam.cls = (state.profile && state.profile.classes[0]) || exam.cls;
      }
    });
    (state.composition || []).forEach(c => {
      if(OLD_TO_NEW_NAME[c.student]) c.student = OLD_TO_NEW_NAME[c.student];
    });
    (state.evaluation || []).forEach(e => {
      const nn = OLD_TO_NEW_NAME[e.student];
      if(nn){
        if(e.title) e.title = String(e.title).split(e.student).join(nn);
        e.student = nn;
      }
    });
    state.meta = Object.assign({}, state.meta, { rosterVersion:2 });
    save();
  }

  function curExam(){
    return state.exams.find(e => e.id === state.currentExam) || state.exams[0] || null;
  }
  function hasScore(r){
    return (r.a !== null && r.a !== undefined) || (r.b !== null && r.b !== undefined);
  }
  function rowTotal(r){
    return hasScore(r) ? num(r.a) + num(r.b) : null;
  }
  function examTotals(exam){
    if(!exam) return [];
    return exam.rows
      .filter(hasScore)
      .map(r => ({ ...r, total: num(r.a) + num(r.b) }))
      .sort((x,y) => y.total - x.total);
  }
  function examStats(exam){
    const list = examTotals(exam);
    const totals = list.map(r => r.total);
    return {
      count: list.length,
      avg: totals.length ? Math.round(avg(totals)*10)/10 : 0,
      pass: totals.filter(t => t >= 90).length,
      excellent: totals.filter(t => t >= 120).length,
      max: totals.length ? Math.max(...totals) : 0,
      min: totals.length ? Math.min(...totals) : 0,
      rows: exam ? exam.rows.length : 0,
    };
  }

  /* ---------------- 小题得分 / 学情分析数据 ---------------- */
  const QUESTIONS = (typeof CHINESE_QUESTIONS !== "undefined") ? CHINESE_QUESTIONS : [];
  function itemSum(items, section){
    if(!items) return null;
    let sum = 0, hit = 0;
    QUESTIONS.filter(q=>q.section===section).forEach(q=>{
      const v = items[q.key];
      if(v!==undefined && v!==null && v!==""){ sum += num(v); hit++; }
    });
    return hit ? Math.round(sum*10)/10 : null;
  }
  function questionStats(exam){
    if(!exam) return [];
    const rows = exam.rows.filter(r=>r.items && Object.keys(r.items).length);
    return QUESTIONS.map(q=>{
      const vals = rows.map(r=>r.items[q.key]).filter(v=>v!==undefined && v!==null && v!=="");
      if(!vals.length) return null;
      const mean = avg(vals.map(num));
      return { ...q, n:vals.length, mean:Math.round(mean*10)/10, rate:Math.round(mean/q.full*1000)/10 };
    }).filter(Boolean);
  }
  function kpStats(exam){
    const map = {};
    questionStats(exam).forEach(q=>{
      if(!map[q.kp]) map[q.kp] = { kp:q.kp, full:0, got:0, n:q.n };
      map[q.kp].full += q.full;
      map[q.kp].got += q.mean;
    });
    return Object.values(map).map(k=>({ ...k, rate: k.full ? Math.round(k.got/k.full*1000)/10 : 0 }))
      .sort((a,b)=>a.rate-b.rate);
  }
  function analysisSuggestions(st, qStats, kpStats){
    const list = [];
    if(!qStats.length){
      list.push("尚未导入小题成绩，导入后系统将自动生成逐题得分率、知识点薄弱项与教学建议。");
      if(st.count) list.push(`本次考试已有 ${st.count} 人总分成绩，平均分 ${st.avg} 分，及格率 ${pct(st.pass,st.count)}%，优秀率 ${pct(st.excellent,st.count)}%。`);
      return list;
    }
    qStats.filter(q=>q.rate<60).sort((a,b)=>a.rate-b.rate).slice(0,3)
      .forEach(q=>list.push(`「${q.label}」得分率仅 ${q.rate}%（均分 ${q.mean} / ${q.full}），建议课堂重点讲评该题思路与答题规范。`));
    const weakest = kpStats[0];
    if(weakest && weakest.rate<75) list.push(`知识点「${weakest.kp}」整体得分率 ${weakest.rate}%，是本次考试最薄弱板块，建议安排专项训练。`);
    const strongest = [...kpStats].sort((a,b)=>b.rate-a.rate)[0];
    if(strongest && strongest.rate>=80) list.push(`知识点「${strongest.kp}」得分率 ${strongest.rate}%，掌握较好，可安排变式拓展练习。`);
    if(st.count) list.push(`全班 ${st.count} 人参考，平均分 ${st.avg} 分，及格率 ${pct(st.pass,st.count)}%（≥90 分），优秀率 ${pct(st.excellent,st.count)}%（≥120 分）。`);
    return list;
  }

  /* ---------------- 视觉小件 ---------------- */
  function ring(percent, color, label){
    const r=22, c=2*Math.PI*r, p=clamp(percent,0,100);
    const off=c*(1-p/100);
    return `<div class="ring">
      <svg width="52" height="52" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="var(--surface-nested)" stroke-width="5"/>
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"
          stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
      </svg>
      ${label ? `<div class="rv">${label}</div>` : ""}
    </div>`;
  }
  function simpleStat(ic, color, label, value, unit){
    return `<div class="stat"><div class="sti" style="color:${color}">${icon(ic,22)}</div>
      <div><div class="num">${value}<small> ${unit||""}</small></div><div class="lbl">${label}</div></div>
    </div>`;
  }
  function statTile(percent, color, label, numText, sub){
    return `<div class="stat">${ring(percent, color, "")}
      <div><div class="num">${numText}<small>${sub||""}</small></div><div class="lbl">${label}</div></div>
    </div>`;
  }
  function tagClass(v){
    if(["已完成","已批改","已讲评","已发布"].includes(v)) return "green";
    if(["进行中","批改中","制作中","已使用","已布置","待审"].includes(v)) return "blue";
    if(["待批改","待制作","待布置","草案","未使用","未开始","需要关注"].includes(v)) return "amber";
    if(["难","重点"].includes(v)) return "red";
    if(v==="易") return "green";
    return "";
  }
  function tagsHTML(mod, rec){
    return mod.fields.filter(f=>f.card).map(f=>{
      let v = rec[f.key];
      if(v===null||v===undefined||v==="") return "";
      let text = v + (f.suffix||"");
      if(f.key==="score") text = "得分 " + v;
      return `<span class="tag ${tagClass(v)}">${esc(text)}</span>`;
    }).join("");
  }

  /* ---------------- 提示 / 弹窗 ---------------- */
  function toast(msg){
    const root = $("#toastRoot");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(()=>{ el.style.opacity="0"; el.style.transition="opacity .3s"; }, 1700);
    setTimeout(()=> el.remove(), 2100);
  }

  function openModal(opts){
    const root = $("#modalRoot");
    root.innerHTML = `<div class="modal-mask" id="mask">
      <div class="modal ${opts.wide?"wide":""}">
        <div class="modal-head"><h3>${esc(opts.title)}</h3>
          <button class="icon-btn" data-close title="关闭">${icon("close",18)}</button></div>
        <div class="modal-body">${opts.body}</div>
        <div class="modal-foot">${opts.foot || `<button class="btn" data-close>取消</button><button class="btn primary" id="mSave">保存</button>`}</div>
      </div>
    </div>`;
    const close = () => { root.innerHTML=""; };
    $$("[data-close]", root).forEach(b => b.onclick = close);
    $("#mask", root).addEventListener("click", e => { if(e.target.id==="mask") close(); });
    if(opts.onMount) opts.onMount(root, close);
    return { close };
  }
  function confirmDialog(text, onOk){
    openModal({
      title:"请确认",
      body:`<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.7;padding:4px 0 10px">${esc(text)}</p>`,
      foot:`<button class="btn" data-close>取消</button><button class="btn danger" id="mOk">确认删除</button>`,
      onMount(root, close){
        $("#mOk", root).onclick = () => { close(); onOk(); };
      }
    });
  }

  /* ---------------- 顶部 / 侧栏 ---------------- */
  const EXTRA_VIEWS = {
    home:{ title:"首页总工作台", desc:"今天，也从最重要的一件事开始" },
    prep:{ title:"备课中心", desc:"单元备课进度与教学资源总览" },
    designer:{ title:"教案设计", desc:"按校本模板编辑 · 右侧实时预览 · 导出 Word / PDF" },
    analytics:{ title:"学情分析与学生评价", desc:"用数据看见班级的进步与薄弱点" },
    scores:{ title:"考试成绩录入", desc:"A 卷 100 + B 卷 50 = 单科 150 分" },
    resources:{ title:"资源库", desc:"课件 · 教案 · 试卷 · 素材，一处归档" },
    textbook:{ title:"教材目录", desc:"按单元查看篇目与教学进度" },
    classes:{ title:"班级与学生档案", desc:"名单 · 基础信息 · 个人档案" },
    records:{ title:"阅读与写作记录", desc:"记录每个孩子的阅读与写作成长" },
    ai:{ title:"AI 助手", desc:"备课 · 文本解读 · 命题 · 评语 · 家校沟通" },
    trash:{ title:"回收站", desc:"误删内容可在这里恢复" },
    papers:{ title:"组卷中心", desc:"从题库选择题目，快速生成试卷" },
    profile:{ title:"个人资料", desc:"教师信息 · 学期设置 · 数据与账号" },
  };
  function viewMeta(v){
    if(EXTRA_VIEWS[v]) return EXTRA_VIEWS[v];
    const m = MODULES[v];
    return m ? { title:m.name, desc:m.desc } : { title:"工作台", desc:"" };
  }
  function navBadge(key){
    if(key==="composition"){
      const n = state.composition.filter(r=>r.status==="待批改"||r.status==="批改中").length;
      return n ? `<span class="badge">${n}</span>` : "";
    }
    if(key==="homework"){
      const n = state.homework.filter(r=>r.status==="批改中").length;
      return n ? `<span class="badge">${n}</span>` : "";
    }
    return "";
  }

  function renderSidebar(){
    const p = state.profile;
    const nav = NAV.map(g => `
      <div class="nav-sep">${g.group}</div>
      ${g.items.map(([key,name,ic])=>`
        <button class="navi ${state.view===key?"active":""}" data-view="${key}">
          ${icon(ic,18)}<span>${name}</span>${navBadge(key)}
        </button>`).join("")}
    `).join("");

    $("#sidebar").innerHTML = `
      <div class="brand" id="brandGo" title="查看个人资料">
        <div class="ava">${esc(p.name.slice(0,1))}</div>
        <div><h1>语文教师工作台</h1><p>${esc(p.school)} · ${esc(p.grade)}</p></div>
      </div>
      <nav class="nav">${nav}</nav>
      <div class="foot">
        <span>数据保存在本机浏览器</span>
        <div class="foot-links">
          <button id="ftrSettings">设置</button>
          <button id="ftrTrash">回收站</button>
          <button id="btnReset">重置</button>
        </div>
      </div>`;

    $$(".navi").forEach(b => b.onclick = () => { state.view = b.dataset.view; save(); render(); });
    $("#brandGo").onclick = () => { state.view = "profile"; save(); render(); };
    $("#ftrSettings").onclick = openSettingsModal;
    $("#ftrTrash").onclick = () => { state.view = "trash"; save(); render(); };
    $("#btnReset").onclick = () => confirmDialog("确定清空本机的所有工作台数据并恢复示例内容吗？该操作不可撤销。", () => {
      localStorage.removeItem(STORAGE_KEY);
      state = clone(DEFAULT_STATE);
      save(); render(); toast("已恢复示例数据");
    });
  }

  function renderHeader(){
    const meta = viewMeta(state.view);
    const pending = state.todos.filter(t=>!t.done).length;
    $("#topbar").innerHTML = `
      <div><h2>${meta.title}</h2><p>${meta.desc}</p></div>
      <div class="spacer"></div>
      <button class="btn sm" id="globalSearchBtn">${icon("search",15)} 全局搜索</button>
      <div class="date-chip">${icon("calendar",15)} ${fullDateCN()}</div>
      <div class="date-chip">${icon("clock",15)} 第 ${semesterWeek()} 周</div>
      <div class="date-chip">${icon("check",15)} 今日待办 ${pending} 项</div>`;
    $("#globalSearchBtn").onclick = openGlobalSearch;
  }

  /* ---------------- 首页 ---------------- */
  function renderHome(){
    const p = state.profile;
    const designTotal = state.design.length;
    const designDone = state.design.filter(r=>r.status==="已完成").length;
    const compTotal = state.composition.length;
    const compDone = state.composition.filter(r=>r.status==="已批改").length;
    const exam = curExam();
    const st = examStats(exam);
    const readP = Math.round(avg(state.classics.map(c=>num(c.progress))));
    const quote = QUOTES[(new Date().getDay()+6)%7];
    const todayDow = (new Date().getDay() + 6) % 7 + 1;
    const todayCourses = (state.schedule||[]).filter(c=>c.day===todayDow)
      .sort((a,b)=>String(a.period).localeCompare(String(b.period),"zh"));
    const pendingHw = (state.homework||[]).filter(h=>h.status!=="已完成").slice(0,4);
    const recentRes = [...(state.resources||[])].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,4);
    const courseHTML = todayCourses.map(c=>`
      <div class="rrow"><span class="rn hot">${esc(c.period)}</span>
        <b>${esc(c.topic)}</b><span class="rs" style="font-weight:600;color:var(--text-tertiary);font-size:12px">${esc(c.room||"")}</span>
        <button class="icon-btn no-print" data-delcourse="${c.id}" title="删除课程">${icon("trash",14)}</button></div>`).join("") ||
      `<div class="muted" style="font-size:12.5px;padding:10px 0">今天没有排课，点击右上角添加。</div>`;
    const pendingHwHTML = pendingHw.map(h=>`
      <div class="rrow click-row" data-hwgo="${h.id}"><b>${esc(h.title)}</b>
        <span class="tag ${tagClass(h.status)}">${esc(h.status)}</span></div>`).join("") ||
      `<div class="muted" style="font-size:12.5px;padding:10px 0">暂无待批作业</div>`;
    const recentResHTML = recentRes.map(r=>`
      <div class="rrow click-row" data-resgo="${r.id}"><span class="rn">${icon(r.favorite?"star":"filetext",13)}</span>
        <b style="font-weight:600">${esc(r.name)}</b><span class="tag">${esc(r.category)}</span></div>`).join("") ||
      `<div class="muted" style="font-size:12.5px;padding:10px 0">资源库还是空的</div>`;
    const aiQuickHTML = [
      ["备课方案","filetext","lesson"], ["文本解读","book-open","text"],
      ["题目生成","sparkles","quiz"], ["作文评语","pen","comment"], ["家校沟通","chat","family"],
    ].map(([label,ic,key])=>`
      <button class="qbtn" data-ai="${key}"><span class="qi">${icon(ic,16)}</span>${label}</button>`).join("");

    const stats = [
      statTile(pct(designDone,designTotal), "var(--module-2)", "备课完成率", pct(designDone,designTotal)+"%", ` ${designDone}/${designTotal}`),
      statTile(pct(compDone,compTotal), "var(--module-4)", "作文批改率", pct(compDone,compTotal)+"%", ` ${compDone}/${compTotal}`),
      statTile(pct(st.count,st.rows), "var(--module-3)", "成绩录入完成", pct(st.count,st.rows)+"%", ` ${st.count}/${st.rows}`),
      statTile(readP, "var(--module-1)", "名著平均阅读进度", readP+"%", " 整本书"),
    ].join("");

    const todoHTML = state.todos.slice(0,5).map(t=>`
      <div class="todo ${t.done?"done":""}">
        <button class="cb" data-todo="${t.id}" title="标记完成">${icon("check",13,2.4)}</button>
        <div class="tx"><b>${esc(t.text)}</b><span>${esc(t.note||"")}</span></div>
        <span class="pri ${t.level}">${t.level==="high"?"重要":t.level==="mid"?"一般":"随手"}</span>
      </div>`).join("") || `<div class="empty" style="padding:24px 0"><b>今天没有待办</b>点击右上角添加一条</div>`;

    const overviewRows = [
      ["班级平均分", st.avg ? st.avg+" 分" : "—", exam?exam.name:""],
      ["及格率 / 优秀率", `${pct(st.pass,st.count)}% / ${pct(st.excellent,st.count)}%`, "≥90 及格 · ≥120 优秀"],
      ["待批改作文", state.composition.filter(r=>r.status!=="已批改").length+" 篇", "作文与批改"],
      ["待讲评阅读", state.reading.filter(r=>r.status==="已使用").length+" 篇", "现代文阅读"],
      ["进行中名著", state.classics.filter(r=>r.status==="进行中").length+" 本", "名著导读"],
    ].map(([k,v,s])=>`
      <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">${k}</b>
        <span class="rs ${k==="待批改作文"&&parseInt(v)>0?"bad":""}">${v}</span></div>`).join("");

    const quick = [
      ["新建教案","filetext","design"],["录入成绩","table","scores"],["记作业","clipboard","homework"],
      ["写评语","pen","composition"],["添题","sparkles","question"],["记评价","user","evaluation"],
    ].map(([label,ic,key])=>`
      <button class="qbtn" data-quick="${key}"><span class="qi">${icon(ic,16)}</span>${label}</button>`).join("");

    const mods = [
      ["prep","备课中心","book","var(--module-1)","单元进度与资源","篇"],
      ["design","备课与教学设计","filetext","var(--module-2)","单篇教案与板书","篇"],
      ["courseware","课件制作与课堂活动","layout","var(--module-3)","导入·朗读·活动","项"],
      ["homework","作业与练习设计","clipboard","var(--module-1)","分层作业与批改","项"],
      ["composition","作文与批改","pen","var(--module-4)","评分与评语","篇"],
      ["question","编题中心","sparkles","var(--module-5)","题型·难度·知识点","道"],
      ["reading","现代文阅读","book-open","var(--module-2)","篇目与训练重点","篇"],
      ["classics","名著导读","library","var(--module-3)","整本书阅读","本"],
      ["analytics","学情分析与学生评价","chart","var(--module-4)","数据与评价","次"],
      ["scores","考试成绩录入","table","var(--module-5)","A/B 卷与排名","人"],
    ].map(([key,name,ic,color,desc,unit])=>{
      let n;
      if(key==="prep") n = state.design.length;
      else if(key==="analytics") n = state.exams.length;
      else if(key==="scores") n = exam ? exam.rows.length : 0;
      else n = (state[key]||[]).length;
      return `<div class="mod" data-go="${key}">
        <div class="mi" style="color:${color}">${icon(ic,21)}</div>
        <h4>${name}</h4><p>${desc}</p>
        <div class="mfoot"><b>${n}</b>${unit}</div>
      </div>`;
    }).join("");

    $("#view").innerHTML = `
      <section class="hero">
        <div class="hero-in">
          <span class="eyebrow">${icon("sparkles",12)} 教学 · 阅读 · 成长</span>
          <h1>${greeting()}，<em>${esc(p.name)}</em>老师</h1>
          <p class="quote">${quote}</p>
          <div class="hero-date">
            <span>${icon("calendar",14)} ${fullDateCN()}</span>
            <span>${icon("user",14)} ${p.classes.join(" · ")}</span>
            <span>${icon("target",14)} 今日待办 ${state.todos.filter(t=>!t.done).length} 项</span>
          </div>
          <button class="btn" id="homeSettings" style="margin-top:16px">${icon("edit",14)} 设置资料与备份</button>
        </div>
      </section>

      <div class="grid g4">${stats}</div>

      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("clock",16)}</span><h3>今日课程</h3>
            <button class="btn sm no-print" id="addCourse">${icon("plus",13)} 添加</button></div>
          ${courseHTML}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("clipboard",16)}</span><h3>待批作业</h3>
            <span class="hint">${(state.homework||[]).filter(h=>h.status!=="已完成").length} 项未完成</span></div>
          ${pendingHwHTML}
        </div>
      </div>

      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("folder",16)}</span><h3>最近资源</h3>
            <button class="btn sm no-print" id="goResources">${icon("chevron",13)} 资源库</button></div>
          ${recentResHTML}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico" style="color:var(--accent)">${icon("chat",16)}</span><h3>AI 快捷入口</h3>
            <span class="hint">本地生成 · 无需联网</span></div>
          <div class="quick" style="margin-top:2px">${aiQuickHTML}</div>
        </div>
      </div>

      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("check",16)}</span><h3>今日待办</h3>
            <button class="btn sm" id="addTodo">${icon("plus",13)} 添加</button></div>
          ${todoHTML}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("chart",16)}</span><h3>本周概览</h3>
            <span class="hint">${exam?esc(exam.name):"暂无考试"}</span></div>
          ${overviewRows}
        </div>
      </div>

      <div class="section-title"><h3>快捷操作</h3><div class="spacer"></div><span class="hint">常用入口，一键直达</span></div>
      <div class="quick">${quick}</div>

      <div class="section-title"><h3>工作台模块</h3><div class="spacer"></div>
        <span class="hint">共 ${mods?10:0} 个模块</span></div>
      <div class="mods">${mods}</div>`;

    $$("[data-todo]").forEach(b => b.onclick = () => {
      const t = state.todos.find(x=>String(x.id)===b.dataset.todo);
      if(t){ t.done = !t.done; save(); render(); }
    });
    $("#addTodo").onclick = openTodoModal;
    $("#homeSettings").onclick = openSettingsModal;
    $("#addCourse").onclick = openScheduleModal;
    $("#goResources").onclick = () => { state.view="resources"; save(); render(); };
    $$("[data-delcourse]").forEach(b=>b.onclick=()=>{
      state.schedule = (state.schedule||[]).filter(c=>String(c.id)!==String(b.dataset.delcourse));
      save(); render(); toast("已删除课程");
    });
    $$("[data-hwgo]").forEach(el=>el.onclick=()=>{ state.view="homework"; save(); render(); });
    $$("[data-resgo]").forEach(el=>el.onclick=()=>{ state.view="resources"; save(); render(); });
    $$("[data-ai]").forEach(b=>b.onclick=()=>{ ui.aiScene = b.dataset.ai; state.view="ai"; save(); render(); });
    $$("[data-quick]").forEach(b => b.onclick = () => {
      const key = b.dataset.quick;
      if(key==="scores"){ state.view="scores"; save(); render(); return; }
      state.view = key; save(); render();
      if(key==="homework"){ openHomeworkModal(null); return; }
      if(key==="composition") return;
      openRecordModal(key==="evaluation"?"evaluation":key, null);
    });
    $$("[data-go]").forEach(el => el.onclick = () => { state.view = el.dataset.go; save(); render(); });
  }

  function openTodoModal(){
    openModal({
      title:"添加待办",
      body:`<div class="form-grid">
        <div class="field full"><label>待办内容</label><input id="tdText" placeholder="例如：批改第三单元作文"></div>
        <div class="field full"><label>备注（可选）</label><input id="tdNote" placeholder="补充说明"></div>
        <div class="field"><label>优先级</label>
          <select id="tdLevel"><option value="high">重要</option><option value="mid">一般</option><option value="low">随手</option></select></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          const text = $("#tdText", root).value.trim();
          if(!text){ toast("请填写待办内容"); return; }
          state.todos.push({ id:uid(), text, note:$("#tdNote", root).value.trim(), level:$("#tdLevel", root).value, done:false });
          save(); close(); render(); toast("已添加待办");
        };
      }
    });
  }

  /* ---------------- 设置与备份 ---------------- */
  function backupState(){
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}_${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}`;
    const payload = { app:"语文教师个人工作台", version:2, exportedAt:d.toISOString(), state:clone(state) };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type:"application/json;charset=utf-8" }),
      `语文教师工作台备份_${stamp}.json`);
    toast("备份文件已生成，请妥善保存");
  }

  function openSettingsModal(){
    const p = state.profile || {};
    openModal({
      title:"工作台设置",
      body:`<div class="form-grid">
        <div class="field"><label>教师姓名</label><input id="stName" value="${esc(p.name||"")}" placeholder="请输入姓名"></div>
        <div class="field"><label>任教学科</label><input id="stSubject" value="${esc(p.subject||"语文")}"></div>
        <div class="field full"><label>学校</label><input id="stSchool" value="${esc(p.school||"")}" placeholder="学校全称"></div>
        <div class="field"><label>年级</label><input id="stGrade" value="${esc(p.grade||"")}" placeholder="如：八年级"></div>
        <div class="field"><label>班级（多个用顿号分隔）</label><input id="stClasses" value="${esc((p.classes||[]).join("、"))}" placeholder="如：初2026级4班"></div>
      </div>
      <p class="form-tip" style="margin-top:10px">姓名、学校等信息会显示在侧栏、首页问候与导出文档中。全部数据只保存在本机浏览器，建议定期生成备份。</p>`,
      foot:`<button class="btn" data-close>取消</button>
        <button class="btn" id="mRestore">${icon("upload",14)} 恢复备份</button>
        <button class="btn" id="mBackup">${icon("download",14)} 生成备份数据</button>
        <button class="btn primary" id="mSave">保存设置</button>`,
      onMount(root, close){
        $("#mBackup", root).onclick = backupState;
        $("#mRestore", root).onclick = () => { close(); pickRestoreFile(); };
        $("#mSave", root).onclick = () => {
          const name = $("#stName", root).value.trim();
          if(!name){ toast("请填写教师姓名"); return; }
          const oldName = state.profile.name;
          const oldCls = (state.profile.classes||[])[0];
          const classes = $("#stClasses", root).value.split(/[、,，;；\s]+/).filter(Boolean);
          state.profile = Object.assign({}, state.profile, {
            name,
            subject: $("#stSubject", root).value.trim() || "语文",
            school: $("#stSchool", root).value.trim(),
            grade: $("#stGrade", root).value.trim(),
            classes: classes.length ? classes : (state.profile.classes || []),
          });
          if(oldName && oldName !== name){
            (state.design || []).forEach(d => { if(d.teacher === oldName) d.teacher = name; });
          }
          if(oldCls && classes.length && oldCls !== classes[0]){
            (state.exams || []).forEach(e => { if(e.cls === oldCls) e.cls = classes[0]; });
          }
          save(); close(); render(); toast("设置已保存");
        };
      }
    });
  }

  /* ---------------- 备课中心 ---------------- */
  function renderPrep(){
    const stats = [
      simpleStat("filetext", "var(--module-2)", "教案总数", state.design.length, "篇"),
      simpleStat("layout", "var(--module-3)", "课件与活动", state.courseware.length, "项"),
      simpleStat("sparkles", "var(--module-5)", "题库题量", state.question.length, "道"),
      simpleStat("book-open", "var(--module-1)", "阅读篇目", state.reading.length, "篇"),
    ].join("");

    const units = UNITS.filter(u => state.design.some(d=>d.unit===u)).map(u=>{
      const list = state.design.filter(d=>d.unit===u);
      const done = list.filter(d=>d.status==="已完成").length;
      const p = pct(done, list.length);
      return `<div class="unit">
        <div class="ut"><h4>${u}</h4><span class="un">${done}/${list.length} 已完成</span></div>
        <div class="bar"><i style="width:${p}%"></i></div>
        <div class="ul">${list.map(d=>`<span class="tag ${tagClass(d.status)}">${esc(d.title)}</span>`).join("")}</div>
      </div>`;
    }).join("") || `<div class="empty"><b>还没有单元教案</b>去「备课与教学设计」新建第一篇吧</div>`;

    const recent = [...state.design].slice(-4).reverse().map(d=>`
      <div class="rrow"><span class="rn ${d.status==="已完成"?"hot":""}">${d.status==="已完成"?"✓":"·"}</span>
        <b>${esc(d.title)}</b><span class="rs" style="font-weight:600;color:var(--text-tertiary);font-size:12px">${esc(d.unit||"")}</span></div>`).join("") ||
      `<div class="muted" style="font-size:12.5px;padding:8px 0">暂无教案</div>`;

    const resources = [
      ["课件 / 活动已完成", `${state.courseware.filter(c=>c.status==="已完成").length}/${state.courseware.length} 项`, pct(state.courseware.filter(c=>c.status==="已完成").length,state.courseware.length), "var(--module-3)"],
      ["作业批改中", `${state.homework.filter(h=>h.status==="批改中").length} 项`, 40, "var(--module-1)"],
      ["现代文阅读已讲评", `${state.reading.filter(r=>r.status==="已讲评").length}/${state.reading.length} 篇`, pct(state.reading.filter(r=>r.status==="已讲评").length,state.reading.length), "var(--module-2)"],
      ["名著导读进行中", `${state.classics.filter(c=>c.status==="进行中").length} 本`, 55, "var(--module-4)"],
    ].map(([k,v,p,color])=>`
      <div class="prog"><div class="pt"><b>${k}</b><span>${v}</span></div>
      <div class="bar"><i style="width:${p}%;background:${color}"></i></div></div>`).join("");

    $("#view").innerHTML = `
      <div class="grid g4">${stats}</div>
      <div class="section-title"><h3>单元备课进度</h3><div class="spacer"></div>
        <button class="link" data-go="design">查看全部教案 →</button></div>
      <div class="units">${units}</div>
      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("filetext",16)}</span><h3>最近教案</h3>
            <button class="link" data-go="design">全部</button></div>
          ${recent}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("target",16)}</span><h3>资源盘点</h3></div>
          ${resources}
        </div>
      </div>`;
    $$("[data-go]").forEach(el => el.onclick = () => { state.view = el.dataset.go; save(); render(); });
  }

  /* ---------------- 内容型模块（通用） ---------------- */
  function filteredRecords(key){
    const mod = MODULES[key];
    const q = (ui.q[key]||"").trim().toLowerCase();
    const fk = mod.filterKey || "status";
    const sv = ui.status[key] || "全部";
    return state[key].filter(r=>{
      if(sv!=="全部" && String(r[fk]??"")!==sv) return false;
      if(!q) return true;
      const hay = [r.title, ...mod.fields.map(f=>r[f.key])].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderRecords(key){
    const mod = MODULES[key];
    const list = filteredRecords(key);
    const fk = mod.filterKey || "status";
    const ffield = mod.fields.find(f=>f.key===fk);
    const opts = ffield && ffield.options ? ffield.options : [];
    const cur = ui.status[key] || "全部";

    const chips = ["全部", ...opts].map(o=>`
      <button class="chip ${cur===o?"on":""}" data-filter="${esc(o)}">${esc(o)}</button>`).join("");

    const cards = list.map(r=>{
      const bodyField = mod.fields.find(f=>f.body);
      const body = bodyField ? r[bodyField.key] : "";
      const subParts = [r.cls, r.student, r.author, r.due ? "截止 "+r.due : "", r.date].filter(Boolean);
      const openAttr = key==="design" ? ` data-open="${r.id}"` : "";
      return `<div class="rec${key==="design"?" clickable":""}"${openAttr}>
        <div class="rt" style="color:${mod.color}">${icon(mod.icon,20)}</div>
        <div class="rb">
          <div class="rtitle">${esc(r.title||"（未命名）")}</div>
          ${subParts.length?`<div class="rsub">${esc(subParts.join(" · "))}</div>`:""}
          <div class="rtags">${tagsHTML(mod,r)}</div>
          ${body?`<div class="rbody">${esc(body).replace(/\n/g," ")}</div>`:""}
        </div>
        <div class="racts">
          <button class="icon-btn" data-edit="${r.id}" title="编辑">${icon("edit",16)}</button>
          <button class="icon-btn" data-del="${r.id}" title="删除">${icon("trash",16)}</button>
        </div>
      </div>`;
    }).join("") || `<div class="empty"><div class="ei">${icon(mod.icon,24)}</div><b>还没有内容</b>点击右上角「新建」开始记录</div>`;

    const oneClick = key==="question"
      ? `<button class="btn" id="qOneClickPaper">${icon("filetext",15)} 一键组卷导出 Word</button>` : "";
    $("#view").innerHTML = `
      <div class="toolbar">
        <div class="search">${icon("search",16)}<input id="q" placeholder="搜索标题、学生、知识点…" value="${esc(ui.q[key]||"")}"></div>
        <div class="chips">${chips}</div>
        <div class="spacer"></div>
        ${oneClick}
        <button class="btn primary" id="addRec">${icon("plus",15)} 新建</button>
      </div>
      <div class="recs">${cards}</div>`;

    $("#q").addEventListener("input", e=>{ ui.q[key]=e.target.value; renderRecords(key); $("#q").focus(); const v=$("#q").value; $("#q").setSelectionRange(v.length,v.length); });
    $$("[data-filter]").forEach(b=>b.onclick=()=>{ ui.status[key]=b.dataset.filter; renderRecords(key); });
    $("#addRec").onclick = () => {
      if(key==="design"){ createDesign(); return; }
      openRecordModal(key, null);
    };
    const oneClickBtn = $("#qOneClickPaper");
    if(oneClickBtn) oneClickBtn.onclick = oneClickQuestionPaper;
    $$("[data-edit]").forEach(b=>b.onclick=()=>{
      if(key==="design"){ openDesigner(Number(b.dataset.edit)); return; }
      openRecordModal(key, Number(b.dataset.edit));
    });
    $$("[data-open]").forEach(el=>el.addEventListener("click", e=>{
      if(e.target.closest("[data-del]") || e.target.closest("[data-edit]")) return;
      openDesigner(Number(el.dataset.open));
    }));
    $$("[data-del]").forEach(b=>b.onclick=()=>{
      const r = state[key].find(x=>x.id===Number(b.dataset.del));
      if(!r) return;
      confirmDialog(`确定删除「${r.title||"该记录"}」吗？可在回收站恢复。`, ()=>{
        pushTrash(key, r.title||"该记录", r);
        state[key] = state[key].filter(x=>x.id!==r.id); save(); render(); toast("已移入回收站");
      });
    });
  }

  function fieldControl(f, value){
    const v = value==null ? "" : value;
    const full = f.full ? " full" : "";
    if(f.type==="textarea"){
      return `<div class="field${full}"><label>${f.label}</label>
        <textarea data-key="${f.key}" placeholder="${esc(f.ph||"")}">${esc(v)}</textarea></div>`;
    }
    if(f.type==="select"){
      return `<div class="field${full}"><label>${f.label}</label>
        <select data-key="${f.key}">${f.options.map(o=>`<option value="${esc(o)}" ${String(v)===o?"selected":""}>${esc(o)}</option>`).join("")}</select></div>`;
    }
    if(f.type==="date"){
      return `<div class="field${full}"><label>${f.label}</label>
        <input type="date" data-key="${f.key}" value="${esc(v)}"></div>`;
    }
    if(f.type==="number"){
      return `<div class="field${full}"><label>${f.label}</label>
        <input type="number" data-key="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph||"")}"></div>`;
    }
    return `<div class="field${full}"><label>${f.label}</label>
      <input type="text" data-key="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph||"")}"></div>`;
  }

  function openRecordModal(key, id){
    const mod = MODULES[key];
    const rec = id ? state[key].find(r=>r.id===id) : null;
    const body = `<div class="form-grid">
      <div class="field full"><label>${mod.titleLabel}</label>
        <input id="recTitle" value="${esc(rec?rec.title:"")}" placeholder="请输入${mod.titleLabel}"></div>
      ${mod.fields.map(f=>fieldControl(f, rec?rec[f.key]:"")).join("")}
    </div>`;
    openModal({
      title: (rec?"编辑":"新建") + (mod.actionLabel || mod.name),
      body,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          const title = $("#recTitle", root).value.trim();
          if(!title){ toast(`请填写${mod.titleLabel}`); return; }
          const target = rec || { id:uid() };
          target.title = title;
          mod.fields.forEach(f=>{
            const el = root.querySelector(`[data-key="${f.key}"]`);
            if(!el) return;
            let val = el.value;
            if(f.type==="number") val = pn(val);
            target[f.key] = val;
          });
          if(!rec) state[key].push(target);
          save(); close(); render(); toast(rec?"已保存修改":"已新建");
        };
      }
    });
  }

  /* ============================================================
     教案设计器：左侧编辑 · 右侧 A4 预览 · 导出 Word / PDF
     ============================================================ */
  const DESIGN_GROUPS = [
    { title:"单元信息", fields:[
      { key:"title", label:"单元标题", type:"text", full:true, ph:"第一单元：四季美景" },
      { key:"unit", label:"所属单元", type:"select", options:UNITS },
      { key:"grade", label:"年级", type:"select", options:["七年级","八年级","九年级"] },
      { key:"volume", label:"册", type:"select", options:["上册","下册"] },
      { key:"status", label:"状态", type:"select", options:["草案","待审","已完成"] },
    ]},
    { title:"一、课标要求单元教材分析", fields:[
      { key:"curriculum", label:"（一）课标要求", type:"textarea", full:true,
        ph:"摘录课标中与本单元相关的要求……" },
      { key:"textbook", label:"教材内容及体系分析", type:"textarea", full:true,
        ph:"本单元选文、编排意图、前后勾连……" },
    ]},
    { title:"二、单元目标及核心素养培养", fields:[
      { key:"unitGoals", label:"单元目标及核心素养", type:"textarea", full:true,
        ph:"语言建构与运用、思维发展与提升、审美鉴赏与创造、文化传承与理解……" },
    ]},
    { title:"教学设计", fields:[
      { key:"designPlan", label:"单元整体教学设计", type:"textarea", full:true,
        ph:"单元任务群、课时安排、学习活动整体说明……" },
    ]},
    { title:"第一课时", images:"l1Images", fields:[
      { key:"l1Title", label:"课时标题", type:"text", full:true, ph:"第一课时：《春》" },
      { key:"l1Goals", label:"（一）教学目标", type:"textarea", full:true },
      { key:"l1Key", label:"（二）教学重难点", type:"textarea", full:true },
      { key:"l1Process", label:"（三）教学过程（含作业设计）", type:"textarea", full:true,
        ph:"环节一：复习导入\n1. 导入提问：……\n环节二：……\n环节三：……\n作业设计：……" },
      { key:"l1Board", label:"（四）板书设计（文字）", type:"textarea", full:true },
      { key:"l1Reflection", label:"（五）教学反思", type:"textarea", full:true },
    ]},
    { title:"第二课时", images:"l2Images", fields:[
      { key:"l2Title", label:"课时标题", type:"text", full:true, ph:"第二课时：《济南的冬天》" },
      { key:"l2Goals", label:"（一）教学目标", type:"textarea", full:true },
      { key:"l2Key", label:"（二）教学重难点", type:"textarea", full:true },
      { key:"l2Process", label:"（三）教学过程（含作业设计）", type:"textarea", full:true,
        ph:"环节一：复习导入\n1. 导入提问：……\n环节二：……\n环节三：……\n作业设计：……" },
      { key:"l2Board", label:"（四）板书设计（文字）", type:"textarea", full:true },
      { key:"l2Reflection", label:"（五）教学反思", type:"textarea", full:true },
    ]},
  ];

  function blankDesign(){
    return {
      id: uid(), title:"", unit:UNITS[0], status:"草案",
      teacher: state.profile.name, grade:"八年级", volume:"上册",
      curriculum:"", textbook:"", unitGoals:"", designPlan:"",
      l1Title:"第一课时：", l1Goals:"", l1Key:"", l1Process:"", l1Board:"", l1Reflection:"", l1Images:[],
      l2Title:"第二课时：", l2Goals:"", l2Key:"", l2Process:"", l2Board:"", l2Reflection:"", l2Images:[],
    };
  }
  function ensureDesignFields(d){
    if(!d) return d;
    if(d.teacher===undefined || d.teacher==="") d.teacher = state.profile.name;
    if(d.grade===undefined) d.grade = "八年级";
    if(d.volume===undefined) d.volume = "上册";
    // 兼容旧版单课时数据
    if(d.l1Goals===undefined && d.goals!==undefined){
      d.l1Goals = d.goals || ""; d.l1Key = d.keypoints || ""; d.l1Process = d.process || "";
      d.l1Board = d.board || ""; d.l1Reflection = d.reflection || "";
      d.l1Images = Array.isArray(d.boardImages) ? d.boardImages : [];
    }
    if(d.l1Title===undefined) d.l1Title = "第一课时：" + (d.title || "");
    if(d.l2Title===undefined) d.l2Title = "第二课时：";
    ["curriculum","textbook","unitGoals","designPlan",
     "l1Title","l1Goals","l1Key","l1Process","l1Board","l1Reflection",
     "l2Title","l2Goals","l2Key","l2Process","l2Board","l2Reflection"].forEach(k=>{
      if(d[k]===undefined) d[k] = "";
    });
    if(!Array.isArray(d.l1Images)) d.l1Images = [];
    if(!Array.isArray(d.l2Images)) d.l2Images = [];
    return d;
  }
  function currentDesign(){
    const d = state.design.find(r=>r.id===state.editingDesign);
    return ensureDesignFields(d || state.design[0] || null);
  }
  function createDesign(){
    const d = blankDesign();
    state.design.push(d);
    state.view = "designer";
    state.editingDesign = d.id;
    save(); render();
  }
  function openDesigner(id){
    const d = state.design.find(r=>r.id===id);
    if(!d) return;
    ensureDesignFields(d);
    state.view = "designer";
    state.editingDesign = d.id;
    save(); render();
  }

  function edField(f, d){
    const v = d[f.key]==null ? "" : d[f.key];
    let ctrl;
    if(f.type==="textarea"){
      ctrl = `<textarea data-f="${f.key}" rows="3" placeholder="${esc(f.ph||"")}">${esc(v)}</textarea>`;
    }else if(f.type==="select"){
      ctrl = `<select data-f="${f.key}">${f.options.map(o=>`<option value="${esc(o)}" ${String(v)===o?"selected":""}>${esc(o)}</option>`).join("")}</select>`;
    }else if(f.type==="number"){
      ctrl = `<input type="number" data-f="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph||"")}">`;
    }else if(f.type==="date"){
      ctrl = `<input type="date" data-f="${f.key}" value="${esc(v)}">`;
    }else{
      ctrl = `<input type="text" data-f="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph||"")}">`;
    }
    return `<div class="ed-row${f.full?" full":""}"><label>${f.label}</label>${ctrl}</div>`;
  }

  function headerLine(d){
    return "学科：" + (state.profile.subject || "语文") +
      "　　　　　" + (d.grade || "八年级") + "　　　" + (d.volume || "上册");
  }

  function paperHTML(d){
    const body = (text, ph) => text ? esc(text).replace(/\n/g,"<br>")
      : `<span class="pp-empty">${ph || "（点击左侧填写）"}</span>`;
    const imgs = arr => (arr && arr.length)
      ? `<div class="pp-imgs">${arr.map(u=>`<img src="${u}" alt="板书图片">`).join("")}</div>` : "";
    const lesson = n => {
      const t = d["l"+n+"Title"] || (n===1 ? "第一课时：" : "第二课时：");
      return `<section class="pp-lesson">
        <h3>${esc(t)}</h3>
        <div class="pp-sub"><h5>（一）教学目标：</h5><div class="pp-body">${body(d["l"+n+"Goals"])}</div></div>
        <div class="pp-sub"><h5>（二）教学重难点：</h5><div class="pp-body">${body(d["l"+n+"Key"])}</div></div>
        <div class="pp-sub"><h5>（三）教学过程</h5><div class="pp-body">${body(d["l"+n+"Process"])}</div></div>
        <div class="pp-sub"><h5>（四）板书设计</h5><div class="pp-body">${body(d["l"+n+"Board"])}</div>${imgs(d["l"+n+"Images"])}</div>
        <div class="pp-sub"><h5>（五）教学反思</h5><div class="pp-body">${body(d["l"+n+"Reflection"])}</div></div>
      </section>`;
    };
    return `<div class="pp-header">
        <img class="pp-logo" src="${typeof TPL_HEADER_IMG!=="undefined"?TPL_HEADER_IMG:""}" alt="成都教科院附中（成都高新中学）一街校区">
        <div class="pp-note">二次备课批注</div>
        <div class="pp-hdr-line">${esc(headerLine(d))}</div>
      </div>
      <div class="pp-head"><h1>${esc(d.title || "第X单元：XXX")}</h1></div>
      <section class="pp-sec"><h4>一、课标要求单元教材分析</h4>
        <div class="pp-sub"><h5>（一）课标要求</h5><div class="pp-body">${body(d.curriculum)}</div></div>
        <div class="pp-sub"><h5>教材内容及体系分析</h5><div class="pp-body">${body(d.textbook)}</div></div>
      </section>
      <section class="pp-sec"><h4>二、单元目标及核心素养培养</h4>
        <div class="pp-body">${body(d.unitGoals)}</div></section>
      <section class="pp-sec"><h4>教学设计</h4>
        <div class="pp-body">${body(d.designPlan)}</div></section>
      ${lesson(1)}
      ${lesson(2)}
      <div class="pp-foot"><span>立德求是　厚德鼎新</span><span class="pp-pageno">1</span></div>`;
  }

  function loadImg(src){
    return new Promise((res,rej)=>{
      const im = new Image();
      im.onload = ()=>res(im);
      im.onerror = rej;
      im.src = src;
    });
  }
  async function compressImage(file){
    const raw = await new Promise((res,rej)=>{
      const fr = new FileReader();
      fr.onload = ()=>res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
    const img = await loadImg(raw);
    const max = 1280;
    let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
    if(w>max || h>max){
      const r = Math.min(max/w, max/h);
      w = Math.round(w*r); h = Math.round(h*r);
    }
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0,0,w,h);
    ctx.drawImage(img,0,0,w,h);
    return cv.toDataURL("image/jpeg",0.82);
  }

  function renderDesigner(){
    const d = currentDesign();
    if(!d){ state.view="design"; render(); return; }
    const thumbHTML = key => (d[key]||[]).map((u,i)=>`
      <div class="thumb"><img src="${u}" alt="板书图片">
        <button data-rmimg="${i}" data-key="${key}" title="移除图片">×</button></div>`).join("");

    const groups = DESIGN_GROUPS.map(g=>{
      const upload = g.images ? `
        <div class="ed-row" style="margin-top:14px">
          <label>板书图片（可多张）</label>
          <label class="ed-upload">${icon("plus",14)} 添加图片
            <input type="file" data-up="${g.images}" accept="image/*" multiple hidden></label>
          <div class="ed-sub">支持 jpg / png，自动压缩后随教案保存，并会出现在预览和导出的文档中。</div>
          <div class="thumbs" data-thumbs="${g.images}">${thumbHTML(g.images)}</div>
        </div>` : "";
      return `<div class="ed-group">
        <div class="ed-group-t">${g.title}</div>
        <div class="ed-grid">${g.fields.map(f=>edField(f,d)).join("")}</div>
        ${upload}
      </div>`;
    }).join("");

    $("#view").innerHTML = `<div class="designer">
      <div class="designer-top no-print">
        <button class="btn" id="backList">${icon("chevron",14)} 返回教案列表</button>
        <div class="spacer"></div>
        <span class="save-hint" id="saveHint">已保存</span>
        <button class="btn" id="exportDocx">${icon("download",15)} 导出 Word（.docx）</button>
        <button class="btn primary" id="exportPdf">${icon("printer",15)} 导出 PDF</button>
      </div>
      <div class="designer-body">
        <div class="ed-panel" id="edPanel">
          ${groups}
          <div class="ed-sub" style="margin-top:14px">编辑内容自动保存，右侧预览实时更新。</div>
        </div>
        <div class="pv-panel"><div class="paper" id="paper">${paperHTML(d)}</div></div>
      </div>
    </div>`;

    const refresh = ()=>{ const pv=$("#paper"); if(pv) pv.innerHTML = paperHTML(d); };
    let timer = null;
    const touch = ()=>{
      const hint = $("#saveHint");
      if(hint) hint.textContent = "保存中…";
      clearTimeout(timer);
      timer = setTimeout(()=>{ save(); const h=$("#saveHint"); if(h) h.textContent="已保存"; }, 350);
    };

    $$("[data-f]", $("#edPanel")).forEach(el=>{
      const evt = el.tagName==="SELECT" ? "change" : "input";
      el.addEventListener(evt, ()=>{
        const f = el.dataset.f;
        d[f] = (el.type==="number") ? pn(el.value) : el.value;
        refresh(); touch();
      });
    });

    $("#backList").onclick = ()=>{ state.view="design"; save(); render(); };
    $("#exportPdf").onclick = ()=>window.print();
    $("#exportDocx").onclick = async ()=>{
      try{
        toast("正在生成 Word 文档…");
        const blob = await buildDocxBlob(d);
        const safe = (d.title||"教学设计").replace(/[\\/:*?"<>|]/g,"_");
        downloadBlob(blob, `${safe}_教学设计.docx`);
        toast("Word 文档已导出");
      }catch(err){
        console.error(err);
        toast("导出失败，请重试");
      }
    };

    function refreshThumbs(key){
      const box = $(`[data-thumbs="${key}"]`);
      if(box){ box.innerHTML = thumbHTML(key); bindRemove(); }
    }
    function bindRemove(){
      $$("[data-rmimg]").forEach(b=>b.onclick = ()=>{
        const key = b.dataset.key;
        d[key].splice(Number(b.dataset.rmimg),1);
        save(); refreshThumbs(key); refresh();
      });
    }
    bindRemove();

    $$("[data-up]").forEach(inp=>{
      inp.addEventListener("change", async e=>{
        const key = inp.dataset.up;
        const files = Array.from(inp.files || []);
        inp.value = "";
        if(!files.length) return;
        if((d[key]||[]).length + files.length > 8){ toast("每课时最多添加 8 张板书图片"); return; }
        for(const f of files){
          try{ d[key].push(await compressImage(f)); }catch(err){ console.warn("图片处理失败", err); }
        }
        save(); refreshThumbs(key); refresh();
        toast("已添加板书图片");
      });
    });
  }

  /* ---------- DOCX 生成（纯前端，无外部依赖） ---------- */
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  function xmlEsc(s){
    return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }
  function docxPara(text, opt){
    opt = opt || {};
    const size = opt.size || 24;
    const align = opt.align ? `<w:jc w:val="${opt.align}"/>` : "";
    const bold = opt.bold ? "<w:b/><w:bCs/>" : "";
    const font = opt.font ? `<w:rFonts w:hint="eastAsia" w:ascii="${opt.font}" w:hAnsi="${opt.font}" w:eastAsia="${opt.font}" w:cs="${opt.font}"/>` : "";
    const ind = opt.indent ? `<w:ind w:firstLine="${opt.indent}"/>` : "";
    const before = opt.before ? ` w:before="${opt.before}"` : "";
    const safe = xmlEsc(text===""?" ":text);
    return `<w:p><w:pPr><w:spacing${before} w:after="0" w:line="360" w:lineRule="auto"/>${ind}${align}</w:pPr>`+
      `<w:r><w:rPr>${font}${bold}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`+
      `<w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
  }
  function docxImage(relId, cx, cy, id){
    return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>`+
      `<wp:inline distT="0" distB="0" distL="0" distR="0">`+
      `<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}"/>`+
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">`+
      `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="image${id}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr>`+
      `<pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`+
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`+
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>`+
      `</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  function dataUrlBytes(url){
    const bin = atob(url.split(",")[1] || "");
    const arr = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  let CRC_TABLE = null;
  function crc32(bytes){
    if(!CRC_TABLE){
      CRC_TABLE = new Uint32Array(256);
      for(let n=0;n<256;n++){
        let c = n;
        for(let k=0;k<8;k++) c = (c & 1) ? (0xEDB88320 ^ (c>>>1)) : (c>>>1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    let c = 0xFFFFFFFF;
    for(let i=0;i<bytes.length;i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c>>>8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files, mime){
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    files.forEach(file=>{
      const name = enc.encode(file.name);
      const data = (typeof file.data === "string") ? enc.encode(file.data) : file.data;
      const crc = crc32(data);
      const local = new Uint8Array(30 + name.length);
      const dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true);
      dv.setUint16(12, 0x21, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      local.set(name, 30);
      chunks.push(local, data);

      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x21, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += local.length + data.length;
    });
    let size = 0;
    central.forEach(c=> size += c.length);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, size, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return new Blob(chunks.concat(central, [eocd]), { type: mime || "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  async function buildDocxBlob(d){
    const HEI = "黑体", KAI = "楷体";
    const parts = [], media = [], rels = [];
    const hasTpl = (typeof TPL_HEADER_IMG !== "undefined") && TPL_HEADER_IMG;
    if(hasTpl) media.push({ name:"word/media/image1.jpeg", data:dataUrlBytes(TPL_HEADER_IMG) });

    const pushText = text => {
      const lines = String(text||"").split(/\r?\n/);
      if(!text) parts.push(docxPara(" ", { size:24, font:KAI }));
      else lines.forEach(line=>parts.push(docxPara(line, { size:24, font:KAI })));
    };
    const pushHeading = (text, indent) => parts.push(docxPara(text, { bold:true, size:28, font:HEI, indent }));
    const pushSub = (text, indent) => parts.push(docxPara(text, { bold:true, size:24, font:HEI, indent }));
    const pushImages = async arr => {
      if(!arr || !arr.length) return;
      for(const url of arr){
        const m = url.match(/^data:image\/(png|jpeg|jpg);base64,/i);
        if(!m) continue;
        let size = { w:800, h:600 };
        try{ const im = await loadImg(url); size = { w:im.naturalWidth, h:im.naturalHeight }; }catch(e){}
        let cx = Math.round(size.w * 9525);
        let cy = Math.round(size.h * 9525);
        const maxW = 4600000, maxH = 6200000;
        if(cx > maxW){ cy = Math.round(cy * maxW / cx); cx = maxW; }
        if(cy > maxH){ cx = Math.round(cx * maxH / cy); cy = maxH; }
        let id = 2;
        while(media.some(x=>x.name === `word/media/image${id}.jpeg`)) id++;
        const name = `image${id}.jpeg`;
        media.push({ name:`word/media/${name}`, data:dataUrlBytes(url) });
        rels.push(`<Relationship Id="rIdImg${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`);
        parts.push(docxImage(`rIdImg${id}`, cx, cy, id));
      }
    };

    parts.push(docxPara(d.title || "第X单元：XXX",
      { bold:true, size:36, align:"center", font:HEI, before:157 }));

    pushHeading("一、课标要求单元教材分析");
    pushSub("（一）课标要求", 480);
    pushText(d.curriculum);
    pushSub("教材内容及体系分析", 480);
    pushText(d.textbook);
    pushHeading("二、单元目标及核心素养培养");
    pushText(d.unitGoals);
    pushHeading("教学设计");
    pushText(d.designPlan);

    for(const n of [1,2]){
      pushHeading(d["l"+n+"Title"] || (n===1?"第一课时：":"第二课时："), 3083);
      pushSub("（一）教学目标：");
      pushText(d["l"+n+"Goals"]);
      pushSub("（二）教学重难点：");
      pushText(d["l"+n+"Key"]);
      pushSub("（三）教学过程");
      pushText(d["l"+n+"Process"]);
      pushSub("（四）板书设计");
      pushText(d["l"+n+"Board"]);
      await pushImages(d["l"+n+"Images"]);
      pushSub("（五）教学反思");
      pushText(d["l"+n+"Reflection"]);
    }

    const documentXml = `${XML_HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${parts.join("")}<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="2835" w:bottom="1134" w:left="1134" w:header="680" w:footer="680" w:gutter="0"/><w:cols w:space="425" w:num="1"/><w:docGrid w:type="lines" w:linePitch="312"/></w:sectPr></w:body></w:document>`;

    rels.push(`<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>`);
    rels.push(`<Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`);
    rels.push(`<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);

    const headerXml = (typeof TPL_HEADER_XML !== "undefined" && TPL_HEADER_XML)
      ? TPL_HEADER_XML.replace("{{LINE}}", xmlEsc(headerLine(d)))
      : `${XML_HEAD}<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="auto"/></w:pBdr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="黑体" w:hAnsi="黑体" w:eastAsia="黑体"/><w:sz w:val="18"/></w:rPr><w:t>${xmlEsc(headerLine(d))}</w:t></w:r></w:p></w:hdr>`;
    const footerXml = (typeof TPL_FOOTER_XML !== "undefined" && TPL_FOOTER_XML)
      ? TPL_FOOTER_XML
      : `${XML_HEAD}<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t>立德求是　厚德鼎新</w:t></w:r></w:p></w:ftr>`;
    const headerRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.jpeg"/></Relationships>`;

    const contentTypes = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`;
    const rootRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
    const docRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`;
    const stylesXml = (typeof TPL_STYLES_XML !== "undefined" && TPL_STYLES_XML) ? TPL_STYLES_XML : null;

    const files = [
      { name:"[Content_Types].xml", data:contentTypes },
      { name:"_rels/.rels", data:rootRels },
      { name:"word/document.xml", data:documentXml },
      { name:"word/_rels/document.xml.rels", data:docRels },
      { name:"word/header1.xml", data:headerXml },
      { name:"word/_rels/header1.xml.rels", data:headerRels },
      { name:"word/footer1.xml", data:footerXml },
    ];
    if(stylesXml) files.push({ name:"word/styles.xml", data:stylesXml });
    return zipStore(files.concat(media));
  }
  /* ---------- 学情分析报告：Word / Excel 生成 ---------- */
  function docxCell(text, opt){
    opt = opt || {};
    const w = opt.w ? `<w:tcW w:w="${opt.w}" w:type="dxa"/>` : "";
    const shd = opt.head ? `<w:shd w:val="clear" w:color="auto" w:fill="F4E7E3"/>` : "";
    const align = opt.align ? `<w:jc w:val="${opt.align}"/>` : "";
    const bold = opt.bold ? "<w:b/>" : "";
    return `<w:tc><w:tcPr>${w}${shd}<w:vAlign w:val="center"/></w:tcPr>`+
      `<w:p><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/>${align}</w:pPr>`+
      `<w:r><w:rPr>${bold}<w:rFonts w:hint="eastAsia" w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>`+
      `<w:t xml:space="preserve">${xmlEsc(text==null?"":String(text))}</w:t></w:r></w:p></w:tc>`;
  }
  function docxTable(headers, rows, widths){
    const borders = `<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="B9AF9C"/><w:left w:val="single" w:sz="4" w:space="0" w:color="B9AF9C"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="B9AF9C"/><w:right w:val="single" w:sz="4" w:space="0" w:color="B9AF9C"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D8D0BE"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D8D0BE"/></w:tblBorders>`;
    const grid = widths ? `<w:tblGrid>${widths.map(w=>`<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` : "";
    const head = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${headers.map((h,i)=>docxCell(h,{head:true,bold:true,align:"center",w:widths&&widths[i]})).join("")}</w:tr>`;
    const body = rows.map(r=>`<w:tr>${headers.map((_,i)=>docxCell(r[i],{align:i===0?"left":"center",w:widths&&widths[i]})).join("")}</w:tr>`).join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${borders}<w:tblLayout w:type="fixed"/></w:tblPr>${grid}${head}${body}</w:tbl>`+
      docxPara(" ", { size:16 });
  }
  function buildAnalyticsDocx(exam){
    const st = examStats(exam);
    const totals = examTotals(exam);
    const qStats = questionStats(exam);
    const kpList = kpStats(exam);
    const suggestions = analysisSuggestions(st, qStats, kpList);
    const aVals = exam.rows.filter(r=>r.a!=null && r.a!=="").map(r=>num(r.a));
    const bVals = exam.rows.filter(r=>r.b!=null && r.b!=="").map(r=>num(r.b));
    const mean1 = arr => arr.length ? Math.round(avg(arr)*10)/10 : "—";
    const buckets = [
      ["60 分以下", -1, 59], ["60-89 分", 60, 89], ["90-119 分", 90, 119],
      ["120-134 分", 120, 134], ["135-150 分", 135, 150],
    ].map(([label,min,max])=>[label, totals.filter(r=>r.total>min && r.total<=max).length]);
    const H = text => docxPara(text, { bold:true, size:28, font:"黑体", before:160 });

    const parts = [];
    parts.push(docxPara(`${exam.name} · 学情分析报告`, { bold:true, size:36, align:"center", font:"黑体", before:120 }));
    parts.push(docxPara(`班级：${exam.cls||"—"}　类型：${exam.type||"—"}　日期：${exam.date||"—"}　参考人数：${st.count} 人`,
      { size:18, align:"center" }));
    parts.push(docxPara(" ", { size:18 }));

    parts.push(H("一、总体成绩"));
    parts.push(docxTable(["指标","数值"], [
      ["班级平均分", st.avg],
      ["A 卷均分", mean1(aVals)],
      ["B 卷均分", mean1(bVals)],
      ["最高分", st.max],
      ["最低分", st.min],
      ["及格人数（≥90）", st.pass],
      ["及格率", pct(st.pass,st.count)+"%"],
      ["优秀人数（≥120）", st.excellent],
      ["优秀率", pct(st.excellent,st.count)+"%"],
    ], [4200, 3600]));

    parts.push(H("二、成绩分布"));
    parts.push(docxTable(["分数段","人数"], buckets, [4200, 3600]));

    parts.push(H("三、逐题得分分析"));
    if(qStats.length){
      parts.push(docxTable(["题号","板块","知识点","满分","均分","得分率"],
        qStats.map(q=>[q.label, q.section+" 卷", q.kp, q.full, q.mean, q.rate+"%"]),
        [2700, 900, 1700, 800, 800, 1200]));
    }else{
      parts.push(docxPara("尚未导入小题成绩。请在「导入小题成绩」中按 A1–A7、B1–B14 导入后重新生成报告。", { size:22 }));
    }

    parts.push(H("四、知识点得分率"));
    if(kpList.length){
      parts.push(docxTable(["知识点","满分合计","均分合计","得分率"],
        kpList.map(k=>[k.kp, k.full, k.got, k.rate+"%"]), [3000, 1800, 1800, 1800]));
    }else{
      parts.push(docxPara("暂无知识点数据。", { size:22 }));
    }

    parts.push(H("五、教学建议"));
    suggestions.forEach((s,i)=>parts.push(docxPara(`${i+1}. ${s}`, { size:22, indent:480 })));

    parts.push(H("六、成绩明细"));
    if(totals.length){
      parts.push(docxTable(["排名","学号","姓名","A 卷","B 卷","总分"],
        totals.map((r,i)=>[i+1, r.no||"", r.name, r.a==null?"":r.a, r.b==null?"":r.b, r.total]),
        [900, 1700, 1500, 1100, 1100, 1300]));
    }else{
      parts.push(docxPara("暂无成绩数据。", { size:22 }));
    }

    parts.push(H("七、附件清单"));
    const files = exam.files || [];
    if(files.length){
      parts.push(docxTable(["文件名","类型","大小"],
        files.map(f=>[f.name, f.kind==="pdf"?"PDF":"图片", humanSize(f.size)]), [4600, 1600, 1600]));
    }else{
      parts.push(docxPara("本次考试尚未上传试卷或答题卡。", { size:22 }));
    }

    const documentXml = `${XML_HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${parts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="680" w:footer="680" w:gutter="0"/><w:cols w:space="425" w:num="1"/></w:sectPr></w:body></w:document>`;
    const contentTypes = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
    const rootRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
    const docRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const stylesXml = `${XML_HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;
    return zipStore([
      { name:"[Content_Types].xml", data:contentTypes },
      { name:"_rels/.rels", data:rootRels },
      { name:"word/document.xml", data:documentXml },
      { name:"word/_rels/document.xml.rels", data:docRels },
      { name:"word/styles.xml", data:stylesXml },
    ]);
  }

  /* ---------- XLSX（最小 OOXML 包） ---------- */
  function xlCol(i){
    let s = "", n = i+1;
    while(n > 0){ const m = (n-1) % 26; s = String.fromCharCode(65+m)+s; n = Math.floor((n-1)/26); }
    return s;
  }
  function xlCell(ref, val, style){
    const st = style ? ` s="${style}"` : "";
    if(val===null || val===undefined || val==="") return `<c r="${ref}"${st}/>`;
    if(typeof val === "number" && isFinite(val)) return `<c r="${ref}"${st}><v>${val}</v></c>`;
    return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
  }
  function xlSheet(rows, headRows){
    const hs = new Set(headRows || []);
    const widths = [];
    rows.forEach(row=>row.forEach((v,i)=>{
      const len = String(v==null?"":v).replace(/[^\x00-\xff]/g,"xx").length;
      widths[i] = Math.max(widths[i]||8, Math.min(32, len+3));
    }));
    const cols = `<cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols>`;
    const body = rows.map((row,ri)=>`<row r="${ri+1}">${
      row.map((v,ci)=>xlCell(xlCol(ci)+(ri+1), v, hs.has(ri)?"1":null)).join("")
    }</row>`).join("");
    return `${XML_HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${body}</sheetData></worksheet>`;
  }
  function buildAnalyticsXlsx(exam){
    const st = examStats(exam);
    const totals = examTotals(exam);
    const qStats = questionStats(exam);
    const kpList = kpStats(exam);
    const suggestions = analysisSuggestions(st, qStats, kpList);
    const aVals = exam.rows.filter(r=>r.a!=null && r.a!=="").map(r=>num(r.a));
    const bVals = exam.rows.filter(r=>r.b!=null && r.b!=="").map(r=>num(r.b));
    const mean1 = arr => arr.length ? Math.round(avg(arr)*10)/10 : "—";

    const s1 = [
      ["学情分析报告"],
      ["考试名称", exam.name],
      ["考试类型", exam.type||""],
      ["考试日期", exam.date||""],
      ["班级", exam.cls||""],
      [],
      ["指标","数值"],
      ["参考人数", st.count],
      ["班级平均分", st.avg],
      ["A 卷均分", mean1(aVals)],
      ["B 卷均分", mean1(bVals)],
      ["最高分", st.max],
      ["最低分", st.min],
      ["及格人数（≥90）", st.pass],
      ["及格率", pct(st.pass,st.count)+"%"],
      ["优秀人数（≥120）", st.excellent],
      ["优秀率", pct(st.excellent,st.count)+"%"],
      [],
      ["分数段","人数"],
      ...["60 分以下","60-89 分","90-119 分","120-134 分","135-150 分"].map((label,i)=>{
        const ranges = [[-1,59],[60,89],[90,119],[120,134],[135,150]];
        const [min,max] = ranges[i];
        return [label, totals.filter(r=>r.total>min && r.total<=max).length];
      }),
      [],
      ["附件","类型","大小"],
      ...(exam.files||[]).map(f=>[f.name, f.kind==="pdf"?"PDF":"图片", humanSize(f.size)]),
    ];
    const head1 = s1.map((r,i)=>["指标","分数段","附件"].includes(r[0])?i:-1).filter(i=>i>=0);

    const s2 = [
      ["排名","学号","姓名","A 卷(100)","B 卷(50)","总分(150)","得分率","状态", ...QUESTIONS.map(q=>q.key)],
      ...totals.map((r,i)=>[
        i+1, r.no||"", r.name,
        r.a==null?"":r.a, r.b==null?"":r.b, r.total,
        Math.round(r.total/150*1000)/10+"%",
        r.total>=120?"优秀":r.total>=90?"及格":"待提高",
        ...QUESTIONS.map(q=> (r.items && r.items[q.key]!=null) ? r.items[q.key] : ""),
      ]),
    ];

    const s3 = [["逐题得分分析"], ["题号","板块","知识点","满分","均分","得分率"]];
    if(qStats.length){
      qStats.forEach(q=>s3.push([q.label, q.section+" 卷", q.kp, q.full, q.mean, q.rate+"%"]));
    }else{
      s3.push(["尚未导入小题成绩，请按 A1–A7、B1–B14 导入后重新导出。"]);
    }
    s3.push([]);
    s3.push(["知识点得分率"], ["知识点","满分合计","均分合计","得分率"]);
    if(kpList.length){
      kpList.forEach(k=>s3.push([k.kp, k.full, k.got, k.rate+"%"]));
    }else{
      s3.push(["暂无数据"]);
    }
    s3.push([]);
    s3.push(["自动教学建议"]);
    suggestions.forEach((s,i)=>s3.push([`${i+1}. ${s}`]));
    const head3 = s3.map((r,i)=>["题号","知识点","自动教学建议","逐题得分分析"].includes(r[0])?i:-1).filter(i=>i>=0);

    const sheets = [
      { name:"总体分析", xml:xlSheet(s1, head1) },
      { name:"成绩明细", xml:xlSheet(s2, [0]) },
      { name:"逐题与知识点", xml:xlSheet(s3, head3) },
    ];

    const workbook = `${XML_HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${
      sheets.map((s,i)=>`<sheet name="${xmlEsc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")
    }</sheets></workbook>`;
    const wbRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
      sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")
    }<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const contentTypes = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${
      sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")
    }<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rootRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const stylesXml = `${XML_HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="宋体"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="宋体"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8A3B2E"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

    const files = [
      { name:"[Content_Types].xml", data:contentTypes },
      { name:"_rels/.rels", data:rootRels },
      { name:"xl/workbook.xml", data:workbook },
      { name:"xl/_rels/workbook.xml.rels", data:wbRels },
      { name:"xl/styles.xml", data:stylesXml },
      ...sheets.map((s,i)=>({ name:`xl/worksheets/sheet${i+1}.xml`, data:s.xml })),
    ];
    return zipStore(files, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }

  function downloadBlob(blob, filename){
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
  }

  /* ---------------- 成绩：工具 ---------------- */
  function rankMap(exam){
    const m = {};
    examTotals(exam).forEach((r,i)=>{ m[r.id] = i+1; });
    return m;
  }
  function fmtScore(v){ return (v===null||v===undefined||v==="") ? "—" : v; }

  /* ---------------- 考试成绩录入 ---------------- */
  function renderScores(){
    const exams = state.exams;
    const exam = curExam();

    const tabs = exams.map(e=>`
      <button class="tab ${exam&&e.id===exam.id?"on":""}" data-exam="${e.id}">
        ${esc(e.name)}<small>${e.type?esc(e.type)+" · ":""}${esc(e.date)} · ${esc(e.cls)}</small></button>`).join("");

    if(!exam){
      $("#view").innerHTML = `<div class="tabs no-print">${tabs}</div>
        <div class="empty" style="margin-top:24px"><div class="ei">${icon("table",24)}</div>
        <b>还没有考试</b>新建一次考试开始录入成绩
        <div class="mt16"><button class="btn primary" id="newExam">${icon("plus",15)} 新建考试</button></div></div>`;
      const ne = $("#newExam"); if(ne) ne.onclick = openExamModal;
      bindExamTabs();
      return;
    }

    const st = examStats(exam);
    const ranks = rankMap(exam);

    const statsHTML = [
      ["班级平均分", st.avg||"—", "分"],
      ["及格率", pct(st.pass,st.count)+"%", "≥90 分"],
      ["优秀率", pct(st.excellent,st.count)+"%", "≥120 分"],
      ["最高分", st.max||"—", "分"],
      ["最低分", st.min||"—", "分"],
    ].map(([l,v,s])=>`<div class="sstat"><div class="sl">${l}</div>
      <div class="sv">${v}<small>${s}</small></div><div class="sup">共 ${st.count} 人有效成绩</div></div>`).join("");

    const rows = [...exam.rows].sort((x,y)=>{
      const tx = hasScore(x) ? num(x.a)+num(x.b) : -1;
      const ty = hasScore(y) ? num(y.a)+num(y.b) : -1;
      return ty-tx;
    }).map(r=>{
      const total = rowTotal(r);
      const rank = ranks[r.id] || "—";
      const aBad = r.a!=null && num(r.a)<60;
      const tBad = total!=null && total<90;
      const status = total==null ? `<span class="tag">未录入</span>` :
        total>=120 ? `<span class="tag green">优秀</span>` :
        total>=90 ? `<span class="tag blue">及格</span>` : `<span class="tag red">待提高</span>`;
      return `<tr>
        <td><span class="rank-badge ${rank!=="—"&&rank<=3?"top":""}">${rank}</span></td>
        <td class="mono" style="color:var(--text-tertiary)">${esc(r.no||"")}</td>
        <td><b>${esc(r.name)}</b></td>
        <td class="num-cell ${aBad?"danger-val":""}">${fmtScore(r.a)}</td>
        <td class="num-cell">${fmtScore(r.b)}</td>
        <td class="num-cell ${tBad?"danger-val":""}">${fmtScore(total)}</td>
        <td class="num-cell">${total==null?"—":Math.round(total/150*1000)/10+"%"}</td>
        <td>${status}</td>
        <td class="no-print" style="white-space:nowrap">
          <div class="row-acts">
            <button class="icon-btn" data-report="${r.id}" title="查看成绩单">${icon("filetext",15)}</button>
            <button class="icon-btn" data-edit="${r.id}" title="编辑成绩">${icon("edit",15)}</button>
            <button class="icon-btn" data-del="${r.id}" title="清除成绩">${icon("trash",15)}</button>
          </div>
        </td>
      </tr>`;
    }).join("");

    const top10 = examTotals(exam).slice(0,10).map((r,i)=>`
      <div class="rrow"><span class="rn ${i<3?"hot":""}">${i+1}</span><b>${esc(r.name)}</b>
      <span class="rs">${r.total}</span></div>`).join("") || `<div class="muted" style="font-size:12.5px">暂无成绩</div>`;

    const all = examTotals(exam);
    const bottom10 = all.slice(-10).map((r,i)=>{
      const realRank = all.length - (Math.min(10,all.length)-1-i);
      return `<div class="rrow"><span class="rn">${realRank}</span><b>${esc(r.name)}</b>
        <span class="rs ${r.total<90?"bad":""}">${r.total}</span></div>`;
    }).join("") || `<div class="muted" style="font-size:12.5px">暂无成绩</div>`;

    $("#view").innerHTML = `
      <div class="toolbar no-print">
        <div class="tabs">${tabs}</div>
        <div class="spacer"></div>
        <button class="btn" id="newExam">${icon("plus",14)} 新建考试</button>
      </div>
      <div class="toolbar no-print">
        <button class="btn primary" id="addScore">${icon("plus",15)} 录入成绩</button>
        <button class="btn" id="importBtn">${icon("upload",15)} 一键导入</button>
        <button class="btn" id="tplBtn">${icon("download",15)} 下载模板</button>
        <button class="btn" id="exportBtn">${icon("download",15)} 导出 CSV</button>
        <button class="btn" id="printBtn">${icon("printer",15)} 打印</button>
        <div class="spacer"></div>
        <button class="btn ghost" id="delExam" style="color:var(--danger)">${icon("trash",15)} 删除本次考试</button>
      </div>

      <div class="score-stats">${statsHTML}</div>

      <div class="tbl-wrap">
        <table class="tbl">
          <thead><tr><th>排名</th><th>学号</th><th>姓名</th><th>A 卷 / 100</th><th>B 卷 / 50</th><th>总分 / 150</th><th>得分率</th><th>状态</th><th class="no-print">操作</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="form-tip" style="margin-top:10px">A 卷低于 60 分、总分低于 90 分的学生已用红色标注；点击「录入成绩」逐人录入，或使用「编辑」修改、「成绩单」查看详情。</div>

      <div class="grid g2 mt20">
        <div class="card"><div class="card-head"><span class="ico">${icon("star",16)}</span><h3>班级前 10 名</h3></div>${top10}</div>
        <div class="card"><div class="card-head"><span class="ico">${icon("alert",16)}</span><h3>班级倒数 10 名</h3></div>${bottom10}</div>
      </div>`;

    bindExamTabs();
    $("#newExam").onclick = openExamModal;
    $("#addScore").onclick = () => openScoreForm(exam, null);
    $("#importBtn").onclick = openImportModal;
    $("#tplBtn").onclick = () => downloadQuestionTemplate(exam, "xlsx");
    $("#exportBtn").onclick = exportExamCSV;
    $("#printBtn").onclick = () => window.print();
    $("#delExam").onclick = () => confirmDialog(`确定删除「${exam.name}」及其全部成绩吗？该操作不可恢复。`, ()=>{
      state.exams = state.exams.filter(e=>e.id!==exam.id);
      state.currentExam = state.exams[0] ? state.exams[0].id : null;
      save(); render(); toast("已删除该次考试");
    });

    const findRow = id => exam.rows.find(r=>String(r.id)===String(id));
    $$("[data-report]").forEach(b => b.onclick = () => openScoreReport(exam, findRow(b.dataset.report)));
    $$("[data-edit]").forEach(b => b.onclick = () => openScoreForm(exam, findRow(b.dataset.edit)));
    $$("[data-del]").forEach(b => b.onclick = () => removeScoreRow(exam, findRow(b.dataset.del)));
    $$("#view table.tbl tbody tr").forEach(tr => {
      tr.style.cursor = "pointer";
      tr.onclick = e => {
        if(e.target.closest("button")) return;
        const b = tr.querySelector("[data-report]");
        if(b) b.click();
      };
    });
  }

  /* 逐人录入 / 编辑成绩 */
  function openScoreForm(exam, row){
    if(!exam) return;
    const isNew = !row;
    const list = [...exam.rows].sort((a,b)=>String(a.no||"").localeCompare(String(b.no||"")));
    const selected = row || list.find(r=>!hasScore(r)) || list[0];
    if(!selected){ toast("本次考试还没有学生名单，请先新建考试或批量导入"); return; }
    const opts = list.map(r=>`<option value="${r.id}" ${String(r.id)===String(selected.id)?"selected":""}>${esc(r.no||"")} ${esc(r.name)}${hasScore(r)?"（已录入）":""}</option>`).join("");

    openModal({
      title: isNew ? "录入学生成绩" : "编辑学生成绩",
      body:`<div class="form-tip" style="margin:0 0 12px">${esc(exam.name)} · A 卷 100 + B 卷 50 = 150 分</div>
        <div class="form-grid">
          <div class="field full"><label>学生</label>
            <select id="scStudent" ${isNew?"":"disabled"}>${opts}</select></div>
          <div class="field"><label>A 卷（满分 100）</label>
            <input type="number" id="scA" min="0" max="100" step="1" placeholder="0 - 100" value="${row&&row.a!=null?row.a:""}"></div>
          <div class="field"><label>B 卷（满分 50）</label>
            <input type="number" id="scB" min="0" max="50" step="1" placeholder="0 - 50" value="${row&&row.b!=null?row.b:""}"></div>
          <div class="field full"><label>成绩预览</label>
            <div class="score-preview">
              <div class="sp-total">总分 <b id="scTotal">—</b><small> / 150</small></div>
              <div class="sp-meta"><span id="scAView">A 卷 —</span><span id="scBView">B 卷 —</span><span class="tag" id="scLv">未录入</span></div>
            </div></div>
        </div>
        <div class="form-tip">至少填写 A 卷或 B 卷其中一项；超出范围的分数会自动按满分上限校正。</div>
        ${row && row.items ? `<div class="form-tip">该生已有小题得分明细，手动修改 A/B 卷总分后将清除小题明细（可重新导入小题成绩）。</div>` : ""}`,
      foot:`<button class="btn" data-close>取消</button><button class="btn primary" id="mSave">保存成绩</button>`,
      onMount(root, close){
        const aInp = $("#scA", root), bInp = $("#scB", root);
        function refresh(){
          const a = aInp.value.trim(), b = bInp.value.trim();
          const total = (a!=="" || b!=="") ? num(a)+num(b) : null;
          const tv = $("#scTotal", root), av = $("#scAView", root), bv = $("#scBView", root), lv = $("#scLv", root);
          tv.textContent = total==null ? "—" : total;
          tv.className = total!=null && total<90 ? "bad" : "";
          av.textContent = "A 卷 " + (a===""?"—":num(a));
          av.className = a!=="" && num(a)<60 ? "bad" : "";
          bv.textContent = "B 卷 " + (b===""?"—":num(b));
          lv.textContent = total==null ? "未录入" : total>=120 ? "优秀" : total>=90 ? "及格" : "待提高";
          lv.className = "tag " + (total==null ? "" : total>=120 ? "green" : total>=90 ? "blue" : "red");
        }
        [[aInp,100],[bInp,50]].forEach(([inp,max])=>{
          inp.addEventListener("input", refresh);
          inp.addEventListener("blur", ()=>{ if(inp.value.trim()!=="") inp.value = clamp(Number(inp.value)||0,0,max); refresh(); });
        });
        refresh();
        $("#mSave", root).onclick = () => {
          const target = row || exam.rows.find(r=>String(r.id)===String($("#scStudent", root).value));
          if(!target){ toast("请选择学生"); return; }
          if(!row && hasScore(target)){ toast("该生本次考试成绩已录入，请在列表中编辑"); return; }
          const a = aInp.value.trim(), b = bInp.value.trim();
          if(a==="" && b===""){ toast("请至少填写 A 卷或 B 卷成绩"); return; }
          const prevA = target.a, prevB = target.b;
          const na = a==="" ? null : clamp(Number(a)||0,0,100);
          const nb = b==="" ? null : clamp(Number(b)||0,0,50);
          if(target.items && (na!==prevA || nb!==prevB)) delete target.items;
          target.a = na; target.b = nb;
          save(); close(); render();
          toast("成绩已保存，班级排名已更新");
        };
      }
    });
  }

  /* 成绩单 */
  function openScoreReport(exam, row){
    if(!exam || !row) return;
    const st = examStats(exam);
    const ranks = rankMap(exam);
    const total = rowTotal(row);
    const rank = ranks[row.id];
    const rate = total!=null ? Math.round(total/150*1000)/10 : null;
    const aBad = row.a!=null && num(row.a)<60;
    const tBad = total!=null && total<90;
    const status = total==null ? `<span class="tag">未录入</span>` :
      total>=120 ? `<span class="tag green">优秀</span>` :
      total>=90 ? `<span class="tag blue">及格</span>` : `<span class="tag red">待提高</span>`;

    openModal({
      title:`${row.name} · 成绩单`,
      wide:true,
      body:`<div class="report-head">
          <div><b>${esc(row.name)}</b><span>${esc(row.no||"")} · ${esc(exam.cls||"")}</span></div>
          <div class="report-badge ${tBad?"bad":""}">${total==null?"未录入":total+" 分"}</div>
        </div>
        <div class="form-tip" style="margin:0 0 12px">${esc(exam.name)}${exam.type?" · "+esc(exam.type):""} · ${esc(exam.date)}</div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>学科</th><th>A 卷 / 100</th><th>B 卷 / 50</th><th>总分 / 150</th><th>得分率</th><th>班级均分</th></tr></thead>
            <tbody><tr>
              <td><b>语文</b></td>
              <td class="num-cell ${aBad?"danger-val":""}">${fmtScore(row.a)}</td>
              <td class="num-cell">${fmtScore(row.b)}</td>
              <td class="num-cell ${tBad?"danger-val":""}">${fmtScore(total)}</td>
              <td class="num-cell">${rate==null?"—":rate+"%"}</td>
              <td class="num-cell">${st.avg||"—"}</td>
            </tr></tbody>
          </table>
        </div>
        <div class="report-kv">
          <div><span>班级排名</span><b>${rank?"第 "+rank+" 名":"—"}</b></div>
          <div><span>班级平均分</span><b>${st.avg||"—"} 分</b></div>
          <div><span>得分率</span><b>${rate==null?"—":rate+"%"}</b></div>
          <div><span>成绩状态</span><b>${status}</b></div>
        </div>
        <div class="form-tip">A 卷低于 60 分、总分低于 90 分以红色标注；本次考试共 ${st.count} 人已录入成绩。</div>`,
      foot:`<button class="btn" data-close>关闭</button><button class="btn primary" id="mEdit">${icon("edit",14)} 编辑成绩</button>`,
      onMount(root, close){
        $("#mEdit", root).onclick = () => { close(); openScoreForm(exam, row); };
      }
    });
  }

  /* 清除单个学生成绩（保留名单，排名自动重算） */
  function removeScoreRow(exam, row){
    if(!exam || !row) return;
    if(!hasScore(row)){ toast("该生尚未录入成绩"); return; }
    confirmDialog(`确定清除「${row.name}」在「${exam.name}」中的成绩吗？清除后班级排名将重新计算。`, ()=>{
      row.a = null; row.b = null; delete row.items;
      save(); render(); toast("已清除该生成绩，班级排名已更新");
    });
  }

  function bindExamTabs(){
    $$("[data-exam]").forEach(b=>b.onclick=()=>{ state.currentExam=b.dataset.exam; save(); render(); });
  }

  function openExamModal(){
    openModal({
      title:"新建考试",
      body:`<div class="form-grid">
        <div class="field full"><label>考试名称</label><input id="exName" placeholder="例如：2026 学年第一学期第二次月考"></div>
        <div class="field"><label>考试日期</label><input type="date" id="exDate" value="${todayISO()}"></div>
        <div class="field"><label>考试类型</label><select id="exType">
          ${["月考","期中考试","期末考试","模拟考试"].map(t=>`<option${t==="月考"?" selected":""}>${t}</option>`).join("")}
        </select></div>
        <div class="field full"><label>班级</label><input id="exCls" value="${esc(state.profile.classes[0]||"")}"></div>
      </div>
      <div class="form-tip">新建考试会沿用当前考试的学生名单（成绩留空），创建后可逐人录入成绩。</div>`,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          const name = $("#exName", root).value.trim();
          if(!name){ toast("请填写考试名称"); return; }
          const base = curExam();
          const rows = base ? base.rows.map(r=>({ id:uid()+Math.random(), no:r.no, name:r.name, a:null, b:null }))
                            : [];
          const exam = { id:"e"+uid(), name, date:$("#exDate", root).value||todayISO(),
            type:$("#exType", root).value, cls:$("#exCls", root).value.trim(), rows };
          state.exams.push(exam);
          state.currentExam = exam.id;
          save(); close(); render(); toast("已新建考试");
        };
      }
    });
  }

  /* ---------- 小题成绩模板导入（成都教科院附中逐题得分格式） ---------- */
  const TPL_SCHOOL = "成都教科院附中（成都高新中学）一街校区";
  const TPL_TERM = "2026-2027学年 第一学期";
  const TPL_HEADERS = [
    "姓名*",
    "A卷第一二题","A卷第三题（1）","A卷第三题（2）",
    "A卷第四（1）题","A卷第四（2）题","A卷第四（3）题","A卷第五题",
    "B卷第一题（1）","B卷第一题（2）","B卷第二题B3","B卷第二题（1）","B卷第二题（2）",
    "B卷第三题（一）B6","B卷第三题（一）（1）",
    "B卷第三题（二）（1）","B卷第三题（二）（2）","B卷第三题（二）（3）","B卷第三题（二）（4）",
    "B卷第四题（1）","B卷第四题（2）","B卷第四题（3）",
    "A卷小计","B卷小计","年级排名",
  ];
  const TPL_HEADER_KEYS = {
    "A卷第一二题":"A1",
    "A卷第三题1":"A2","A卷第三题2":"A3",
    "A卷第四1题":"A4","A卷第四2题":"A5","A卷第四3题":"A6",
    "A卷第五题":"A7",
    "B卷第一题1":"B1","B卷第一题2":"B2",
    "B卷第二题B3":"B3","B卷第二题1":"B4","B卷第二题2":"B5",
    "B卷第三题一B6":"B6","B卷第三题一1":"B7",
    "B卷第三题二1":"B8","B卷第三题二2":"B9","B卷第三题二3":"B10","B卷第三题二4":"B11",
    "B卷第四题1":"B12","B卷第四题2":"B13","B卷第四题3":"B14",
  };
  function normQHeader(s){
    return String(s||"").replace(/[\s\u3000]+/g,"")
      .replace(/[（(][^）)]*[）)]/g,"")
      .replace(/[卷第题、.．·:：]/g,"").toUpperCase();
  }
  function matchQKey(s){
    const raw = String(s||"");
    const m = normQHeader(raw).match(/([AB])(\d{1,2})/);
    if(m){
      const key = m[1] + Number(m[2]);
      if(QUESTIONS.some(q=>q.key===key)) return key;
    }
    const n2 = raw.replace(/[\s\u3000]+/g,"").replace(/[（()）【】[\]]/g,"").replace(/[、，,．.·:：]/g,"").toUpperCase();
    return TPL_HEADER_KEYS[n2] || null;
  }

  /* 生成与学校模板一致的逐题得分表（标题 + 学校/班级/学期信息 + 蓝色表头） */
  function buildScoreTemplateXlsx(exam){
    const n = TPL_HEADERS.length;                 // 25 列
    const lastCol = xlCol(n-1);                   // Y
    const headerCells = TPL_HEADERS.map((h,i)=>`<c r="${xlCol(i)}3" s="3" t="inlineStr"><is><t>${xmlEsc(h)}</t></is></c>`).join("");
    const dataRows = (exam.rows||[]).map((r,ri)=>{
      const rowN = 4 + ri;
      const cells = [`<c r="A${rowN}" s="4" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(r.name)}</t></is></c>`];
      for(let i = 1; i < n; i++) cells.push(`<c r="${xlCol(i)}${rowN}" s="5"/>`);
      return `<row r="${rowN}" ht="24" customHeight="1">${cells.join("")}</row>`;
    }).join("");
    const widths = [12, ...QUESTIONS.map(()=>11), 9, 9, 9];

    const sheetXml = `${XML_HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <sheetFormatPr defaultRowHeight="20"/>
      <cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols>
      <sheetData>
        <row r="1" ht="34" customHeight="1"><c r="A1" s="1" t="inlineStr"><is><t>语文成绩批量导入模板（逐题得分）</t></is></c></row>
        <row r="2" ht="26" customHeight="1">
          <c r="A2" s="2" t="inlineStr"><is><t xml:space="preserve">学校：${xmlEsc(TPL_SCHOOL)}</t></is></c>
          <c r="G2" s="2" t="inlineStr"><is><t xml:space="preserve">班级：${xmlEsc(exam.cls||"")}</t></is></c>
          <c r="M2" s="2" t="inlineStr"><is><t xml:space="preserve">学年学期：${xmlEsc(TPL_TERM)}</t></is></c>
          <c r="S2" s="2" t="inlineStr"><is><t xml:space="preserve">导入科目：语文（逐题）</t></is></c>
        </row>
        <row r="3" ht="46" customHeight="1">${headerCells}</row>
        ${dataRows}
      </sheetData>
      <mergeCells count="5">
        <mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:F2"/><mergeCell ref="G2:L2"/><mergeCell ref="M2:R2"/><mergeCell ref="S2:${lastCol}2"/>
      </mergeCells>
    </worksheet>`;

    const stylesXml = `${XML_HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="宋体"/></font><font><b/><sz val="16"/><name val="宋体"/></font><font><b/><sz val="11"/><name val="宋体"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F1"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF7F7F7F"/></left><right style="thin"><color rgb="FF7F7F7F"/></right><top style="thin"><color rgb="FF7F7F7F"/></top><bottom style="thin"><color rgb="FF7F7F7F"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

    const workbook = `${XML_HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="语文成绩" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    const wbRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const contentTypes = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rootRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

    return zipStore([
      { name:"[Content_Types].xml", data:contentTypes },
      { name:"_rels/.rels", data:rootRels },
      { name:"xl/workbook.xml", data:workbook },
      { name:"xl/_rels/workbook.xml.rels", data:wbRels },
      { name:"xl/styles.xml", data:stylesXml },
      { name:"xl/worksheets/sheet1.xml", data:sheetXml },
    ], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  function downloadQuestionTemplate(exam, fmt){
    if(fmt === "csv"){
      const head = ["姓名","学号", ...QUESTIONS.map(q=>q.key)];
      const lines = [head.join(",")];
      (exam.rows||[]).forEach(r=>lines.push([r.name, r.no||"", ...QUESTIONS.map(()=>"")].join(",")));
      const blob = new Blob(["\ufeff"+lines.join("\n")], { type:"text/csv;charset=utf-8" });
      downloadBlob(blob, `${safeFile(exam.name)}_语文小题成绩模板.csv`);
      toast("已下载 CSV 模板");
      return;
    }
    downloadBlob(buildScoreTemplateXlsx(exam), `${safeFile(exam.cls||exam.name)}_语文成绩导入模板.xlsx`);
    toast("已下载逐题成绩导入模板：填写各小题得分后点「一键导入」上传");
  }

  /* ---------- 读取表格文件：xlsx 解压解析 + CSV 解析 ---------- */
  async function inflateRaw(bytes){
    if(typeof DecompressionStream === "undefined") throw new Error("当前浏览器不支持解析 xlsx，请改用 CSV 文件");
    const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  async function unzipEntries(buf){
    const dv = new DataView(buf);
    let eocd = -1;
    const floor = Math.max(0, buf.byteLength - 22 - 65558);
    for(let i = buf.byteLength - 22; i >= floor; i--){
      if(dv.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
    }
    if(eocd < 0) throw new Error("不是有效的 xlsx 文件");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder("utf-8");
    const out = {};
    for(let i = 0; i < count; i++){
      if(dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const cmtLen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nameLen)).toLowerCase();
      p += 46 + nameLen + extraLen + cmtLen;
      if(dv.getUint32(lho, true) !== 0x04034b50) continue;
      const lNameLen = dv.getUint16(lho + 26, true);
      const lExtraLen = dv.getUint16(lho + 28, true);
      const start = lho + 30 + lNameLen + lExtraLen;
      const raw = new Uint8Array(buf, start, csize);
      if(method === 0) out[name] = raw;
      else if(method === 8) out[name] = await inflateRaw(raw);
    }
    return out;
  }
  function colIndexFromRef(ref){
    const m = String(ref||"").match(/^([A-Za-z]+)/);
    if(!m) return -1;
    let n = 0;
    for(const ch of m[1].toUpperCase()) n = n*26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function xmlText(s){ return new DOMParser().parseFromString(s, "application/xml"); }
  async function readXlsxMatrix(buf){
    const files = await unzipEntries(buf);
    const dec = new TextDecoder("utf-8");
    const shared = files["xl/sharedstrings.xml"]
      ? [...xmlText(dec.decode(files["xl/sharedstrings.xml"])).getElementsByTagName("si")]
          .map(si=>[...si.getElementsByTagName("t")].map(t=>t.textContent).join(""))
      : [];
    let sheetPath = "xl/worksheets/sheet1.xml";
    if(files["xl/workbook.xml"] && files["xl/_rels/workbook.xml.rels"]){
      const first = xmlText(dec.decode(files["xl/workbook.xml"])).getElementsByTagName("sheet")[0];
      const rid = first ? (first.getAttribute("r:id") || first.getAttribute("id")) : "";
      if(rid){
        const rels = xmlText(dec.decode(files["xl/_rels/workbook.xml.rels"])).getElementsByTagName("Relationship");
        for(const rel of rels){
          if(rel.getAttribute("Id") !== rid) continue;
          let target = (rel.getAttribute("Target")||"").replace(/^\/?xl\//i,"").replace(/^\//,"");
          const cand = ("xl/"+target).toLowerCase();
          if(files[cand]) sheetPath = cand;
        }
      }
    }
    const sheetFile = files[sheetPath];
    if(!sheetFile) throw new Error("xlsx 中找不到工作表数据");
    const doc = xmlText(dec.decode(sheetFile));
    const rows = [];
    [...doc.getElementsByTagName("row")].forEach(rowEl=>{
      const cells = [];
      [...rowEl.getElementsByTagName("c")].forEach(c=>{
        const idx = colIndexFromRef(c.getAttribute("r"));
        const ci = idx >= 0 ? idx : cells.length;
        const t = c.getAttribute("t");
        let val = "";
        if(t === "inlineStr"){
          val = [...c.getElementsByTagName("t")].map(x=>x.textContent).join("");
        }else{
          const vc = c.getElementsByTagName("v")[0];
          const raw = vc ? vc.textContent : "";
          val = (t === "s") ? (shared[Number(raw)] ?? "") : raw;
        }
        cells[ci] = String(val);
      });
      for(let i = 0; i < cells.length; i++) if(cells[i] === undefined) cells[i] = "";
      rows.push(cells);
    });
    return rows.filter(r=>r.some(c=>String(c).trim() !== ""));
  }
  function parseCSVText(text){
    const clean = String(text||"").replace(/^\ufeff/,"").replace(/\r\n?/g,"\n");
    const firstLine = clean.split("\n")[0] || "";
    const delim = (firstLine.split("\t").length - 1) > (firstLine.split(",").length - 1) ? "\t" : ",";
    const rows = []; let row = [], cur = "", inQ = false;
    for(let i = 0; i < clean.length; i++){
      const ch = clean[i];
      if(inQ){
        if(ch === '"'){ if(clean[i+1] === '"'){ cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      }else if(ch === '"') inQ = true;
      else if(ch === delim || (delim === "," && (ch === "，" || ch === ";" || ch === "；"))){ row.push(cur); cur = ""; }
      else if(ch === "\n"){ row.push(cur); cur = ""; rows.push(row); row = []; }
      else cur += ch;
    }
    row.push(cur); rows.push(row);
    return { rows: rows.filter(r=>r.some(c=>String(c).trim() !== "")) };
  }

  /* 把二维表格写入当前考试，返回导入统计 */
  function applyScoreRows(exam, matrix){
    const rows = (matrix||[]).map(r=>(r||[]).map(c=>String(c==null?"":c).trim()))
      .filter(r=>r.some(c=>c !== ""));
    if(!rows.length) return { ok:false, msg:"表格里没有识别到数据" };
    let headerIdx = rows.findIndex(r=>r.some(c=>/姓名/.test(String(c))));
    if(headerIdx < 0) headerIdx = 0;
    const first = rows[headerIdx];
    const qCols = first.map(matchQKey);
    const questionMode = qCols.some(Boolean);
    let nameIdx = first.findIndex(h=>/姓名|名字|学生/.test(h));
    if(nameIdx < 0) nameIdx = 0;
    const noIdx = first.findIndex(h=>/学号|编号|考号/.test(h));
    const hasHeader = questionMode || /姓名|名字|学生/.test(first[nameIdx]||"");
    let updated = 0, added = 0, skipped = 0;
    for(let i = hasHeader ? headerIdx+1 : 0; i < rows.length; i++){
      const cols = rows[i];
      const name = String(cols[nameIdx]||"").replace(/[*＊]/g,"").trim();
      if(!name || /^(姓名|名字|学生)$/.test(name)){ skipped++; continue; }
      if(/模板|学校|班级|学年|学期|科目|合计|小计|平均|备注/.test(name)){ skipped++; continue; }
      const no = noIdx >= 0 ? String(cols[noIdx]||"").trim() : "";
      let items = null, a, b;
      if(questionMode){
        items = {};
        qCols.forEach((key, idx)=>{
          if(!key) return;
          const raw = String(cols[idx]||"").trim();
          if(raw === "") return;
          const v = pn(raw);
          if(v === null) return;
          const q = QUESTIONS.find(x=>x.key===key);
          items[key] = clamp(v, 0, q.full);
        });
        if(!Object.keys(items).length){ skipped++; continue; }
      }else{
        if(cols.length >= 4){ a = cols[2]; b = cols[3]; }
        else if(cols.length === 3){ a = cols[1]; b = cols[2]; }
        else { skipped++; continue; }
        if(String(a||"").trim() === "" && String(b||"").trim() === ""){ skipped++; continue; }
      }
      let row = exam.rows.find(r=>String(r.name).trim() === name);
      if(row) updated++;
      else{
        row = { id:uid()+Math.random(), no:"", name, a:null, b:null };
        exam.rows.push(row); added++;
      }
      if(no) row.no = no;
      if(items){
        row.items = items;
        row.a = itemSum(items,"A");
        row.b = itemSum(items,"B");
      }else{
        delete row.items;
        row.a = String(a||"").trim() === "" ? null : clamp(num(a),0,100);
        row.b = String(b||"").trim() === "" ? null : clamp(num(b),0,50);
      }
    }
    if(!updated && !added) return { ok:false, msg:"没有识别到有效成绩，请检查是否包含「姓名」列与 A1–B14 题号" };
    return { ok:true, updated, added, skipped, questionMode };
  }

  function openImportModal(){
    const exam = curExam(); if(!exam) return;
    const legend = QUESTIONS.map(q=>`<span class="qtag"><b>${q.key}</b>${esc(q.kp)} · ${q.full}分</span>`).join("");
    const sample = "姓名,学号,"+QUESTIONS.map(q=>q.key).join(",")+"\n张小雨,20260301,"+QUESTIONS.map(q=>Math.round(q.full*0.8)).join(",");
    openModal({
      title:"一键导入成绩 · "+exam.name,
      wide:true,
      body:`<div class="import-head">
          <div class="form-tip" style="margin:0">先下载模板填写，或直接上传已填好的 Excel / CSV，系统自动识别「姓名 + 各小题得分」并汇总 A / B 卷总分。</div>
          <button class="btn sm primary" id="impTpl">${icon("download",13)} 下载 Excel 模板</button>
          <button class="btn sm" id="impTplCsv">CSV</button>
        </div>
        <label class="upload-drop import-drop" id="impDrop">
          ${icon("upload",24)}
          <b>点击选择表格文件，一键导入</b>
          <span>支持 .xlsx / .csv（旧版 .xls 请先另存为 .xlsx），也可把文件拖到这里</span>
          <input type="file" id="impFile" accept=".xlsx,.csv,.txt" hidden>
        </label>
        <div class="field full mt12"><label>或粘贴成绩数据（需保留表头行）</label>
          <textarea class="import-area" id="impText" placeholder="${esc(sample).replace(/\n/g,"&#10;")}"></textarea></div>
        <div class="form-tip">支持学校逐题模板表头（A卷第一二题 … B卷第四题），也兼容 A1–B14 简写；每行一位学生，超出满分的分数自动校正，小计/排名列会被忽略。</div>
        <div class="q-legend">${legend}</div>`,
      foot:`<button class="btn" data-close>取消</button><button class="btn primary" id="mSave">导入粘贴的数据</button>`,
      onMount(root, close){
        const done = res => {
          save(); close(); render();
          toast(`导入完成：更新 ${res.updated} 人${res.added?`，新增 ${res.added} 人`:""}${res.questionMode?"（已按小题汇总 A/B 卷）":""}${res.skipped?`，跳过 ${res.skipped} 行`:""}`);
        };
        const importRows = rows => {
          const res = applyScoreRows(exam, rows);
          if(!res.ok) toast(res.msg);
          else done(res);
          return res.ok;
        };
        const handleFile = async file => {
          if(!file) return;
          const drop = $("#impDrop", root);
          try{
            drop.classList.add("busy");
            let rows;
            if(/\.xlsx$/i.test(file.name)) rows = await readXlsxMatrix(await file.arrayBuffer());
            else if(/\.xls$/i.test(file.name)) throw new Error("旧版 .xls 请在 Excel 中另存为 .xlsx 或 CSV 后再导入");
            else rows = parseCSVText(await file.text()).rows;
            importRows(rows);
          }catch(err){
            toast(err && err.message ? err.message : "文件解析失败，请检查表格格式");
          }finally{
            drop.classList.remove("busy");
            const inp = $("#impFile", root); if(inp) inp.value = "";
          }
        };
        $("#impTpl", root).onclick = ()=>downloadQuestionTemplate(exam,"xlsx");
        $("#impTplCsv", root).onclick = ()=>downloadQuestionTemplate(exam,"csv");
        $("#impFile", root).onchange = e => handleFile(e.target.files[0]);
        const drop = $("#impDrop", root);
        ["dragenter","dragover"].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.add("drag"); }));
        ["dragleave","dragend"].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.remove("drag"); }));
        drop.addEventListener("drop", e=>{
          e.preventDefault(); drop.classList.remove("drag");
          handleFile(e.dataTransfer && e.dataTransfer.files[0]);
        });
        $("#mSave", root).onclick = () => {
          const text = $("#impText", root).value.trim();
          if(!text){ toast("请先粘贴成绩数据或上传表格文件"); return; }
          importRows(parseCSVText(text).rows);
        };
      }
    });
  }

  /* ---------- 试卷 / 答题卡上传 ---------- */
  const UPLOAD_MAX = 6;
  const UPLOAD_ACCEPT = ".png,.jpg,.jpeg,.webp,.pdf";
  function humanSize(n){
    if(!n) return "—";
    if(n < 1024) return n+" B";
    if(n < 1024*1024) return Math.round(n/1024)+" KB";
    return (n/1024/1024).toFixed(1)+" MB";
  }
  function readDataUrl(file){
    return new Promise((res,rej)=>{
      const fr = new FileReader();
      fr.onload = ()=>res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }
  function downloadFileObj(f){
    fetch(f.dataUrl).then(r=>r.blob()).then(b=>downloadBlob(b, f.name)).catch(()=>toast("文件下载失败"));
  }
  function openFilePreview(f){
    if(f.kind==="image"){
      openModal({
        title:f.name, wide:true,
        body:`<img src="${f.dataUrl}" alt="${esc(f.name)}" style="max-width:100%;display:block;margin:0 auto;border-radius:8px">`,
        foot:`<button class="btn" data-close>关闭</button><button class="btn primary" id="pvDl">${icon("download",14)} 下载原图</button>`,
        onMount(root){ $("#pvDl", root).onclick = ()=>downloadFileObj(f); }
      });
    }else{
      downloadFileObj(f);
      toast("PDF 已开始下载，可用本地阅读器查看");
    }
  }
  function fileCardHTML(f){
    const thumb = f.kind==="image"
      ? `<img src="${f.dataUrl}" alt="${esc(f.name)}">`
      : `<span class="file-pdf">PDF</span>`;
    return `<div class="file-card">
      <div class="file-thumb">${thumb}</div>
      <div class="file-meta"><b title="${esc(f.name)}">${esc(f.name)}</b>
        <span>${f.kind==="pdf"?"PDF 文档":"图片"} · ${humanSize(f.size)} · ${esc(f.time||"")}</span></div>
      <div class="file-acts">
        <button class="icon-btn" data-file-view="${f.id}" title="查看">${icon("search",14)}</button>
        <button class="icon-btn" data-file-dl="${f.id}" title="下载">${icon("download",14)}</button>
        <button class="icon-btn" data-file-del="${f.id}" title="删除">${icon("trash",14)}</button>
      </div>
    </div>`;
  }
  function bindFileActions(root, exam, onChange){
    const find = id => (exam.files||[]).find(x=>String(x.id)===String(id));
    $$("[data-file-view]", root).forEach(b=>b.onclick=()=>{
      const f = find(b.dataset.fileView); if(f) openFilePreview(f);
    });
    $$("[data-file-dl]", root).forEach(b=>b.onclick=()=>{
      const f = find(b.dataset.fileDl); if(f) downloadFileObj(f);
    });
    $$("[data-file-del]", root).forEach(b=>b.onclick=()=>{
      const f = find(b.dataset.fileDel); if(!f) return;
      exam.files = exam.files.filter(x=>String(x.id)!==String(f.id));
      save(); if(onChange) onChange(); toast("附件已删除");
    });
  }
  function openUploadModal(exam){
    if(!exam) return;
    const listHTML = ()=>{
      const files = exam.files || [];
      if(!files.length) return `<div class="empty" style="padding:24px 12px"><div class="ei">${icon("upload",22)}</div>
        <b>还没有上传试卷或答题卡</b>支持 PNG / JPG / PDF，最多 ${UPLOAD_MAX} 个文件</div>`;
      return `<div class="file-list">${files.map(f=>fileCardHTML(f)).join("")}</div>`;
    };
    openModal({
      title:"上传试卷 / 答题卡 · "+exam.name,
      wide:true,
      body:`<div class="form-tip" style="margin:0 0 12px">上传试卷、答题卡照片或 PDF 后用于留档与报告附件，系统会立即刷新学情分析；逐题数据依据已导入的小题成绩自动生成。</div>
        <label class="upload-drop" id="dropZone">
          ${icon("upload",26)}
          <b>点击选择文件上传</b>
          <span>支持 PNG、JPG、JPEG、WEBP、PDF（图片自动压缩，PDF 建议 4MB 内）</span>
          <input type="file" id="upInput" accept="${UPLOAD_ACCEPT}" multiple hidden>
        </label>
        <div class="file-section"><div class="file-section-t">已上传附件 <span id="fileCnt">${(exam.files||[]).length}</span> 个</div>
          <div id="fileList">${listHTML()}</div></div>`,
      foot:`<button class="btn" data-close>关闭</button><button class="btn primary" id="goAnalyze">查看学情分析</button>`,
      onMount(root, close){
        const refresh = ()=>{
          $("#fileCnt", root).textContent = (exam.files||[]).length;
          const box = $("#fileList", root);
          box.innerHTML = listHTML();
          bindFileActions(box, exam, refresh);
        };
        refresh();
        $("#goAnalyze", root).onclick = ()=>{ close(); state.view="analytics"; save(); render(); };
        const input = $("#upInput", root);
        $("#dropZone", root).onclick = e=>{ if(e.target!==input) input.click(); };
        input.addEventListener("change", async ()=>{
          const picked = Array.from(input.files || []);
          input.value = "";
          if(!picked.length) return;
          let ok = 0;
          for(const file of picked){
            if((exam.files||[]).length >= UPLOAD_MAX){ toast(`最多上传 ${UPLOAD_MAX} 个文件`); break; }
            const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
            if(!isPdf && !/^image\//.test(file.type)){ toast(`「${file.name}」格式不支持`); continue; }
            if(isPdf && file.size > 4*1024*1024){ toast(`「${file.name}」超过 4MB，请压缩后再上传`); continue; }
            try{
              const dataUrl = isPdf ? await readDataUrl(file) : await compressImage(file);
              exam.files = exam.files || [];
              exam.files.push({ id:"f"+uid(), name:file.name, size:file.size, mime:file.type,
                kind:isPdf?"pdf":"image", dataUrl, time:todayISO() });
              if(!save()){ exam.files.pop(); toast("本地存储空间不足，请删除部分附件后重试"); break; }
              ok++;
            }catch(err){ console.warn("上传失败", err); toast(`「${file.name}」上传失败`); }
          }
          refresh();
          if(ok){
            toast(`已上传 ${ok} 个文件，学情分析已自动更新`);
            if(state.view==="analytics") render();
          }
        });
      }
    });
  }
  function rateBar(rate){
    const v = clamp(rate,0,100);
    const color = rate<60 ? "var(--danger)" : rate<75 ? "var(--module-3)" : "var(--module-1)";
    return `<div class="qbar"><i style="width:${v}%;background:${color}"></i></div>`;
  }
  function exportAnalyticsXlsx(exam){
    try{
      downloadBlob(buildAnalyticsXlsx(exam), `${safeFile(exam.name)}_学情分析.xlsx`);
      toast("Excel 学情分析已导出");
    }catch(err){ console.error(err); toast("Excel 导出失败，请重试"); }
  }
  function exportAnalyticsDocx(exam){
    try{
      downloadBlob(buildAnalyticsDocx(exam), `${safeFile(exam.name)}_学情分析.docx`);
      toast("Word 学情分析已导出");
    }catch(err){ console.error(err); toast("Word 导出失败，请重试"); }
  }

  function exportExamCSV(){
    const exam = curExam(); if(!exam) return;
    const ranks = rankMap(exam);
    const lines = ["学号,姓名,A卷(100),B卷(50),总分(150),班级排名,是否及格"];
    [...exam.rows]
      .sort((x,y)=>{
        const tx = hasScore(x) ? num(x.a)+num(x.b) : -1;
        const ty = hasScore(y) ? num(y.a)+num(y.b) : -1;
        return ty-tx;
      })
      .forEach(r=>{
        const scored = hasScore(r);
        const total = scored ? num(r.a)+num(r.b) : "";
        lines.push([r.no||"", r.name, r.a??"", r.b??"", total, ranks[r.id]||"", total!==""?(total>=90?"及格":"不及格"):""].join(","));
      });
    const blob = new Blob(["\ufeff"+lines.join("\n")], { type:"text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exam.name}_成绩单.csv`;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
    toast("已导出成绩单");
  }

  /* ---------------- 学情分析 ---------------- */
  function renderAnalytics(){
    const exam = curExam();
    if(!exam){
      $("#view").innerHTML = `<div class="empty"><div class="ei">${icon("chart",24)}</div>
        <b>还没有可分析的考试</b><div class="mt16"><button class="btn primary" id="goScores">去录入成绩</button></div></div>`;
      $("#goScores").onclick = () => { state.view="scores"; save(); render(); };
      return;
    }
    const st = examStats(exam);
    const all = examTotals(exam);
    const qStats = questionStats(exam);
    const kpList = kpStats(exam);
    const suggestions = analysisSuggestions(st, qStats, kpList);
    const files = exam.files || [];

    const statsHTML = [
      ["平均分", st.avg||"—", "分"], ["及格率", pct(st.pass,st.count)+"%", "≥90"],
      ["优秀率", pct(st.excellent,st.count)+"%", "≥120"], ["最高分", st.max||"—", "分"], ["最低分", st.min||"—", "分"],
    ].map(([l,v,s])=>`<div class="sstat"><div class="sl">${l}</div><div class="sv">${v}<small>${s}</small></div>
      <div class="sup">${exam.name}</div></div>`).join("");

    const buckets = [
      { label:"60 以下", min:-1, max:59 },
      { label:"60-89", min:60, max:89 },
      { label:"90-119", min:90, max:119 },
      { label:"120-134", min:120, max:134 },
      { label:"135-150", min:135, max:150 },
    ].map(b=>({ ...b, count: all.filter(r=>r.total>b.min && r.total<=b.max).length }));
    const maxC = Math.max(1, ...buckets.map(b=>b.count));
    const distHTML = buckets.map(b=>`
      <div class="col"><div class="cnt">${b.count}</div>
        <div class="bar2" style="height:${Math.max(3, b.count/maxC*110)}px;background:${b.min<0?"var(--danger)":"var(--accent)"}"></div>
        <div class="lab">${b.label}</div></div>`).join("");

    const top = all.slice(0,10).map((r,i)=>`<div class="rrow"><span class="rn ${i<3?"hot":""}">${i+1}</span>
      <b>${esc(r.name)}</b><span class="rs">${r.total}</span></div>`).join("") || `<div class="muted">暂无</div>`;

    const bottom = all.slice(-10).map((r,i)=>{
      const realRank = all.length - (Math.min(10,all.length)-1-i);
      return `<div class="rrow"><span class="rn">${realRank}</span><b>${esc(r.name)}</b>
        <span class="rs ${r.total<90?"bad":""}">${r.total}</span></div>`;
    }).join("") || `<div class="muted">暂无</div>`;

    const failed = exam.rows.filter(r=>r.a!=null && num(r.a)<60);
    const failedHTML = failed.map(r=>`<div class="rrow"><span class="rn">!</span><b>${esc(r.name)}</b>
      <span class="rs bad">A 卷 ${r.a}</span></div>`).join("") ||
      `<div class="muted" style="font-size:12.5px;padding:6px 0">本次考试 A 卷全部及格，继续保持。</div>`;

    const readAvg = Math.round(avg(state.reading.map(r=>num(r.rate))));
    const classicAvg = Math.round(avg(state.classics.map(c=>num(c.progress))));
    const hwDone = state.homework.filter(h=>h.status==="已完成").length;
    const blocks = [
      ["现代文阅读平均正确率", readAvg+"%", readAvg, "var(--module-2)"],
      ["名著阅读平均进度", classicAvg+"%", classicAvg, "var(--module-3)"],
      ["作业批改率", `${hwDone}/${state.homework.length}`, pct(hwDone,state.homework.length), "var(--module-1)"],
      ["作文批改率", `${state.composition.filter(c=>c.status==="已批改").length}/${state.composition.length}`,
        pct(state.composition.filter(c=>c.status==="已批改").length,state.composition.length), "var(--module-4)"],
    ].map(([k,v,p,color])=>`<div class="prog"><div class="pt"><b>${k}</b><span>${v}</span></div>
      <div class="bar"><i style="width:${p}%;background:${color}"></i></div></div>`).join("");

    const evals = [...state.evaluation].sort((a,b)=> (b.date||"").localeCompare(a.date||"")).map(e=>`
      <div class="rec" style="padding:13px 0;border:none;box-shadow:none;background:none;border-bottom:1px dashed var(--border);border-radius:0">
        <div class="rt" style="width:34px;height:34px;color:var(--module-5)">${icon("user",17)}</div>
        <div class="rb">
          <div class="rtitle" style="font-size:13.5px">${esc(e.title)}</div>
          <div class="rtags"><span class="tag accent">${esc(e.student)}</span>
            <span class="tag ${tagClass(e.type)}">${esc(e.type)}</span>
            <span class="tag">${esc(e.date||"")}</span></div>
          ${e.content?`<div class="rbody" style="-webkit-line-clamp:2">${esc(e.content)}</div>`:""}
        </div>
        <div class="racts"><button class="icon-btn" data-eval-edit="${e.id}">${icon("edit",15)}</button>
          <button class="icon-btn" data-eval-del="${e.id}">${icon("trash",15)}</button></div>
      </div>`).join("") || `<div class="muted" style="font-size:12.5px;padding:8px 0">还没有学生评价记录</div>`;

    const questionHTML = qStats.length
      ? `<div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>题号</th><th>板块</th><th>知识点</th><th>满分</th><th>均分</th><th>得分率</th><th style="width:150px">分布</th></tr></thead>
          <tbody>${qStats.map(q=>`<tr>
            <td><b>${esc(q.label)}</b></td>
            <td><span class="tag ${q.section==="A"?"blue":"purple"}">${q.section} 卷</span></td>
            <td>${esc(q.kp)}</td>
            <td class="num-cell">${q.full}</td>
            <td class="num-cell">${q.mean}</td>
            <td class="num-cell ${q.rate<60?"danger-val":""}">${q.rate}%</td>
            <td>${rateBar(q.rate)}</td>
          </tr>`).join("")}</tbody>
        </table></div>`
      : `<div class="empty" style="padding:28px 12px"><div class="ei">${icon("table",22)}</div>
          <b>还没有小题得分数据</b>使用「导入小题成绩」按 A1–A7、B1–B14 导入后，这里会自动生成逐题分析</div>`;

    const kpHTML = kpList.length
      ? kpList.map(k=>`<div class="prog">
          <div class="pt"><b>${esc(k.kp)}</b><span>${k.rate}%（满分 ${k.full}）</span></div>
          <div class="bar"><i style="width:${clamp(k.rate,0,100)}%;background:${k.rate<60?"var(--danger)":k.rate<75?"var(--module-3)":"var(--module-1)"}"></i></div>
        </div>`).join("")
      : `<div class="muted" style="font-size:12.5px;padding:8px 0">导入小题成绩后自动统计各知识点得分率</div>`;

    const suggHTML = suggestions.map((s,i)=>`<div class="sugg"><span class="sugg-n">${i+1}</span><div>${esc(s)}</div></div>`).join("");

    const filesHTML = files.length
      ? `<div class="file-list">${files.map(f=>fileCardHTML(f)).join("")}</div>`
      : `<div class="empty" style="padding:24px 12px"><div class="ei">${icon("upload",22)}</div>
          <b>还没有上传试卷或答题卡</b>上传 PNG / JPG / PDF 后可在此查看与下载</div>`;

    $("#view").innerHTML = `
      <div class="toolbar">
        <div class="chips"><span class="chip on">${esc(exam.name)}</span>
          <span class="chip">${esc(exam.date)}</span><span class="chip">${esc(exam.cls)}</span></div>
        <div class="spacer"></div>
        <button class="btn primary" id="upFiles">${icon("upload",15)} 上传试卷/答题卡</button>
        <button class="btn" id="impScores">${icon("table",15)} 导入小题成绩</button>
        <button class="btn" id="expXlsx">${icon("download",15)} 导出 Excel</button>
        <button class="btn" id="expDocx">${icon("download",15)} 导出 Word</button>
        <button class="btn" id="prtReport">${icon("printer",15)} 打印报告</button>
        <button class="btn" id="anSettings">${icon("edit",15)} 设置</button>
      </div>

      <div class="score-stats">${statsHTML}</div>

      <div class="grid g2">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("chart",16)}</span><h3>成绩分布</h3>
            <span class="hint">共 ${all.length} 人</span></div>
          <div class="dist">${distHTML}</div>
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("target",16)}</span><h3>教学块面概览</h3></div>
          ${blocks}
        </div>
      </div>

      <div class="grid g2 mt20">
        <div class="card"><div class="card-head"><span class="ico">${icon("star",16)}</span><h3>班级前 10 名</h3></div>${top}</div>
        <div class="card"><div class="card-head"><span class="ico">${icon("alert",16)}</span><h3>班级倒数 10 名</h3></div>${bottom}</div>
      </div>

      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico" style="color:var(--danger)">${icon("alert",16)}</span><h3>A 卷不及格名单</h3>
            <span class="hint">低于 60 分</span></div>
          ${failedHTML}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("user",16)}</span><h3>学生评价</h3>
            <button class="btn sm no-print" id="addEval">${icon("plus",13)} 新增</button></div>
          ${evals}
        </div>
      </div>

      <div class="section-title"><h3>试卷与逐题学情</h3>
        <div class="spacer"></div><span class="hint">上传试卷/答题卡 · 小题得分自动分析</span></div>

      <div class="grid g2">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("filetext",16)}</span><h3>试卷与答题卡</h3>
            <span class="hint">${files.length} 个附件</span></div>
          ${filesHTML}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("target",16)}</span><h3>知识点得分率</h3>
            <span class="hint">由低到高</span></div>
          ${kpHTML}
        </div>
      </div>

      <div class="card mt20">
        <div class="card-head"><span class="ico">${icon("chart",16)}</span><h3>逐题得分分析</h3>
          <span class="hint">共 ${qStats.length} 个小题</span></div>
        ${questionHTML}
      </div>

      <div class="card mt20">
        <div class="card-head"><span class="ico" style="color:var(--accent)">${icon("sparkles",16)}</span><h3>自动教学建议</h3>
          <span class="hint">依据得分率自动生成</span></div>
        ${suggHTML}
      </div>`;

    $("#upFiles").onclick = ()=>openUploadModal(exam);
    $("#impScores").onclick = openImportModal;
    $("#expXlsx").onclick = ()=>exportAnalyticsXlsx(exam);
    $("#expDocx").onclick = ()=>exportAnalyticsDocx(exam);
    $("#prtReport").onclick = () => {
      document.body.classList.add("print-report");
      const done = ()=>document.body.classList.remove("print-report");
      window.addEventListener("afterprint", done, { once:true });
      window.print();
      setTimeout(done, 1200);
    };
    $("#anSettings").onclick = openSettingsModal;
    bindFileActions($("#view"), exam, ()=>{ save(); render(); });
    $("#addEval").onclick = () => openRecordModal("evaluation", null);
    $$("[data-eval-edit]").forEach(b=>b.onclick=()=>openRecordModal("evaluation", Number(b.dataset.evalEdit)));
    $$("[data-eval-del]").forEach(b=>b.onclick=()=>{
      const e = state.evaluation.find(x=>x.id===Number(b.dataset.evalDel)); if(!e) return;
      confirmDialog(`确定删除「${e.title}」这条评价吗？`, ()=>{
        state.evaluation = state.evaluation.filter(x=>x.id!==e.id); save(); render(); toast("已删除");
      });
    });
  }

  /* ============================================================
     账号 · 学期 · 个人资料 · 回收站基础
     ============================================================ */
  function classStudents(){
    const c = (state.classes||[])[0];
    return c ? (c.students||[]) : [];
  }
  function pushTrash(type, label, data){
    state.trash = state.trash || [];
    state.trash.unshift({ id:uid(), type, label, data:clone(data), deletedAt:new Date().toISOString() });
  }
  function pickRestoreFile(){
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.onchange = () => {
      const f = input.files && input.files[0]; if(!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try{
          const obj = JSON.parse(fr.result);
          const imported = obj && obj.state ? obj.state : obj;
          if(!imported || !Array.isArray(imported.exams)) throw new Error("bad");
          confirmDialog("确定用该备份覆盖当前全部数据吗？当前数据将被替换。", () => {
            state = Object.assign(clone(DEFAULT_STATE), imported);
            state.auth = Object.assign({}, clone(DEFAULT_STATE).auth, imported.auth || {}, { loggedIn:true });
            save(); render(); toast("备份已恢复");
          });
        }catch(e){ toast("备份文件格式不正确"); }
      };
      fr.readAsText(f);
    };
    input.click();
  }

  function openSemesterModal(){
    const s = state.semester || {};
    openModal({
      title:"学期设置",
      body:`<div class="form-grid">
        <div class="field"><label>学年</label><input id="smYear" value="${esc(s.year||"")}" placeholder="2026-2027"></div>
        <div class="field"><label>学期</label><select id="smTerm">
          ${["第一学期","第二学期"].map(t=>`<option ${s.term===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>开学日期</label><input type="date" id="smStart" value="${esc(s.start||"")}"></div>
        <div class="field"><label>结束日期</label><input type="date" id="smEnd" value="${esc(s.end||"")}"></div>
        <div class="field"><label>总周数</label><input type="number" id="smWeeks" value="${esc(s.weeks||20)}"></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          state.semester = {
            year: $("#smYear", root).value.trim(),
            term: $("#smTerm", root).value,
            start: $("#smStart", root).value,
            end: $("#smEnd", root).value,
            weeks: pn($("#smWeeks", root).value) || 20,
          };
          save(); close(); render(); toast("学期设置已保存");
        };
      }
    });
  }

  function openPasswordModal(){
    openModal({
      title:"修改密码",
      body:`<div class="form-grid">
        <div class="field full"><label>当前密码</label><input type="password" id="pwOld"></div>
        <div class="field"><label>新密码</label><input type="password" id="pwNew"></div>
        <div class="field"><label>确认新密码</label><input type="password" id="pwNew2"></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          if($("#pwOld", root).value !== state.auth.password){ toast("当前密码不正确"); return; }
          const p1 = $("#pwNew", root).value, p2 = $("#pwNew2", root).value;
          if(!p1 || p1.length < 4){ toast("新密码至少 4 位"); return; }
          if(p1 !== p2){ toast("两次输入的新密码不一致"); return; }
          state.auth.password = p1; save(); close(); toast("密码已修改");
        };
      }
    });
  }

  function openScheduleModal(){
    const days = ["周一","周二","周三","周四","周五","周六","周日"];
    const today = (new Date().getDay() + 6) % 7 + 1;
    openModal({
      title:"添加课程",
      body:`<div class="form-grid">
        <div class="field"><label>星期</label><select id="scDay">${days.map((d,i)=>`<option value="${i+1}" ${i+1===today?"selected":""}>${d}</option>`).join("")}</select></div>
        <div class="field"><label>节次</label><input id="scPeriod" placeholder="第 1 节"></div>
        <div class="field"><label>班级</label><input id="scCls" value="${esc((state.profile.classes||[])[0]||"")}"></div>
        <div class="field"><label>地点</label><input id="scRoom" placeholder="教学楼 302"></div>
        <div class="field full"><label>课题 / 内容</label><input id="scTopic" placeholder="《春》精读"></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = () => {
          const topic = $("#scTopic", root).value.trim();
          if(!topic){ toast("请填写课题内容"); return; }
          state.schedule = state.schedule || [];
          state.schedule.push({ id:uid(), day:pn($("#scDay", root).value),
            period:$("#scPeriod", root).value.trim() || "第 1 节",
            cls:$("#scCls", root).value.trim(), room:$("#scRoom", root).value.trim(), topic });
          save(); close(); render(); toast("已添加课程");
        };
      }
    });
  }

  /* ---------------- 个人资料 ---------------- */
  function renderProfile(){
    const p = state.profile, s = state.semester || {}, week = semesterWeek();
    const stats = [
      simpleStat("filetext","var(--module-2)","教案", state.design.length, "篇"),
      simpleStat("folder","var(--module-3)","资源", (state.resources||[]).length, "个"),
      simpleStat("clipboard","var(--module-1)","作业", state.homework.length, "项"),
      simpleStat("graduation","var(--module-4)","学生", classStudents().length, "人"),
    ].join("");
    const rows = [
      ["学年", s.year || "—"], ["学期", s.term || "—"],
      ["开学日期", s.start || "—"], ["结束日期", s.end || "—"],
      ["总周数", (s.weeks||20) + " 周"], ["当前周", "第 " + week + " 周"],
    ].map(([k,v])=>`<div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">${k}</b><span class="rs">${esc(v)}</span></div>`).join("");

    $("#view").innerHTML = `
      <div class="card profile-hero">
        <div class="profile-ava">${esc((p.name||"语").slice(0,1))}</div>
        <div class="profile-main">
          <h3>${esc(p.name)} 老师</h3>
          <p>${esc(p.school||"")} · ${esc(p.grade||"")} · ${esc((p.classes||[]).join("、"))}</p>
          <div class="rtags">
            <span class="tag accent">${esc(p.subject||"语文")}</span>
            <span class="tag blue">${esc(s.year||"")} ${esc(s.term||"")}</span>
            <span class="tag">第 ${week} 周</span>
          </div>
        </div>
        <div class="profile-acts">
          <button class="btn primary" id="pfEdit">${icon("edit",14)} 编辑资料</button>
          <button class="btn" id="pfSem">${icon("calendar",14)} 学期设置</button>
          <button class="btn" id="pfPwd">${icon("settings",14)} 修改密码</button>
          <button class="btn ghost" id="pfLogout">${icon("logout",14)} 退出登录</button>
        </div>
      </div>
      <div class="grid g4 mt20">${stats}</div>
      <div class="grid g2 mt20">
        <div class="card">
          <div class="card-head"><span class="ico">${icon("calendar",16)}</span><h3>学期信息</h3>
            <button class="btn sm" id="pfSem2">调整</button></div>
          ${rows}
        </div>
        <div class="card">
          <div class="card-head"><span class="ico">${icon("archive",16)}</span><h3>数据与账号</h3></div>
          <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">登录账号</b><span class="rs">${esc(state.auth.username)}</span></div>
          <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">登录密码</b><span class="rs">••••••</span></div>
          <div class="profile-data-acts">
            <button class="btn" id="pfBackup">${icon("download",14)} 生成备份数据</button>
            <button class="btn" id="pfRestore">${icon("upload",14)} 恢复备份</button>
            <button class="btn" id="pfTrash">${icon("trash",14)} 打开回收站</button>
          </div>
          <p class="form-tip" style="margin-top:10px">全部数据仅保存在本机浏览器。建议每周生成一次备份文件，换电脑时可通过「恢复备份」导入。</p>
        </div>
      </div>`;

    $("#pfEdit").onclick = openSettingsModal;
    $("#pfSem").onclick = openSemesterModal;
    $("#pfSem2").onclick = openSemesterModal;
    $("#pfPwd").onclick = openPasswordModal;
    $("#pfBackup").onclick = backupState;
    $("#pfRestore").onclick = pickRestoreFile;
    $("#pfTrash").onclick = () => { state.view="trash"; save(); render(); };
    $("#pfLogout").onclick = () => confirmDialog("确定退出登录吗？本地数据不会删除。", () => {
      state.auth.loggedIn = false; save(); render(); toast("已退出登录");
    });
  }

  /* ============================================================
     通用：跳转 / 打印 / 作业提交记录
     ============================================================ */
  function goView(v){ state.view = v; save(); render(); }
  function extOf(name){
    const m = String(name||"").match(/\.([a-z0-9]+)$/i);
    return m ? m[1].toLowerCase() : "file";
  }
  function isImageType(t){ return ["png","jpg","jpeg","gif","webp","bmp"].includes(String(t||"").toLowerCase()); }
  function printHTML(title, bodyHTML){
    const w = window.open("", "_blank");
    if(!w){ toast("请允许弹出窗口后再打印"); return; }
    w.document.write(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(title)}</title>
      <style>body{font-family:"Songti SC","Noto Serif SC",Georgia,serif;color:#222;max-width:760px;margin:32px auto;padding:0 24px;line-height:1.9}
      h3{text-align:center;font-size:20px;margin-bottom:6px}.pmeta{text-align:center;font-size:12.5px;color:#666;margin-bottom:20px}
      .pq{margin-bottom:14px;white-space:pre-wrap}.qn{font-weight:700;margin-right:4px}
      .pans{margin-top:18px;padding-top:12px;border-top:1px dashed #ccc;font-size:13px;color:#555;white-space:pre-wrap}</style>
      </head><body>${bodyHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(()=>w.print(), 300);
  }
  function ensureSubs(h){
    if(!Array.isArray(h.subs) || !h.subs.length){
      const students = classStudents().length
        ? classStudents()
        : (typeof STUDENT_ROSTER !== "undefined" ? STUDENT_ROSTER : []);
      h.subs = students.map(s=>({ no:s.no, name:s.name, status:"未提交", score:null, comment:"" }));
    }
    return h.subs;
  }
  function copyText(text){
    const done = ()=>toast("已复制到剪贴板");
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(()=>fallback());
    }else fallback();
    function fallback(){
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand("copy"); done(); }catch(e){ toast("复制失败，请手动选择"); }
      ta.remove();
    }
  }

  /* ============================================================
     资源库
     ============================================================ */
  const RES_CATS = ["课件","教案","试卷","素材","其他"];
  function renderResources(){
    const all = state.resources || [];
    ui.resCat = ui.resCat || "全部";
    const q = (ui.q.resources||"").trim().toLowerCase();
    let list = all.filter(r=>{
      if(ui.resCat!=="全部" && r.category!==ui.resCat) return false;
      if(ui.resFav && !r.favorite) return false;
      if(!q) return true;
      return [r.name, r.note, r.category, (r.tags||[]).join(" ")].join(" ").toLowerCase().includes(q);
    });
    if(ui.resFav) list = list.filter(r=>r.favorite);

    const chips = ["全部", ...RES_CATS].map(c=>`
      <button class="chip ${ui.resCat===c?"on":""}" data-res-cat="${esc(c)}">${esc(c)}</button>`).join("");

    const cards = list.map(r=>{
      const isImg = r.dataUrl && (r.dataUrl.startsWith("data:image") || isImageType(r.type));
      const frame = isImg ? `<img src="${r.dataUrl}" alt="${esc(r.name)}">`
        : `<span class="res-ext">${esc(r.type||"file")}</span>`;
      return `<div class="res-card">
        <div class="res-frame" data-res-pv="${r.id}">${frame}</div>
        <div class="res-body">
          <b>${esc(r.name)}</b>
          <div class="rsub">${esc(r.category||"其他")} · ${esc(r.type||"file")} · ${r.size?humanSize(r.size):"示例"} · ${esc(r.createdAt||"")}</div>
          <div class="rtags">${(r.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div>
        </div>
        <div class="res-acts">
          <button class="icon-btn" data-res-fav="${r.id}" title="${r.favorite?"取消收藏":"收藏"}">
            <span style="color:${r.favorite?"var(--module-3)":"inherit"}">${icon("star",16)}</span></button>
          <button class="icon-btn" data-res-pv="${r.id}" title="预览">${icon("eye",16)}</button>
          <button class="icon-btn" data-res-del="${r.id}" title="删除">${icon("trash",16)}</button>
        </div>
      </div>`;
    }).join("") || `<div class="empty" style="grid-column:1/-1"><div class="ei">${icon("folder",24)}</div>
      <b>没有找到资源</b>点击右上角上传第一份资料</div>`;

    $("#view").innerHTML = `
      <div class="toolbar">
        <div class="search">${icon("search",16)}<input id="resQ" placeholder="搜索资源名称、标签、备注…" value="${esc(ui.q.resources||"")}"></div>
        <div class="chips">${chips}</div>
        <div class="spacer"></div>
        <button class="btn sm ${ui.resFav?"primary":""}" id="resFav">${icon("star",14)} 只看收藏</button>
        <button class="btn primary" id="resAdd">${icon("upload",15)} 上传资源</button>
      </div>
      <div class="res-grid">${cards}</div>`;

    $("#resQ").addEventListener("input", e=>{
      ui.q.resources = e.target.value;
      const pos = e.target.selectionStart;
      renderResources();
      const el = $("#resQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $$("[data-res-cat]").forEach(b=>b.onclick=()=>{ ui.resCat = b.dataset.resCat; renderResources(); });
    $("#resFav").onclick = ()=>{ ui.resFav = !ui.resFav; renderResources(); };
    $("#resAdd").onclick = ()=>openResourceModal();
    $$("[data-res-fav]").forEach(b=>b.onclick=()=>{
      const r = state.resources.find(x=>String(x.id)===String(b.dataset.resFav));
      if(!r) return; r.favorite = !r.favorite; save(); render();
    });
    $$("[data-res-pv]").forEach(b=>b.onclick=()=>{
      const r = state.resources.find(x=>String(x.id)===String(b.dataset.resPv));
      if(r) openResourcePreview(r);
    });
    $$("[data-res-del]").forEach(b=>b.onclick=()=>{
      const r = state.resources.find(x=>String(x.id)===String(b.dataset.resDel));
      if(!r) return;
      confirmDialog(`确定删除资源「${r.name}」吗？可在回收站恢复。`, ()=>{
        pushTrash("resources", r.name, r);
        state.resources = state.resources.filter(x=>String(x.id)!==String(r.id));
        save(); render(); toast("已移入回收站");
      });
    });
  }

  function openResourceModal(){
    openModal({
      title:"上传资源",
      body:`<div class="form-grid">
        <div class="field full"><label>资源名称</label><input id="rsName" placeholder="如：《春》朗读指导课件"></div>
        <div class="field"><label>分类</label><select id="rsCat">${RES_CATS.map(c=>`<option>${c}</option>`).join("")}</select></div>
        <div class="field"><label>标签（顿号或逗号分隔）</label><input id="rsTags" placeholder="第一单元、朗读"></div>
        <div class="field full"><label>备注说明</label><input id="rsNote" placeholder="适用课时、使用建议…"></div>
        <div class="field full"><label>选择文件（可选，图片自动压缩）</label><input type="file" id="rsFile"></div>
      </div>
      <p class="form-tip" style="margin-top:10px">文件保存在本机浏览器，建议单个文件不超过 3 MB；图片会自动压缩为最长边 1280px 的 JPEG。</p>`,
      onMount(root, close){
        let file = null;
        $("#rsFile", root).onchange = e=>{
          file = e.target.files && e.target.files[0] || null;
          if(file && !$("#rsName", root).value.trim()) $("#rsName", root).value = file.name;
        };
        $("#mSave", root).onclick = async () => {
          const name = $("#rsName", root).value.trim();
          if(!name){ toast("请填写资源名称"); return; }
          if(file && file.size > 3*1024*1024){ toast("文件超过 3 MB，请压缩后再上传"); return; }
          let dataUrl = "", size = 0, type = "file";
          if(file){
            size = file.size;
            type = extOf(file.name) || "file";
            try{
              dataUrl = file.type.startsWith("image/") ? await compressImage(file) : await readDataUrl(file);
            }catch(e){ toast("文件读取失败"); return; }
          }
          state.resources = state.resources || [];
          state.resources.unshift({
            id:uid(), name, category:$("#rsCat", root).value,
            type, size, favorite:false,
            tags: $("#rsTags", root).value.split(/[、,，;；\s]+/).filter(Boolean),
            note: $("#rsNote", root).value.trim(),
            createdAt: todayISO(), dataUrl,
          });
          save(); close(); render(); toast("资源已上传");
        };
      }
    });
  }

  function openResourcePreview(r){
    const isImg = r.dataUrl && (r.dataUrl.startsWith("data:image") || isImageType(r.type));
    const media = isImg
      ? `<img src="${r.dataUrl}" alt="${esc(r.name)}" style="max-width:100%;display:block;margin:0 auto;border-radius:8px">`
      : r.dataUrl
        ? `<div class="empty" style="padding:30px 0"><div class="ei">${icon("filetext",24)}</div>
            <b>${esc(r.name)}</b>该格式不支持在线预览，可下载后用本地软件打开</div>`
        : `<div class="empty" style="padding:30px 0"><div class="ei">${icon("filetext",24)}</div>
            <b>示例资源</b>尚未上传实际文件</div>`;
    openModal({
      title:r.name, wide:true,
      body:`${media}
        <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">分类</b><span class="rs">${esc(r.category||"其他")}</span></div>
        <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">标签</b><span class="rs">${esc((r.tags||[]).join("、")||"—")}</span></div>
        <div class="rrow"><b style="font-weight:600;color:var(--text-secondary)">备注</b><span class="rs">${esc(r.note||"—")}</span></div>`,
      foot:`<button class="btn" data-close>关闭</button>
        ${r.dataUrl?`<button class="btn" id="resDl">${icon("download",14)} 下载</button>`:""}
        <button class="btn ${r.favorite?"primary":""}" id="resFavBtn">${icon("star",14)} ${r.favorite?"取消收藏":"收藏"}</button>`,
      onMount(root, close){
        const fav = $("#resFavBtn", root);
        if(fav) fav.onclick = ()=>{ r.favorite = !r.favorite; save(); close(); render(); toast(r.favorite?"已收藏":"已取消收藏"); };
        const dl = $("#resDl", root);
        if(dl) dl.onclick = ()=>downloadFileObj({ name:r.name, dataUrl:r.dataUrl, kind:isImg?"image":"file" });
      }
    });
  }

  /* ============================================================
     教材目录
     ============================================================ */
  function renderTextbook(){
    const units = state.textbook || [];
    let total = 0, done = 0;
    units.forEach(u=>(u.lessons||[]).forEach(l=>{ total++; if(l.done) done++; }));
    const cards = units.map(u=>{
      const lessons = u.lessons || [];
      const d = lessons.filter(l=>l.done).length;
      return `<div class="card">
        <div class="card-head"><span class="ico">${icon("book-open",16)}</span>
          <h3>${esc(u.unit)} · ${esc(u.theme)}</h3>
          <span class="hint">${d}/${lessons.length} 已完成</span>
          <button class="btn sm" data-lesson-add="${u.id}">${icon("plus",13)} 课目</button></div>
        <div class="bar"><i style="width:${pct(d,lessons.length)}%"></i></div>
        <div class="lessons">${lessons.map((l,i)=>`
          <div class="lesson ${l.done?"done":""}">
            <button class="cb" data-lesson-done="${u.id}:${i}" title="标记已完成">${icon("check",12,2.6)}</button>
            <b>${esc(l.title)}</b>
            <span class="muted" style="font-size:12px">${esc(l.author||"")}</span>
            <span class="tag ${l.type==="教读"?"accent":l.type==="自读"?"blue":l.type==="文言"?"purple":""}">${esc(l.type||"课文")}</span>
            <button class="icon-btn" data-lesson-del="${u.id}:${i}" title="删除">${icon("trash",14)}</button>
          </div>`).join("") || `<div class="muted" style="font-size:12.5px">暂无课目</div>`}</div>
      </div>`;
    }).join("");

    $("#view").innerHTML = `
      <div class="grid g4">
        ${simpleStat("book-open","var(--module-2)","单元数", units.length, "个")}
        ${simpleStat("filetext","var(--module-3)","课目总数", total, "篇")}
        ${simpleStat("check","var(--module-1)","已完成", done, "篇")}
        ${simpleStat("target","var(--module-4)","完成率", pct(done,total)+"%", "")}
      </div>
      <div class="section-title"><h3>册别课目</h3><div class="spacer"></div>
        <span class="hint">点击左侧方框可标记完成</span></div>
      <div class="grid g2">${cards}</div>`;

    $$("[data-lesson-done]").forEach(b=>b.onclick=()=>{
      const [uid_, idx] = b.dataset.lessonDone.split(":");
      const u = state.textbook.find(x=>String(x.id)===String(uid_)); if(!u) return;
      u.lessons[Number(idx)].done = !u.lessons[Number(idx)].done;
      save(); render();
    });
    $$("[data-lesson-add]").forEach(b=>b.onclick=()=>openLessonModal(b.dataset.lessonAdd));
    $$("[data-lesson-del]").forEach(b=>b.onclick=()=>{
      const [uid_, idx] = b.dataset.lessonDel.split(":");
      const u = state.textbook.find(x=>String(x.id)===String(uid_)); if(!u) return;
      const l = u.lessons[Number(idx)];
      confirmDialog(`确定删除课目「${l.title}」吗？`, ()=>{
        pushTrash("textbook", l.title, l);
        u.lessons.splice(Number(idx),1); save(); render(); toast("已删除课目");
      });
    });
  }

  function openLessonModal(unitId){
    const u = state.textbook.find(x=>String(x.id)===String(unitId)); if(!u) return;
    openModal({
      title:"添加课目 · " + u.unit,
      body:`<div class="form-grid">
        <div class="field full"><label>课目标题</label><input id="lsTitle" placeholder="如：春"></div>
        <div class="field"><label>作者</label><input id="lsAuthor" placeholder="朱自清"></div>
        <div class="field"><label>课型</label><select id="lsType">
          ${["教读","自读","诵读","文言","写作","名著"].map(t=>`<option>${t}</option>`).join("")}</select></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = ()=>{
          const title = $("#lsTitle", root).value.trim();
          if(!title){ toast("请填写课目标题"); return; }
          u.lessons.push({ title, author:$("#lsAuthor", root).value.trim(), type:$("#lsType", root).value, done:false });
          save(); close(); render(); toast("已添加课目");
        };
      }
    });
  }

  /* ============================================================
     班级与学生档案
     ============================================================ */
  function renderClasses(){
    const c = (state.classes||[])[0] || { name:"未命名班级", grade:"", room:"", students:[] };
    const students = c.students || [];
    const q = (ui.q.classes||"").trim().toLowerCase();
    const list = students.filter(s=>!q || [s.name,s.tag,s.note].join(" ").toLowerCase().includes(q));
    const boys = students.filter(s=>s.gender==="男").length;
    const girls = students.filter(s=>s.gender==="女").length;

    const rows = list.map(s=>`
      <tr>
        <td class="num">${s.no}</td>
        <td><b>${esc(s.name)}</b></td>
        <td>${esc(s.gender||"—")}</td>
        <td>${s.tag?`<span class="tag blue">${esc(s.tag)}</span>`:"—"}</td>
        <td class="muted" style="font-size:12px">${esc(s.note||"")}</td>
        <td style="text-align:right">
          <button class="icon-btn" data-stu-edit="${s.no}" title="编辑">${icon("edit",15)}</button>
          <button class="icon-btn" data-stu-del="${s.no}" title="删除">${icon("trash",15)}</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="6"><div class="empty" style="padding:30px 0"><b>没有找到学生</b>可点击右上角添加</div></td></tr>`;

    $("#view").innerHTML = `
      <div class="grid g4">
        ${simpleStat("graduation","var(--module-2)","班级学生", students.length, "人")}
        ${simpleStat("user","var(--module-3)","男生", boys, "人")}
        ${simpleStat("user","var(--module-4)","女生", girls, "人")}
        ${simpleStat("tag","var(--module-5)","已标注", students.filter(s=>s.tag).length, "人")}
      </div>
      <div class="card mt20">
        <div class="card-head"><span class="ico">${icon("graduation",16)}</span>
          <h3>${esc(c.name)}</h3><span class="hint">${esc(c.grade||"")} · ${esc(c.room||"")}</span></div>
        <div class="toolbar">
          <div class="search">${icon("search",16)}<input id="stuQ" placeholder="搜索姓名、标签、备注…" value="${esc(ui.q.classes||"")}"></div>
          <div class="spacer"></div>
          <button class="btn" id="stuExport">${icon("download",14)} 导出名单</button>
          <button class="btn primary" id="stuAdd">${icon("plus",15)} 添加学生</button>
        </div>
        <table class="tbl"><thead><tr>
          <th>序号</th><th>姓名</th><th>性别</th><th>标签</th><th>备注</th><th></th>
        </tr></thead><tbody>${rows}</tbody></table>
      </div>`;

    $("#stuQ").addEventListener("input", e=>{
      ui.q.classes = e.target.value;
      const pos = e.target.selectionStart;
      renderClasses();
      const el = $("#stuQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $("#stuAdd").onclick = ()=>openStudentModal(null);
    $("#stuExport").onclick = ()=>exportRoster(c);
    $$("[data-stu-edit]").forEach(b=>b.onclick=()=>openStudentModal(Number(b.dataset.stuEdit)));
    $$("[data-stu-del]").forEach(b=>b.onclick=()=>{
      const s = students.find(x=>x.no===Number(b.dataset.stuDel)); if(!s) return;
      confirmDialog(`确定从班级档案中删除「${s.name}」吗？`, ()=>{
        c.students = students.filter(x=>x.no!==s.no); save(); render(); toast("已删除");
      });
    });
  }

  function exportRoster(c){
    const rows = [["班级序号","姓名","性别","标签","备注"]]
      .concat((c.students||[]).map(s=>[s.no, s.name, s.gender||"", s.tag||"", s.note||""]));
    const csv = "\uFEFF" + rows.map(r=>r.map(x=>`"${String(x==null?"":x).replace(/"/g,'""')}"`).join(",")).join("\r\n");
    downloadBlob(new Blob([csv], { type:"text/csv;charset=utf-8" }), `${safeFile(c.name)}_学生名单.csv`);
    toast("名单已导出");
  }

  function openStudentModal(no){
    const c = (state.classes||[])[0]; if(!c) return;
    const s = no ? (c.students||[]).find(x=>x.no===no) : null;
    openModal({
      title: s ? "编辑学生档案" : "添加学生",
      body:`<div class="form-grid">
        <div class="field"><label>姓名</label><input id="stuName" value="${esc(s?s.name:"")}" placeholder="学生姓名"></div>
        <div class="field"><label>性别</label><select id="stuGender">
          ${["男","女"].map(g=>`<option ${s&&s.gender===g?"selected":""}>${g}</option>`).join("")}</select></div>
        <div class="field"><label>标签</label><input id="stuTag" value="${esc(s?s.tag:"")}" placeholder="如：朗读能手 / 需要关注"></div>
        <div class="field"><label>备注</label><input id="stuNote" value="${esc(s?s.note:"")}" placeholder="兴趣、特长、关注点"></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = ()=>{
          const name = $("#stuName", root).value.trim();
          if(!name){ toast("请填写学生姓名"); return; }
          if(s){
            s.name = name; s.gender = $("#stuGender", root).value;
            s.tag = $("#stuTag", root).value.trim(); s.note = $("#stuNote", root).value.trim();
          }else{
            const maxNo = (c.students||[]).reduce((m,x)=>Math.max(m,x.no||0),0);
            c.students = c.students || [];
            c.students.push({ no:maxNo+1, name, gender:$("#stuGender", root).value,
              tag:$("#stuTag", root).value.trim(), note:$("#stuNote", root).value.trim() });
          }
          save(); close(); render(); toast(s?"档案已保存":"已添加学生");
        };
      }
    });
  }

  /* ============================================================
     作业管理 · 提交记录 · 批改 · 评语库 · 统计
     ============================================================ */
  function renderHomework(){
    const list = state.homework || [];
    const q = (ui.q.homework||"").trim().toLowerCase();
    const filtered = list.filter(h=>!q || [h.title,h.hwtype,h.cls,h.note].join(" ").toLowerCase().includes(q));

    let subsTotal = 0, subsGraded = 0, subsDone = 0;
    list.forEach(h=>{ const subs = ensureSubs(h); subsTotal += subs.length;
      subsGraded += subs.filter(s=>s.status==="已批改").length;
      subsDone += subs.filter(s=>s.status!=="未提交").length; });

    const cards = filtered.map(h=>{
      const subs = ensureSubs(h);
      const graded = subs.filter(s=>s.status==="已批改").length;
      const submitted = subs.filter(s=>s.status!=="未提交").length;
      return `<div class="rec">
        <div class="rt" style="color:var(--module-1)">${icon("clipboard",20)}</div>
        <div class="rb">
          <div class="rtitle">${esc(h.title)}</div>
          <div class="rsub">${esc(h.hwtype||"作业")} · 截止 ${esc(h.due||"—")} · 预计 ${esc(h.minutes||"—")} 分钟</div>
          <div class="rtags">
            <span class="tag ${tagClass(h.status)}">${esc(h.status||"已布置")}</span>
            <span class="tag blue">已交 ${submitted}/${subs.length}</span>
            <span class="tag ${graded===subs.length?"green":"amber"}">已批 ${graded}/${subs.length}</span>
          </div>
          <div class="bar" style="margin-top:10px"><i style="width:${pct(graded,subs.length)}%"></i></div>
        </div>
        <div class="racts">
          <button class="btn sm" data-hw-view="${h.id}">${icon("eye",14)} 详情</button>
          <button class="icon-btn" data-hw-edit="${h.id}" title="编辑">${icon("edit",16)}</button>
          <button class="icon-btn" data-hw-del="${h.id}" title="删除">${icon("trash",16)}</button>
        </div>
      </div>`;
    }).join("") || `<div class="empty"><div class="ei">${icon("clipboard",24)}</div><b>还没有作业</b>点击右上角新建作业</div>`;

    $("#view").innerHTML = `
      <div class="grid g4">
        ${simpleStat("clipboard","var(--module-1)","作业总数", list.length, "项")}
        ${simpleStat("user","var(--module-2)","应交人次", subsTotal, "人次")}
        ${simpleStat("check","var(--module-3)","已提交", subsDone, "人次")}
        ${simpleStat("pen","var(--module-4)","批改完成率", pct(subsGraded,subsTotal)+"%", "")}
      </div>
      <div class="toolbar mt20">
        <div class="search">${icon("search",16)}<input id="hwQ" placeholder="搜索作业名称、类型、班级…" value="${esc(ui.q.homework||"")}"></div>
        <div class="spacer"></div>
        <button class="btn" id="hwBank">${icon("chat",14)} 评语库</button>
        <button class="btn primary" id="hwAdd">${icon("plus",15)} 新建作业</button>
      </div>
      <div class="recs">${cards}</div>`;

    $("#hwQ").addEventListener("input", e=>{
      ui.q.homework = e.target.value;
      const pos = e.target.selectionStart;
      renderHomework();
      const el = $("#hwQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $("#hwAdd").onclick = ()=>openHomeworkModal(null);
    $("#hwBank").onclick = ()=>openCommentBank("作业");
    $$("[data-hw-view]").forEach(b=>b.onclick=()=>openHomeworkDetail(Number(b.dataset.hwView)));
    $$("[data-hw-edit]").forEach(b=>b.onclick=()=>openHomeworkModal(Number(b.dataset.hwEdit)));
    $$("[data-hw-del]").forEach(b=>b.onclick=()=>{
      const h = state.homework.find(x=>x.id===Number(b.dataset.hwDel)); if(!h) return;
      confirmDialog(`确定删除作业「${h.title}」吗？可在回收站恢复。`, ()=>{
        pushTrash("homework", h.title, h);
        state.homework = state.homework.filter(x=>x.id!==h.id);
        save(); render(); toast("已移入回收站");
      });
    });
  }

  function openHomeworkModal(id){
    const h = id ? state.homework.find(x=>x.id===id) : null;
    openModal({
      title: h ? "编辑作业" : "新建作业",
      body:`<div class="form-grid">
        <div class="field full"><label>作业名称</label><input id="hwTitle" value="${esc(h?h.title:"")}" placeholder="如：《春》字词积累与背诵"></div>
        <div class="field"><label>作业类型</label><select id="hwType">
          ${["基础巩固","阅读理解","文言文","写作","名著阅读"].map(t=>`<option ${h&&h.hwtype===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>状态</label><select id="hwStatus">
          ${["待布置","已布置","批改中","已完成"].map(t=>`<option ${h&&h.status===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>截止日期</label><input type="date" id="hwDue" value="${esc(h?h.due:todayISO())}"></div>
        <div class="field"><label>预计时长（分钟）</label><input type="number" id="hwMin" value="${esc(h&&h.minutes!=null?h.minutes:20)}"></div>
        <div class="field full"><label>作业说明</label><textarea id="hwNote" placeholder="要求、提示、分层说明…">${esc(h?h.note:"")}</textarea></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = ()=>{
          const title = $("#hwTitle", root).value.trim();
          if(!title){ toast("请填写作业名称"); return; }
          const data = {
            title, hwtype:$("#hwType", root).value, status:$("#hwStatus", root).value,
            due:$("#hwDue", root).value, minutes:pn($("#hwMin", root).value),
            note:$("#hwNote", root).value.trim(),
            cls:(state.profile.classes||[])[0] || "",
          };
          if(h){ Object.assign(h, data); }
          else { state.homework.unshift(Object.assign({ id:uid(), subs:[] }, data)); }
          save(); close(); render(); toast(h?"作业已保存":"已新建作业");
        };
      }
    });
  }

  function openHomeworkDetail(id){
    const h = state.homework.find(x=>x.id===id); if(!h) return;
    const subs = ensureSubs(h);
    const graded = subs.filter(s=>s.status==="已批改").length;
    const submitted = subs.filter(s=>s.status!=="未提交").length;
    const scores = subs.filter(s=>s.score!=null).map(s=>num(s.score));
    const rows = subs.map(s=>`
      <tr>
        <td class="num">${s.no}</td>
        <td><b>${esc(s.name)}</b></td>
        <td><span class="tag ${s.status==="已批改"?"green":s.status==="已提交"?"blue":""}">${esc(s.status)}</span></td>
        <td class="num">${s.score==null?"—":s.score}</td>
        <td class="muted" style="font-size:12px">${esc(s.comment||"")}</td>
        <td style="text-align:right"><button class="btn sm" data-hw-grade="${s.no}">批改</button></td>
      </tr>`).join("");

    openModal({
      title:"作业详情 · " + h.title, wide:true,
      body:`<div class="grid g4" style="margin-bottom:14px">
          ${simpleStat("user","var(--module-2)","应交", subs.length, "人")}
          ${simpleStat("check","var(--module-1)","已交", submitted, "人")}
          ${simpleStat("pen","var(--module-3)","已批", graded, "人")}
          ${simpleStat("chart","var(--module-4)","平均分", scores.length?avg(scores).toFixed(1):"—", "")}
        </div>
        <div class="form-tip" style="margin-bottom:10px">${esc(h.hwtype||"作业")} · 截止 ${esc(h.due||"—")} · ${esc(h.note||"")}</div>
        <table class="tbl"><thead><tr><th>序号</th><th>姓名</th><th>状态</th><th>分数</th><th>评语</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table>`,
      foot:`<button class="btn" data-close>关闭</button>
        <button class="btn" id="hwBank2">${icon("chat",14)} 评语库</button>
        <button class="btn primary" id="hwAllDone">全部标记已交</button>`,
      onMount(root, close){
        $$("[data-hw-grade]", root).forEach(b=>b.onclick=()=>openHwGrade(h.id, Number(b.dataset.hwGrade)));
        $("#hwBank2", root).onclick = ()=>openCommentBank("作业");
        $("#hwAllDone", root).onclick = ()=>{
          subs.forEach(s=>{ if(s.status==="未提交") s.status = "已提交"; });
          h.status = "批改中"; save(); close(); render(); toast("已标记全部提交");
        };
      }
    });
  }

  function openHwGrade(hid, no){
    const h = state.homework.find(x=>x.id===hid); if(!h) return;
    const subs = ensureSubs(h);
    const sub = subs.find(s=>s.no===no); if(!sub) return;
    const quick = (state.comments||[]).filter(c=>c.scene==="作业");
    openModal({
      title:"批改作业 · " + sub.name,
      body:`<div class="form-grid">
        <div class="field"><label>提交状态</label><select id="hgStatus">
          ${["未提交","已提交","已批改"].map(t=>`<option value="${t}" ${sub.status===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>分数（可选）</label><input type="number" id="hgScore" value="${sub.score==null?"":sub.score}" placeholder="如：85"></div>
        <div class="field full"><label>快捷评语</label>
          <select id="hgQuick"><option value="">— 从评语库选择 —</option>
            ${quick.map(c=>`<option value="${esc(c.text)}">${esc(c.text)}</option>`).join("")}</select></div>
        <div class="field full"><label>批改评语</label><textarea id="hgComment" placeholder="针对本次作业的评语…">${esc(sub.comment||"")}</textarea></div>
      </div>`,
      onMount(root, close){
        $("#hgQuick", root).onchange = e=>{ if(e.target.value) $("#hgComment", root).value = e.target.value; };
        $("#mSave", root).onclick = ()=>{
          sub.status = $("#hgStatus", root).value;
          sub.score = pn($("#hgScore", root).value);
          sub.comment = $("#hgComment", root).value.trim();
          if(sub.status==="未提交") sub.score = null;
          h.status = subs.every(s=>s.status==="已批改") ? "已完成" : "批改中";
          save(); close(); render(); openHomeworkDetail(h.id); toast("批改已保存");
        };
      }
    });
  }

  function openCommentBank(scene){
    const list = (state.comments||[]).filter(c=>c.scene===scene);
    openModal({
      title:"评语库 · " + scene, wide:true,
      body:`<div class="recs" id="cbList">${list.map(c=>`
          <div class="rec"><div class="rt" style="color:var(--module-4)">${icon("chat",18)}</div>
            <div class="rb"><div class="rbody" style="margin-top:0">${esc(c.text)}</div></div>
            <div class="racts">
              <button class="icon-btn" data-cb-copy="${c.id}" title="复制">${icon("filetext",15)}</button>
              <button class="icon-btn" data-cb-del="${c.id}" title="删除">${icon("trash",15)}</button>
            </div></div>`).join("") || `<div class="empty" style="padding:20px 0"><b>还没有评语</b>在下方添加一条常用评语</div>`}</div>
        <div class="field full" style="margin-top:14px"><label>新增评语</label>
          <textarea id="cbNew" placeholder="输入一条常用评语…"></textarea></div>`,
      foot:`<button class="btn" data-close>关闭</button>
        <button class="btn primary" id="cbAdd">${icon("plus",14)} 添加评语</button>`,
      onMount(root, close){
        $$("[data-cb-copy]", root).forEach(b=>b.onclick=()=>{
          const c = state.comments.find(x=>x.id===Number(b.dataset.cbCopy));
          if(c) copyText(c.text);
        });
        $$("[data-cb-del]", root).forEach(b=>b.onclick=()=>{
          state.comments = state.comments.filter(x=>x.id!==Number(b.dataset.cbDel));
          save(); close(); openCommentBank(scene); toast("评语已删除");
        });
        $("#cbAdd", root).onclick = ()=>{
          const text = $("#cbNew", root).value.trim();
          if(!text){ toast("请先输入评语内容"); return; }
          state.comments = state.comments || [];
          state.comments.push({ id:uid(), scene, text });
          save(); close(); openCommentBank(scene); toast("已添加评语");
        };
      }
    });
  }

  /* ============================================================
     作文批改
     ============================================================ */
  function renderComposition(){
    const all = state.composition || [];
    const q = (ui.q.composition||"").trim().toLowerCase();
    const st = ui.status.composition || "全部";
    const list = all.filter(r=>{
      if(st!=="全部" && r.status!==st) return false;
      if(!q) return true;
      return [r.title,r.student,r.genre].join(" ").toLowerCase().includes(q);
    });
    const graded = all.filter(r=>r.status==="已批改").length;
    const scores = all.filter(r=>r.score!=null).map(r=>num(r.score));

    const chips = ["全部","待批改","批改中","已批改"].map(s=>`
      <button class="chip ${st===s?"on":""}" data-comp-filter="${s}">${s}</button>`).join("");

    const cards = list.map(r=>`
      <div class="rec">
        <div class="rt" style="color:var(--module-4)">${icon("pen",20)}</div>
        <div class="rb">
          <div class="rtitle">${esc(r.title||"（未命名）")}</div>
          <div class="rsub">${esc(r.student||"—")} · ${esc(r.genre||"作文")}</div>
          <div class="rtags">
            <span class="tag ${tagClass(r.status)}">${esc(r.status||"待批改")}</span>
            ${r.score!=null?`<span class="tag purple">得分 ${r.score}</span>`:""}
          </div>
          ${r.comment?`<div class="rbody">${esc(r.comment)}</div>`:""}
        </div>
        <div class="racts">
          <button class="btn sm" data-comp-grade="${r.id}">${r.status==="已批改"?"复批":"批改"}</button>
          <button class="icon-btn" data-comp-edit="${r.id}" title="编辑信息">${icon("edit",16)}</button>
          <button class="icon-btn" data-comp-del="${r.id}" title="删除">${icon("trash",16)}</button>
        </div>
      </div>`).join("") || `<div class="empty"><div class="ei">${icon("pen",24)}</div><b>没有作文</b>点击右上角新建作文</div>`;

    $("#view").innerHTML = `
      <div class="grid g4">
        ${simpleStat("pen","var(--module-4)","作文总数", all.length, "篇")}
        ${simpleStat("clock","var(--module-3)","待批 / 批改中", all.filter(r=>r.status!=="已批改").length, "篇")}
        ${simpleStat("check","var(--module-1)","已批改", graded, "篇")}
        ${simpleStat("chart","var(--module-2)","平均分", scores.length?avg(scores).toFixed(1):"—", "")}
      </div>
      <div class="toolbar mt20">
        <div class="search">${icon("search",16)}<input id="compQ" placeholder="搜索题目、学生…" value="${esc(ui.q.composition||"")}"></div>
        <div class="chips">${chips}</div>
        <div class="spacer"></div>
        <button class="btn" id="compBank">${icon("chat",14)} 评语库</button>
        <button class="btn primary" id="compAdd">${icon("plus",15)} 新建作文</button>
      </div>
      <div class="recs">${cards}</div>`;

    $("#compQ").addEventListener("input", e=>{
      ui.q.composition = e.target.value;
      const pos = e.target.selectionStart;
      renderComposition();
      const el = $("#compQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $$("[data-comp-filter]").forEach(b=>b.onclick=()=>{ ui.status.composition = b.dataset.compFilter; renderComposition(); });
    $("#compAdd").onclick = ()=>openRecordModal("composition", null);
    $("#compBank").onclick = ()=>openCommentBank("作文");
    $$("[data-comp-grade]").forEach(b=>b.onclick=()=>openCompositionGrade(Number(b.dataset.compGrade)));
    $$("[data-comp-edit]").forEach(b=>b.onclick=()=>openRecordModal("composition", Number(b.dataset.compEdit)));
    $$("[data-comp-del]").forEach(b=>b.onclick=()=>{
      const r = state.composition.find(x=>x.id===Number(b.dataset.compDel)); if(!r) return;
      confirmDialog(`确定删除作文「${r.title||"该作文"}」吗？可在回收站恢复。`, ()=>{
        pushTrash("composition", r.title, r);
        state.composition = state.composition.filter(x=>x.id!==r.id);
        save(); render(); toast("已移入回收站");
      });
    });
  }

  function openCompositionGrade(id){
    const r = state.composition.find(x=>x.id===id); if(!r) return;
    const quick = (state.comments||[]).filter(c=>c.scene==="作文");
    openModal({
      title:"作文批改 · " + (r.student||"") + "《" + (r.title||"") + "》",
      body:`<div class="form-grid">
        <div class="field"><label>得分（满分 50）</label><input type="number" id="cgScore" min="0" max="50" value="${r.score==null?"":r.score}" placeholder="0 - 50"></div>
        <div class="field"><label>批改状态</label><select id="cgStatus">
          ${["待批改","批改中","已批改"].map(s=>`<option ${r.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
        <div class="field full"><label>快捷评语</label>
          <select id="cgQuick"><option value="">— 从评语库选择 —</option>
            ${quick.map(c=>`<option value="${esc(c.text)}">${esc(c.text)}</option>`).join("")}</select></div>
        <div class="field full"><label>批改评语</label><textarea id="cgComment" placeholder="亮点、不足与修改建议…">${esc(r.comment||"")}</textarea></div>
      </div>`,
      onMount(root, close){
        $("#cgQuick", root).onchange = e=>{
          if(!e.target.value) return;
          const ta = $("#cgComment", root);
          ta.value = ta.value ? ta.value + "\n" + e.target.value : e.target.value;
        };
        $("#mSave", root).onclick = ()=>{
          const score = pn($("#cgScore", root).value);
          if(score!=null && (score<0 || score>50)){ toast("得分应在 0 - 50 之间"); return; }
          r.score = score;
          r.status = $("#cgStatus", root).value;
          r.comment = $("#cgComment", root).value.trim();
          if(r.status==="待批改" && r.comment) r.status = "批改中";
          save(); close(); render(); toast("批改已保存");
        };
      }
    });
  }

  /* ============================================================
     组卷中心
     ============================================================ */
  function renderPapers(){
    const list = state.papers || [];
    const cards = list.map(p=>{
      const qs = (p.qids||[]).map(id=>state.question.find(q=>String(q.id)===String(id))).filter(Boolean);
      return `<div class="rec">
        <div class="rt" style="color:var(--module-5)">${icon("layers",20)}</div>
        <div class="rb">
          <div class="rtitle">${esc(p.title)}</div>
          <div class="rsub">${qs.length} 道题 · 创建于 ${esc(p.createdAt||"—")}</div>
          <div class="rtags">${qs.slice(0,4).map(q=>`<span class="tag">${esc(q.qtype||"题目")}</span>`).join("")}</div>
          ${p.note?`<div class="rbody">${esc(p.note)}</div>`:""}
        </div>
        <div class="racts">
          <button class="btn sm" data-paper-view="${p.id}">${icon("eye",14)} 预览</button>
          <button class="icon-btn" data-paper-del="${p.id}" title="删除">${icon("trash",16)}</button>
        </div>
      </div>`;
    }).join("") || `<div class="empty"><div class="ei">${icon("layers",24)}</div><b>还没有试卷</b>从题库选择题目开始组卷</div>`;

    $("#view").innerHTML = `
      <div class="grid g4">
        ${simpleStat("layers","var(--module-5)","试卷数", list.length, "份")}
        ${simpleStat("sparkles","var(--module-3)","题库题量", state.question.length, "道")}
        ${simpleStat("check","var(--module-1)","已组题", list.reduce((s,p)=>s+(p.qids||[]).length,0), "道")}
        ${simpleStat("filetext","var(--module-2)","平均每题", list.length?((list.reduce((s,p)=>s+(p.qids||[]).length,0))/list.length).toFixed(1):"—", "道")}
      </div>
      <div class="toolbar mt20">
        <div class="search">${icon("search",16)}<input id="paperQ" placeholder="搜索试卷名称…" value="${esc(ui.q.papers||"")}"></div>
        <div class="spacer"></div>
        <button class="btn primary" id="paperAdd">${icon("plus",15)} 新建组卷</button>
      </div>
      <div class="recs">${cards}</div>`;

    $("#paperQ").addEventListener("input", e=>{
      ui.q.papers = e.target.value;
      const pos = e.target.selectionStart;
      renderPapers();
      const el = $("#paperQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $("#paperAdd").onclick = openPaperModal;
    $$("[data-paper-view]").forEach(b=>b.onclick=()=>{
      const p = state.papers.find(x=>String(x.id)===String(b.dataset.paperView));
      if(p) openPaperPreview(p);
    });
    $$("[data-paper-del]").forEach(b=>b.onclick=()=>{
      const p = state.papers.find(x=>String(x.id)===String(b.dataset.paperDel)); if(!p) return;
      confirmDialog(`确定删除试卷「${p.title}」吗？可在回收站恢复。`, ()=>{
        pushTrash("papers", p.title, p);
        state.papers = state.papers.filter(x=>String(x.id)!==String(p.id));
        save(); render(); toast("已移入回收站");
      });
    });
  }

  function openPaperModal(){
    const qs = state.question || [];
    openModal({
      title:"新建组卷", wide:true,
      body:`<div class="form-grid">
        <div class="field full"><label>试卷名称</label><input id="ppTitle" placeholder="如：第一单元基础检测卷"></div>
        <div class="field full"><label>说明</label><input id="ppNote" placeholder="考试范围、分值说明…"></div>
      </div>
      <div class="section-title" style="margin-bottom:8px"><h3 style="font-size:13px">选择题目</h3>
        <div class="spacer"></div><span class="hint">已选 <b id="ppCount">0</b> 道</span></div>
      <div class="recs">${qs.map(q=>`
        <label class="rec" style="cursor:pointer">
          <div class="rt" style="color:var(--module-3)">${icon("sparkles",18)}</div>
          <div class="rb"><div class="rtitle" style="font-size:13.5px">${esc(q.title)}</div>
            <div class="rtags"><span class="tag">${esc(q.qtype)}</span><span class="tag">${esc(q.diff||"")}</span></div></div>
          <input type="checkbox" data-pp-q="${q.id}" style="width:16px;height:16px;accent-color:var(--accent)">
        </label>`).join("") || `<div class="muted" style="font-size:12.5px">题库为空，先去编题中心添加题目</div>`}</div>`,
      onMount(root, close){
        const boxes = $$("[data-pp-q]", root);
        boxes.forEach(b=>b.onchange=()=>{
          $("#ppCount", root).textContent = boxes.filter(x=>x.checked).length;
        });
        $("#mSave", root).onclick = ()=>{
          const title = $("#ppTitle", root).value.trim();
          if(!title){ toast("请填写试卷名称"); return; }
          const qids = boxes.filter(b=>b.checked).map(b=>Number(b.dataset.ppQ));
          if(!qids.length){ toast("请至少选择一道题目"); return; }
          state.papers = state.papers || [];
          state.papers.unshift({ id:uid(), title, qids, note:$("#ppNote", root).value.trim(), createdAt:todayISO() });
          save(); close(); render(); toast("试卷已生成");
        };
      }
    });
  }

  function openPaperPreview(p){
    const qs = (p.qids||[]).map(id=>state.question.find(q=>String(q.id)===String(id))).filter(Boolean);
    const body = `<div class="paper-doc">
      <h3>${esc(p.title)}</h3>
      <div class="pmeta">班级：____________　姓名：____________　得分：__________</div>
      ${qs.map((q,i)=>`<div class="pq"><span class="qn">${i+1}.</span>${esc(q.stem||q.title)}</div>`).join("")}
      <div class="pans">【参考答案】\n${qs.map((q,i)=>`${i+1}. ${q.answer||"（略）"}`).join("\n")}</div>
    </div>`;
    openModal({
      title:"试卷预览", wide:true, body,
      foot:`<button class="btn" data-close>关闭</button>
        <button class="btn" id="ppWord">${icon("download",14)} 导出 Word</button>
        <button class="btn primary" id="ppPrint">${icon("printer",14)} 打印试卷</button>`,
      onMount(root, close){
        $("#ppWord", root).onclick = ()=>exportPaperWord(p);
        $("#ppPrint", root).onclick = ()=>printHTML(p.title, body);
      }
    });
  }

  /* 一键组卷并导出 Word（编题中心） */
  function oneClickQuestionPaper(){
    const list = filteredRecords("question");
    if(!list.length){ toast("题库暂无可组卷的题目"); return; }
    const paper = {
      id:uid(), title:`语文练习卷 · ${todayISO()}`,
      qids:list.map(q=>q.id), note:`由编题中心一键组卷，共 ${list.length} 道题`, createdAt:todayISO(),
    };
    state.papers = state.papers || [];
    state.papers.unshift(paper);
    save();
    exportPaperWord(paper);
    toast(`已自动组卷 ${list.length} 道题，Word 正在下载`);
  }
  function buildPaperDocxBlob(p){
    const qs = (p.qids||[]).map(id=>state.question.find(q=>String(q.id)===String(id))).filter(Boolean);
    const parts = [];
    parts.push(docxPara(p.title || "语文练习卷", { bold:true, size:36, align:"center", font:"黑体", before:120 }));
    parts.push(docxPara("班级：____________　姓名：____________　学号：________　得分：________", { size:21, align:"center" }));
    parts.push(docxPara(" ", { size:18 }));
    qs.forEach((q,i)=>{
      const stemLines = String(q.stem||q.title||"").split(/\r?\n/);
      parts.push(docxPara(`${i+1}. ${stemLines[0]||""}`, { size:24, before:60 }));
      stemLines.slice(1).forEach(line=>parts.push(docxPara(line, { size:24, indent:420 })));
    });
    parts.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    parts.push(docxPara("参考答案与评分要点", { bold:true, size:30, align:"center", font:"黑体", before:120 }));
    qs.forEach((q,i)=>{
      const ansLines = String(q.answer||"").split(/\r?\n/).filter(x=>x.trim());
      if(!ansLines.length){ parts.push(docxPara(`${i+1}. （略）`, { size:22 })); return; }
      ansLines.forEach((line,j)=>parts.push(docxPara(j===0?`${i+1}. ${line}`:line, { size:22 })));
    });
    const documentXml = `${XML_HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${parts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="680" w:footer="680" w:gutter="0"/><w:cols w:space="425" w:num="1"/></w:sectPr></w:body></w:document>`;
    const contentTypes = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
    const rootRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
    const docRels = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const stylesXml = `${XML_HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;
    return zipStore([
      { name:"[Content_Types].xml", data:contentTypes },
      { name:"_rels/.rels", data:rootRels },
      { name:"word/document.xml", data:documentXml },
      { name:"word/_rels/document.xml.rels", data:docRels },
      { name:"word/styles.xml", data:stylesXml },
    ]);
  }
  function exportPaperWord(p){
    downloadBlob(buildPaperDocxBlob(p), safeFile(p.title || "语文练习卷") + ".docx");
  }

  /* ============================================================
     阅读与写作记录
     ============================================================ */
  function renderRecordsPage(){
    const tab = ui.recTab || "read";
    const isRead = tab === "read";
    const arr = isRead ? (state.readLogs||[]) : (state.writeLogs||[]);
    const q = (ui.q[isRead?"readLogs":"writeLogs"] || "").trim().toLowerCase();
    const list = arr.filter(r=>!q || [r.student,r.title,r.note].join(" ").toLowerCase().includes(q));

    const readStats = [
      simpleStat("book-open","var(--module-2)","阅读记录", (state.readLogs||[]).length, "条"),
      simpleStat("clock","var(--module-3)","累计时长", (state.readLogs||[]).reduce((s,r)=>s+num(r.minutes),0), "分钟"),
      simpleStat("pen","var(--module-4)","写作记录", (state.writeLogs||[]).length, "条"),
      simpleStat("chart","var(--module-1)","写作平均分", (()=>{ const a=(state.writeLogs||[]).filter(r=>r.score!=null).map(r=>num(r.score)); return a.length?avg(a).toFixed(1):"—"; })(), ""),
    ].join("");

    const rows = list.map(r=>{
      if(isRead){
        return `<tr>
          <td><b>${esc(r.student||"—")}</b></td>
          <td>${esc(r.title||"")}</td>
          <td><span class="tag">${esc(r.type||"单篇")}</span></td>
          <td class="num">${esc(r.date||"")}</td>
          <td class="num">${esc(r.minutes||0)} 分钟</td>
          <td style="min-width:120px"><div class="bar"><i style="width:${clamp(num(r.progress),0,100)}%"></i></div></td>
          <td class="muted" style="font-size:12px">${esc(r.note||"")}</td>
          <td style="text-align:right">
            <button class="icon-btn" data-log-edit="${r.id}" title="编辑">${icon("edit",15)}</button>
            <button class="icon-btn" data-log-del="${r.id}" title="删除">${icon("trash",15)}</button></td>
        </tr>`;
      }
      return `<tr>
        <td><b>${esc(r.student||"—")}</b></td>
        <td>${esc(r.title||"")}</td>
        <td><span class="tag">${esc(r.genre||"")}</span></td>
        <td class="num">${esc(r.words||0)} 字</td>
        <td class="num">${r.score==null?"—":esc(r.score)}</td>
        <td class="num">${esc(r.date||"")}</td>
        <td class="muted" style="font-size:12px">${esc(r.note||"")}</td>
        <td style="text-align:right">
          <button class="icon-btn" data-log-edit="${r.id}" title="编辑">${icon("edit",15)}</button>
          <button class="icon-btn" data-log-del="${r.id}" title="删除">${icon("trash",15)}</button></td>
      </tr>`;
    }).join("") || `<tr><td colspan="8"><div class="empty" style="padding:30px 0"><b>还没有记录</b>点击右上角添加</div></td></tr>`;

    const head = isRead
      ? `<tr><th>学生</th><th>阅读书目</th><th>类型</th><th>日期</th><th>时长</th><th>进度</th><th>备注</th><th></th></tr>`
      : `<tr><th>学生</th><th>写作题目</th><th>文体</th><th>字数</th><th>得分</th><th>日期</th><th>备注</th><th></th></tr>`;

    $("#view").innerHTML = `
      <div class="grid g4">${readStats}</div>
      <div class="card mt20">
        <div class="tabs">
          <button class="tab ${isRead?"on":""}" data-rec-tab="read">阅读记录</button>
          <button class="tab ${!isRead?"on":""}" data-rec-tab="write">写作记录</button>
        </div>
        <div class="toolbar">
          <div class="search">${icon("search",16)}<input id="logQ" placeholder="搜索学生、书目或题目…" value="${esc(ui.q[isRead?"readLogs":"writeLogs"]||"")}"></div>
          <div class="spacer"></div>
          <button class="btn primary" id="logAdd">${icon("plus",15)} 添加${isRead?"阅读":"写作"}记录</button>
        </div>
        <table class="tbl"><thead>${head}</thead><tbody>${rows}</tbody></table>
      </div>`;

    $$("[data-rec-tab]").forEach(b=>b.onclick=()=>{ ui.recTab = b.dataset.recTab; renderRecordsPage(); });
    $("#logQ").addEventListener("input", e=>{
      const key = ui.recTab==="write"?"writeLogs":"readLogs";
      ui.q[key] = e.target.value;
      const pos = e.target.selectionStart;
      renderRecordsPage();
      const el = $("#logQ"); if(el){ el.focus(); el.setSelectionRange(pos,pos); }
    });
    $("#logAdd").onclick = ()=>(ui.recTab==="write"?openWriteLogModal(null):openReadLogModal(null));
    $$("[data-log-edit]").forEach(b=>b.onclick=()=>{
      if(ui.recTab==="write") openWriteLogModal(Number(b.dataset.logEdit));
      else openReadLogModal(Number(b.dataset.logEdit));
    });
    $$("[data-log-del]").forEach(b=>b.onclick=()=>{
      const key = ui.recTab==="write"?"writeLogs":"readLogs";
      const r = state[key].find(x=>x.id===Number(b.dataset.logDel)); if(!r) return;
      confirmDialog(`确定删除「${r.student} · ${r.title}」这条记录吗？可在回收站恢复。`, ()=>{
        pushTrash(key, `${r.student} · ${r.title}`, r);
        state[key] = state[key].filter(x=>x.id!==r.id);
        save(); render(); toast("已移入回收站");
      });
    });
  }

  function openReadLogModal(id){
    const r = id ? state.readLogs.find(x=>x.id===id) : null;
    openModal({
      title: r ? "编辑阅读记录" : "添加阅读记录",
      body:`<div class="form-grid">
        <div class="field"><label>学生姓名</label><input id="rlStu" value="${esc(r?r.student:"")}" placeholder="学生姓名"></div>
        <div class="field"><label>日期</label><input type="date" id="rlDate" value="${esc(r?r.date:todayISO())}"></div>
        <div class="field"><label>阅读书目</label><input id="rlTitle" value="${esc(r?r.title:"")}" placeholder="《朝花夕拾》"></div>
        <div class="field"><label>类型</label><select id="rlType">
          ${["单篇","整本书","课外","古诗文"].map(t=>`<option ${r&&r.type===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>阅读时长（分钟）</label><input type="number" id="rlMin" value="${esc(r?r.minutes:30)}"></div>
        <div class="field"><label>阅读进度（%）</label><input type="number" id="rlProg" min="0" max="100" value="${esc(r?r.progress:100)}"></div>
        <div class="field full"><label>记录 / 批注</label><textarea id="rlNote" placeholder="阅读感受、批注要点…">${esc(r?r.note:"")}</textarea></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = ()=>{
          const student = $("#rlStu", root).value.trim();
          const title = $("#rlTitle", root).value.trim();
          if(!student || !title){ toast("请填写学生姓名与阅读书目"); return; }
          const data = { student, title, date:$("#rlDate", root).value,
            type:$("#rlType", root).value, minutes:pn($("#rlMin", root).value),
            progress:clamp(num($("#rlProg", root).value),0,100), note:$("#rlNote", root).value.trim() };
          if(r) Object.assign(r, data);
          else { state.readLogs = state.readLogs || []; state.readLogs.unshift(Object.assign({ id:uid() }, data)); }
          save(); close(); render(); toast("阅读记录已保存");
        };
      }
    });
  }

  function openWriteLogModal(id){
    const r = id ? state.writeLogs.find(x=>x.id===id) : null;
    openModal({
      title: r ? "编辑写作记录" : "添加写作记录",
      body:`<div class="form-grid">
        <div class="field"><label>学生姓名</label><input id="wlStu" value="${esc(r?r.student:"")}" placeholder="学生姓名"></div>
        <div class="field"><label>日期</label><input type="date" id="wlDate" value="${esc(r?r.date:todayISO())}"></div>
        <div class="field"><label>写作题目</label><input id="wlTitle" value="${esc(r?r.title:"")}" placeholder="校园的秋天"></div>
        <div class="field"><label>文体</label><select id="wlGenre">
          ${["记叙文","议论文","说明文","散文","诗歌","其他"].map(t=>`<option ${r&&r.genre===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="field"><label>字数</label><input type="number" id="wlWords" value="${esc(r?r.words:600)}"></div>
        <div class="field"><label>得分（满分 50）</label><input type="number" id="wlScore" min="0" max="50" value="${r&&r.score!=null?r.score:""}"></div>
        <div class="field full"><label>评语 / 记录</label><textarea id="wlNote" placeholder="亮点、建议…">${esc(r?r.note:"")}</textarea></div>
      </div>`,
      onMount(root, close){
        $("#mSave", root).onclick = ()=>{
          const student = $("#wlStu", root).value.trim();
          const title = $("#wlTitle", root).value.trim();
          if(!student || !title){ toast("请填写学生姓名与写作题目"); return; }
          const data = { student, title, date:$("#wlDate", root).value, genre:$("#wlGenre", root).value,
            words:pn($("#wlWords", root).value), score:pn($("#wlScore", root).value), note:$("#wlNote", root).value.trim() };
          if(r) Object.assign(r, data);
          else { state.writeLogs = state.writeLogs || []; state.writeLogs.unshift(Object.assign({ id:uid() }, data)); }
          save(); close(); render(); toast("写作记录已保存");
        };
      }
    });
  }

  /* ============================================================
     AI 助手（本地模板生成）
     ============================================================ */
  const AI_SCENES = [
    ["lesson","备课方案","filetext"], ["text","文本解读","book-open"],
    ["quiz","题目生成","sparkles"], ["comment","作文评语","pen"], ["family","家校沟通","chat"],
  ];
  function aiFields(scene){
    const v = (ui.aiVals && ui.aiVals[scene]) || {};
    const f = (k,label,ph,full)=>`<div class="field${full?" full":""}"><label>${label}</label>
      <input data-ai-key="${k}" value="${esc(v[k]||"")}" placeholder="${esc(ph||"")}"></div>`;
    if(scene==="lesson") return f("topic","课题 / 单元","《春》或第一单元") + f("unit","所属单元","第一单元")
      + f("hours","课时数","2") + f("focus","教学重点","朗读与语言品析", true);
    if(scene==="text") return f("title","篇目","《济南的冬天》") + f("author","作者","老舍")
      + f("point","关注点","景物描写 / 情感表达", true);
    if(scene==="quiz") return f("point","知识点","比喻与拟人") + f("qtype","题型","选择题")
      + f("count","数量","3") + f("level","难度","易 / 中 / 难");
    if(scene==="comment") return f("student","学生姓名","陈佳乐") + f("title","作文题目","校园的秋天")
      + f("genre","文体","记叙文") + f("good","亮点","细节生动", true);
    return f("student","学生姓名","陈佳乐") + f("reason","沟通事由","近期作业完成情况")
      + f("tone","语气","温和 / 正式") + f("more","补充说明","希望家长配合…", true);
  }
  function aiGenerate(scene, v){
    const p = state.profile;
    if(scene==="lesson"){
      return `【备课方案】${v.topic||"（课题）"}\n授课教师：${p.name}　班级：${(p.classes||[]).join("、")}　课时：${v.hours||"2"} 课时\n所属单元：${v.unit||"—"}\n\n一、教材与学情分析\n1. 本文是本单元的重要篇目，语言富有表现力，适合作为朗读与语言品析的训练材料。\n2. 学生已具备一定的圈点批注能力，但对情感与写法之间的关联把握不足。\n\n二、教学目标\n1. 语言建构与运用：积累重点词语，品味富有表现力的语句。\n2. 思维发展与提升：梳理文章脉络，把握景物或事件的组织方式。\n3. 审美鉴赏与创造：感受文本情感，尝试迁移到片段写作。\n4. 文化传承与理解：联系生活体验，形成自己的阅读感受。\n\n三、教学重难点\n重点：${v.focus||"朗读指导与语言品析"}。\n难点：由语言走向情感，理解写法与情感之间的关系。\n\n四、教学过程（${v.hours||"2"} 课时）\n第一课时\n环节一 情境导入（5 分钟）：由生活情境或图片、音频导入，激发阅读期待。\n环节二 初读感知（12 分钟）：自由朗读，圈画关键语句，概括主要内容。\n环节三 精读品析（20 分钟）：小组合作，从用词、修辞、句式角度赏析重点段落。\n环节四 小结与作业（8 分钟）：归纳方法，布置朗读与批注作业。\n第二课时\n环节一 复习导入：回顾上节课的赏析角度。\n环节二 迁移运用：仿写片段，运用本课学到的写法。\n环节三 展示评价：依据量表互评，教师点评提升。\n\n五、板书设计\n${v.topic||"课题"}\n写了什么 → 怎么写（用词·修辞·句式）→ 为什么这样写（情感）\n\n六、作业设计\n1. 基础：积累本课重点字词，完成朗读录音。\n2. 提升：仿写一个片段，不少于 200 字，运用至少一种修辞。\n3. 拓展：推荐同主题文章一篇，做读书笔记。`;
    }
    if(scene==="text"){
      return `【文本解读】${v.title||"（篇目）"}　作者：${v.author||"—"}\n\n一、结构脉络\n1. 开篇：交代背景或总写对象，奠定情感基调。\n2. 主体：分层展开，围绕${v.point||"核心描写"}组织材料，层次清晰。\n3. 结尾：收束全文，点明主旨或升华情感，与开头形成呼应。\n\n二、语言特色\n1. 用词准确生动，动词与形容词富有表现力。\n2. 善用比喻、拟人等修辞，使描写具体可感。\n3. 句式长短结合，节奏张弛有度。\n\n三、主旨情感\n作者借${v.point||"景物与事件"}表达对生活、自然或亲情的体悟，情感真挚而含蓄。\n\n四、教学价值\n1. 可作为朗读训练与语言品析的范例。\n2. 可提炼写景或写人的方法，用于片段写作指导。\n3. 可引导学生联系生活，形成个性化的阅读体验。\n\n五、教学建议\n围绕“写了什么—怎么写—为什么这样写”三个层次设计问题链，避免逐句讲解，把时间留给学生的朗读与批注。`;
    }
    if(scene==="quiz"){
      const n = clamp(pn(v.count)||3, 1, 10);
      let out = `【题目生成】知识点：${v.point||"（知识点）"}　题型：${v.qtype||"选择题"}　难度：${v.level||"中"}\n\n`;
      for(let i=1;i<=n;i++){
        out += `${i}. 下列对${v.point||"本文"}的理解或分析，正确/不正确的一项是（　）\n`;
        out += `A. 选项一：围绕${v.point||"知识点"}设置，表述准确。\n`;
        out += `B. 选项二：设置常见易错点，干扰项与原文有细微差别。\n`;
        out += `C. 选项三：结合语境分析，考查迁移运用。\n`;
        out += `D. 选项四：以偏概全或混淆概念，作为答案项。\n`;
        out += `参考答案：D\n解析：结合原文与${v.point||"知识点"}，D 项表述与文本不符。\n\n`;
      }
      out += `命题说明：以上为模板化初稿，请结合具体文本替换题干与选项，并核对答案。`;
      return out;
    }
    if(scene==="comment"){
      return `【作文评语】${v.student||"（学生）"}《${v.title||"（题目）"}》\n\n${v.student||"同学"}：\n本文以${v.genre||"记叙文"}的形式，围绕${v.title||"题目"}展开。${v.good?`亮点在于${v.good}，读来具体可感。`:"选材贴近生活，情感真挚。"}\n\n亮点：\n1. 选材真实，能从生活中发现写作素材。\n2. 有一定的细节描写，画面感较强。\n\n建议：\n1. 结构上可再分层，让叙事节奏更从容。\n2. 注意人物心理变化的描写，使情感更饱满。\n3. 结尾可回扣题目，做到首尾呼应。\n\n评分参考：45/50\n（本评语由本地模板生成，请结合学生实际修改后使用。）`;
    }
    return `【家校沟通稿】\n${v.student||"（学生）"}家长：\n\n您好！我是${p.name}老师，任教${p.subject||"语文"}。今天想就${v.reason||"孩子近期的学习情况"}与您沟通。\n\n一、近期表现\n孩子在课堂上有一定的参与意识，能按时完成部分学习任务。\n\n二、需要关注\n1. 作业完成的质量与订正习惯还需加强。\n2. 建议每天安排 15—20 分钟课外阅读，并做简单摘抄。\n\n三、家校配合\n1. 请您协助督促孩子按时完成作业并检查订正。\n2. 如有疑问，欢迎随时与我联系，我们一起帮助孩子进步。\n\n${v.more||""}\n\n感谢您的支持与配合！\n${p.name}　${new Date().toLocaleDateString("zh-CN")}\n（本沟通稿由本地模板生成，请结合实际情况调整语气与内容。）`;
  }
  function renderAI(){
    const scene = ui.aiScene || "lesson";
    const title = (AI_SCENES.find(s=>s[0]===scene)||AI_SCENES[0])[1];
    const scenes = AI_SCENES.map(([k,label,ic])=>`
      <button class="ai-scene ${k===scene?"on":""}" data-ai-scene="${k}">${icon(ic,17)} ${label}</button>`).join("");
    $("#view").innerHTML = `
      <div class="ai-layout">
        <div class="ai-scenes">${scenes}
          <p class="form-tip" style="margin-top:8px">本地模板生成，无需联网。生成后请结合班级实际修改。</p>
        </div>
        <div class="card">
          <div class="card-head"><span class="ico" style="color:var(--accent)">${icon("chat",16)}</span>
            <h3>${esc(title)}</h3><span class="hint">填写要点后生成初稿</span></div>
          <div class="form-grid">${aiFields(scene)}</div>
          <div class="quick" style="margin-top:14px">
            <button class="btn primary" id="aiGen">${icon("sparkles",15)} 生成初稿</button>
            <button class="btn" id="aiCopy">${icon("filetext",14)} 复制结果</button>
            <button class="btn ghost" id="aiClear">清空</button>
          </div>
          <div class="section-title" style="margin:18px 0 8px"><h3 style="font-size:14px">生成结果</h3></div>
          <div class="ai-out" id="aiOut">${esc(ui.aiOut || "点击「生成初稿」，将按本地模板输出一份可继续编辑的初稿。")}</div>
        </div>
      </div>`;
    $$("[data-ai-scene]").forEach(b=>b.onclick=()=>{ ui.aiScene = b.dataset.aiScene; ui.aiOut = ""; renderAI(); });
    $("#aiGen").onclick = ()=>{
      const vals = {};
      $$("[data-ai-key]").forEach(el=>vals[el.dataset.aiKey] = el.value.trim());
      ui.aiVals = ui.aiVals || {};
      ui.aiVals[scene] = vals;
      ui.aiOut = aiGenerate(scene, vals);
      renderAI();
    };
    $("#aiCopy").onclick = ()=>copyText(ui.aiOut || "");
    $("#aiClear").onclick = ()=>{ ui.aiOut = ""; ui.aiVals = ui.aiVals || {}; ui.aiVals[scene] = {}; renderAI(); };
  }

  /* ============================================================
     回收站
     ============================================================ */
  const TRASH_LABELS = {
    resources:"资源", homework:"作业", composition:"作文", papers:"试卷",
    readLogs:"阅读记录", writeLogs:"写作记录", comments:"评语", question:"题目", textbook:"教材",
  };
  function renderTrash(){
    const list = state.trash || [];
    const rows = list.map(t=>`
      <div class="trash-row">
        <span class="tag accent">${esc(TRASH_LABELS[t.type]||t.type)}</span>
        <b>${esc(t.label||"（未命名）")}</b>
        <span class="muted" style="font-size:11.5px">${esc(new Date(t.deletedAt).toLocaleString("zh-CN"))}</span>
        <button class="btn sm" data-trs-restore="${t.id}">${icon("restore",13)} 恢复</button>
        <button class="icon-btn" data-trs-del="${t.id}" title="彻底删除">${icon("trash",15)}</button>
      </div>`).join("") || `<div class="empty"><div class="ei">${icon("trash",24)}</div><b>回收站是空的</b>删除的资源、作业、作文等会先放在这里</div>`;

    $("#view").innerHTML = `
      <div class="toolbar">
        <span class="hint" style="font-size:12.5px;color:var(--text-tertiary)">共 ${list.length} 条记录，恢复后将回到原来的模块。</span>
        <div class="spacer"></div>
        ${list.length?`<button class="btn danger" id="trsClear">${icon("trash",14)} 清空回收站</button>`:""}
      </div>
      <div class="card">${rows}</div>`;

    $$("[data-trs-restore]").forEach(b=>b.onclick=()=>{
      const t = (state.trash||[]).find(x=>String(x.id)===String(b.dataset.trsRestore)); if(!t) return;
      if(t.type==="textbook"){
        const u = (state.textbook||[]).find(x=>x.unit==="已删除课目");
        if(u) u.lessons.push(t.data); else state.textbook.push({ id:uid(), unit:"已删除课目", theme:"恢复的课目", lessons:[t.data] });
      }else if(Array.isArray(state[t.type])){
        state[t.type].unshift(t.data);
      }else{
        toast("该类型暂不支持恢复"); return;
      }
      state.trash = state.trash.filter(x=>String(x.id)!==String(t.id));
      save(); render(); toast("已恢复");
    });
    $$("[data-trs-del]").forEach(b=>b.onclick=()=>{
      state.trash = state.trash.filter(x=>String(x.id)!==String(b.dataset.trsDel));
      save(); render(); toast("已彻底删除");
    });
    const clr = $("#trsClear");
    if(clr) clr.onclick = ()=>confirmDialog("确定清空回收站吗？清空后无法恢复。", ()=>{
      state.trash = []; save(); render(); toast("回收站已清空");
    });
  }

  /* ============================================================
     全局搜索
     ============================================================ */
  function searchIndex(){
    const out = [];
    const add = (type, view, title, sub)=>out.push({ type, view, title, sub });
    (state.todos||[]).forEach(t=>add("待办", "home", t.text, t.note||""));
    (state.design||[]).forEach(d=>add("教案", "design", d.title, d.unit||""));
    (state.courseware||[]).forEach(c=>add("课件", "courseware", c.title, c.related||""));
    (state.homework||[]).forEach(h=>add("作业", "homework", h.title, h.status||""));
    (state.composition||[]).forEach(c=>add("作文", "composition", (c.student||"")+"《"+(c.title||"")+"》", c.status||""));
    (state.question||[]).forEach(q=>add("题目", "question", q.title, q.point||""));
    (state.reading||[]).forEach(r=>add("阅读篇目", "reading", r.title, r.author||""));
    (state.classics||[]).forEach(c=>add("名著", "classics", c.title, c.author||""));
    (state.exams||[]).forEach(e=>add("考试", "scores", e.name, e.date||""));
    (state.resources||[]).forEach(r=>add("资源", "resources", r.name, r.category||""));
    (state.textbook||[]).forEach(u=>(u.lessons||[]).forEach(l=>add("教材", "textbook", l.title, u.unit)));
    (state.classes||[]).forEach(c=>(c.students||[]).forEach(s=>add("学生", "classes", s.name, c.name)));
    (state.readLogs||[]).forEach(r=>add("阅读记录", "records", `${r.student} · ${r.title}`, r.type||""));
    (state.writeLogs||[]).forEach(r=>add("写作记录", "records", `${r.student} · ${r.title}`, r.genre||""));
    (state.papers||[]).forEach(p=>add("试卷", "papers", p.title, p.note||""));
    (state.comments||[]).forEach(c=>add("评语", "ai", c.text, c.scene||""));
    return out;
  }
  function openGlobalSearch(){
    const m = openModal({
      title:"全局搜索", wide:true,
      body:`<div class="search" style="display:flex;align-items:center;gap:8px;background:var(--surface-card);border:1px solid var(--border-input);border-radius:12px;padding:10px 14px">
          ${icon("search",17)}<input id="gsInput" placeholder="搜索教案、作业、资源、学生、成绩…" style="border:none;outline:none;background:none;flex:1;font-size:14px"></div>
        <div id="gsRes" style="margin-top:12px;min-height:120px"></div>`,
      foot:`<button class="btn" data-close>关闭</button>`,
      onMount(root, close){
        const input = $("#gsInput", root), res = $("#gsRes", root);
        const idx = searchIndex();
        const draw = ()=>{
          const q = input.value.trim().toLowerCase();
          if(!q){ res.innerHTML = `<div class="muted" style="font-size:12.5px;padding:14px 4px">输入关键词开始搜索，支持教案、作业、资源、学生、成绩等。</div>`; return; }
          const hits = idx.filter(it=>(it.title+" "+it.sub).toLowerCase().includes(q)).slice(0, 40);
          res.innerHTML = hits.length ? hits.map(h=>`
            <div class="rrow click-row" data-gs-go="${h.view}">
              <span class="tag accent">${esc(h.type)}</span>
              <b style="font-weight:600">${esc(h.title)}</b>
              <span class="rs" style="font-size:12px;font-weight:600;color:var(--text-tertiary)">${esc(h.sub||"")}</span>
            </div>`).join("") : `<div class="muted" style="font-size:12.5px;padding:14px 4px">没有找到与「${esc(input.value.trim())}」相关的内容。</div>`;
          $$("[data-gs-go]", res).forEach(el=>el.onclick=()=>{
            close(); state.view = el.dataset.gsGo; save(); render();
          });
        };
        input.addEventListener("input", draw);
        input.focus();
        draw();
      }
    });
    return m;
  }

  /* ---------------- 登录 ---------------- */
  function renderLogin(){
    const a = state.auth || {};
    document.title = "登录 · 语文教师个人工作台";
    $("#view").innerHTML = `
      <div class="login-wrap">
        <form class="login-card" id="loginForm">
          <div class="login-brand">
            <div class="ava">${esc((a.username||"语").slice(0,1))}</div>
            <div><b>语文教师个人工作台</b><span>教学 · 阅读 · 成长</span></div>
          </div>
          <h2>欢迎回来</h2>
          <p class="login-sub">登录后继续今天的教学工作</p>
          <div class="field"><label>账号</label>
            <input id="lgUser" value="${esc(a.username||"")}" autocomplete="username" placeholder="教师姓名"></div>
          <div class="field"><label>密码</label>
            <input id="lgPass" type="password" placeholder="请输入密码" autocomplete="current-password"></div>
          <div class="login-err" id="lgErr"></div>
          <button class="btn primary login-btn" type="submit">登录工作台</button>
          <p class="login-tip">初始账号：${esc(a.username||"黄思雨")}　初始密码：${esc(a.password||"123456")}<br>全部数据仅保存在本机浏览器，不会上传</p>
        </form>
      </div>`;
    $("#loginForm").onsubmit = e => {
      e.preventDefault();
      const u = $("#lgUser").value.trim(), p = $("#lgPass").value;
      if(u !== state.auth.username || p !== state.auth.password){
        $("#lgErr").textContent = "账号或密码不正确，请重新输入";
        return;
      }
      state.auth.loggedIn = true; save(); render(); toast("登录成功，欢迎回来");
    };
    $("#lgUser").focus();
  }

  /* ---------------- 总渲染 ---------------- */
  function render(){
    if(!state.auth || !state.auth.loggedIn){
      document.body.classList.add("auth-gate");
      $("#sidebar").innerHTML = "";
      $("#topbar").innerHTML = "";
      renderLogin();
      return;
    }
    document.body.classList.remove("auth-gate");
    document.title = "语文教师个人工作台";
    renderSidebar();
    renderHeader();
    const v = state.view;
    if(v==="home") renderHome();
    else if(v==="prep") renderPrep();
    else if(v==="designer") renderDesigner();
    else if(v==="analytics") renderAnalytics();
    else if(v==="scores") renderScores();
    else if(v==="resources") renderResources();
    else if(v==="textbook") renderTextbook();
    else if(v==="classes") renderClasses();
    else if(v==="records") renderRecordsPage();
    else if(v==="ai") renderAI();
    else if(v==="trash") renderTrash();
    else if(v==="profile") renderProfile();
    else if(v==="papers") renderPapers();
    else if(v==="homework") renderHomework();
    else if(v==="composition") renderComposition();
    else if(MODULES[v]) renderRecords(v);
    else renderHome();
    window.scrollTo({ top:0 });
  }

  /* ---------------- 启动 ---------------- */
  state = loadState();
  migrateRoster();
  document.addEventListener("keydown", e => {
    if(e.key==="Escape" && $("#modalRoot").innerHTML) $("#modalRoot").innerHTML="";
    if((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase()==="k"){
      if(state.auth && state.auth.loggedIn){ e.preventDefault(); openGlobalSearch(); }
    }
  });
  render();
})();
