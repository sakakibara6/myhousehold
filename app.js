const STORAGE_KEY = "myhousehold_v1";
const DEFAULT_CATEGORIES = [
  {id:"food",name:"食費"},{id:"daily",name:"日用品"},
  {id:"transport",name:"交通費"},{id:"hobby",name:"趣味・娯楽"},
  {id:"eatingout",name:"外食"},{id:"fixed",name:"固定費"},
  {id:"medical",name:"医療費"},{id:"other",name:"その他"}
];
const $ = (id) => document.getElementById(id);
let state = loadState();
let selectedCategoryId = state.categories[0]?.id || null;
let editingCategoryId = null;

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.expenses)) {
      parsed.categories.forEach(c=>delete c.icon);
      return parsed;
    }
  } catch (e) {}
  return {categories:DEFAULT_CATEGORIES, expenses:[]};
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); renderAll(); }
function yen(value) { return "¥" + Number(value || 0).toLocaleString("ja-JP"); }
function dateKey(date = new Date()) {
  const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,"0"), d=String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
function categoryFor(id) { return state.categories.find(c=>c.id===id) || {name:"未分類"}; }

function showView(view) {
  ["entry","history","categories"].forEach(name => {
    $(`${name}View`).classList.toggle("hidden", name !== view);
    document.querySelector(`[data-view="${name}"]`).classList.toggle("active", name === view);
  });
  if (view === "entry") setTimeout(()=>$("amount").focus(), 80);
}
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>showView(btn.dataset.view)));
$("manageCategories").addEventListener("click",()=>showView("categories"));

function renderPicker() {
  const picker=$("categoryPicker");
  picker.innerHTML="";
  if (!state.categories.length) {
    picker.innerHTML='<p class="empty">カテゴリがありません。カテゴリ設定から追加してください。</p>';
    selectedCategoryId=null; return;
  }
  if (!state.categories.some(c=>c.id===selectedCategoryId)) selectedCategoryId=state.categories[0].id;
  state.categories.forEach(c=>{
    const btn=document.createElement("button");
    btn.type="button"; btn.className="category-choice"+(c.id===selectedCategoryId?" selected":"");
    btn.textContent=c.name;
    btn.addEventListener("click",()=>{selectedCategoryId=c.id;renderPicker();});
    picker.appendChild(btn);
  });
}
function renderSummary() {
  const now=new Date(), month=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0"), today=dateKey();
  const monthly=state.expenses.filter(e=>e.date.startsWith(month)).reduce((s,e)=>s+e.amount,0);
  const daily=state.expenses.filter(e=>e.date===today).reduce((s,e)=>s+e.amount,0);
  $("monthTotal").textContent=yen(monthly); $("todayTotal").textContent=yen(daily);
  $("monthLabel").textContent=`${now.getFullYear()}年${now.getMonth()+1}月`;
  $("todayLabel").textContent=`${now.getMonth()+1}月${now.getDate()}日`;
}
function renderHistory() {
  const list=$("historyList"); list.innerHTML="";
  const expenses=[...state.expenses].sort((a,b)=>b.createdAt-a.createdAt);
  if (!expenses.length) { list.innerHTML='<div class="empty">まだ支出がありません。最初の支出を記録しましょう。</div>'; return; }
  expenses.forEach(e=>{
    const c=categoryFor(e.categoryId), row=document.createElement("div");
    row.className="history-item";
    const date=new Date(e.createdAt);
    row.innerHTML=`<div class="item-main"><strong>${escapeHtml(c.name)}</strong><small>${escapeHtml(e.date)} ${date.toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})}${e.memo?" ・ "+escapeHtml(e.memo):""}</small></div><div class="item-amount">${yen(e.amount)}</div>`;
    list.appendChild(row);
  });
}
function renderCategories() {
  const list=$("categoryList"); list.innerHTML="";
  if (!state.categories.length) list.innerHTML='<div class="empty">カテゴリがありません。上から追加してください。</div>';
  state.categories.forEach(c=>{
    const row=document.createElement("div"); row.className="setting-item";
    row.innerHTML=`<div class="item-main"><strong>${escapeHtml(c.name)}</strong></div><div class="setting-actions"><button class="small-button" data-edit="${c.id}">編集</button><button class="small-button delete" data-delete="${c.id}">削除</button></div>`;
    list.appendChild(row);
  });
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>startEdit(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteCategory(b.dataset.delete)));
}
function renderAll() { renderSummary(); renderPicker(); renderHistory(); renderCategories(); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

$("saveExpense").addEventListener("click",()=>{
  const amount=Math.floor(Number($("amount").value));
  if (!Number.isFinite(amount)||amount<=0) { $("entryMessage").textContent="金額を1円以上で入力してください。"; return; }
  if (!selectedCategoryId || !state.categories.some(c=>c.id===selectedCategoryId)) { $("entryMessage").textContent="カテゴリを選択してください。"; return; }
  state.expenses.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),amount,categoryId:selectedCategoryId,memo:$("memo").value.trim(),date:dateKey(),createdAt:Date.now()});
  persist(); $("amount").value=""; $("memo").value=""; $("entryMessage").textContent="保存しました。";
  $("amount").focus();
});
$("amount").addEventListener("keydown",e=>{if(e.key==="Enter")$("saveExpense").click();});

function resetCategoryForm() {
  editingCategoryId=null; $("categoryName").value="";
  $("categorySubmit").textContent="カテゴリを追加"; $("cancelEdit").classList.add("hidden");
}
function startEdit(id) {
  const c=state.categories.find(x=>x.id===id); if(!c)return;
  editingCategoryId=id; $("categoryName").value=c.name;
  $("categorySubmit").textContent="変更を保存"; $("cancelEdit").classList.remove("hidden");
  $("categoryName").focus(); window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});
}
$("cancelEdit").addEventListener("click",resetCategoryForm);
$("categoryForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("categoryName").value.trim();
  if(!name)return;
  const duplicate=state.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()&&c.id!==editingCategoryId);
  if(duplicate){alert("同じ名前のカテゴリがすでにあります。");return;}
  if(editingCategoryId){
    const c=state.categories.find(x=>x.id===editingCategoryId);
    if(c){c.name=name;delete c.icon;}
  } else {
    const id=crypto.randomUUID?crypto.randomUUID():"cat-"+Date.now();
    state.categories.push({id,name}); selectedCategoryId=id;
  }
  resetCategoryForm(); persist();
});
function deleteCategory(id) {
  const c=state.categories.find(x=>x.id===id); if(!c)return;
  if(!confirm(`「${c.name}」を削除しますか？\\n過去の支出記録は残り、未分類として表示されます。`))return;
  state.categories=state.categories.filter(x=>x.id!==id);
  if(selectedCategoryId===id)selectedCategoryId=state.categories[0]?.id||null;
  if(editingCategoryId===id)resetCategoryForm();
  persist();
}
function downloadFile(content, type, filename) {
  const blob=new Blob([content],{type});
  const url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csvCell(value) {
  let text=String(value ?? "");
  // Excelで開いた際の数式としての誤認を防ぐ
  if (/^[\s]*[=+@\-]/.test(text)) text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
$("exportBtn").addEventListener("click",()=>{
  const rows=[["日付","カテゴリ","金額","メモ"]];
  const expenses=[...state.expenses].sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0));
  expenses.forEach(e=>rows.push([e.date||"",categoryFor(e.categoryId).name,Number(e.amount)||0,e.memo||""]));
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  downloadFile(csv,"text/csv;charset=utf-8","myhousehold-支出履歴-"+dateKey()+".csv");
});
$("exportJsonBtn").addEventListener("click",()=>{
  downloadFile(JSON.stringify(state,null,2),"application/json;charset=utf-8","myhousehold-backup.json");
});
$("clearBtn").addEventListener("click",()=>{
  if(!confirm("支出履歴とカテゴリ設定を初期化します。この操作は取り消せません。"))return;
  state={categories:DEFAULT_CATEGORIES.map(c=>({...c})),expenses:[]};selectedCategoryId=state.categories[0].id;resetCategoryForm();persist();
});
renderAll();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
}
