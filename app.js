(()=> {
"use strict";
const $=id=>document.getElementById(id), Core=window.SalaryCore;
const STORAGE="salaireAmbulancierDataV1";
const defaultData=()=>({days:[],weekSettings:{},settings:{...Core.DEFAULTS},slip:{},cycle:{weeks:4,start:""}});
let data;
try{data=JSON.parse(localStorage.getItem(STORAGE))||defaultData()}catch{data=defaultData()}
if(!Array.isArray(data.days))data.days=[];
data.weekSettings=data.weekSettings||{};data.settings={...Core.DEFAULTS,...(data.settings||{})};
data.slip=data.slip||{};data.cycle=data.cycle||{weeks:4,start:""};
let editingId=null;
const money=n=>(Number(n)||0).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const val=id=>Number($(id).value)||0;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function month(){return $("homeMonth").value}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(data));render()}catch(e){alert("Stockage local indisponible ou plein. Exporte une sauvegarde JSON.")}}
function switchTab(id){document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id===id));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===id));if(id==="calendar")render();window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
function selectedDays(){return data.days.filter(d=>!month()||String(d.date||"").startsWith(month()))}
function compute(){return Core.calculate(data.days,data.weekSettings,data.settings,month())}
function dayStatus(d){return ({work:"Travail",leave:"Congé",sick:"Arrêt",rest:"Repos"})[d.status||"work"]}
function dayCard(d,actions=true){
 const date=new Date(d.date+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"2-digit",month:"short"});
 const info=d.status==="work"||!d.status?`${Number(d.tte||0).toFixed(2)} h · PLT ${d.plt||0} · P.EXT ${d.pext||0} · Garde ${d.gpj||0}`:dayStatus(d);
 return `<article class="dayitem"><div><b>${date} · ${dayStatus(d)}</b><small>${esc(info)}${d.note?" · "+esc(d.note):""}</small></div>${actions?`<div class="day-actions"><button data-edit="${esc(d.id)}">Modifier</button><button data-delete="${esc(d.id)}" aria-label="Supprimer">×</button></div>`:""}</article>`;
}
function dateKey(y,m,d){return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`}
function renderCalendar(){
 const [y,m]=month().split("-").map(Number), first=new Date(y,m-1,1), daysIn=new Date(y,m,0).getDate();
 $("calendarTitle").textContent=first.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
 const labels=["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"];
 let html=labels.map(x=>`<div class="cal-weekday">${x}</div>`).join("");
 const offset=(first.getDay()+6)%7;
 for(let i=0;i<offset;i++)html+='<div class="cal-cell cal-empty"></div>';
 for(let d=1;d<=daysIn;d++){
   const date=dateKey(y,m-1,d),entry=data.days.find(x=>x.date===date);
   const status=entry?(entry.status||"work"):"none";
   const summary=entry?(status==="work"?`${Number(entry.tte||0).toLocaleString("fr-FR")} h`:dayStatus(entry)):"";
   html+=`<button class="cal-cell ${status}" data-date="${date}"><b>${d}</b><small>${esc(summary)}</small>${entry&&status==="work"?`<small>${entry.gpj? "Garde":""}${entry.plt?" Repas":""}</small>`:""}</button>`;
 }
 $("calendarGrid").innerHTML=html;
}
function render(){
 const r=compute(),ds=selectedDays();
 $("homeNet").textContent=money(r.net);$("homeGross").textContent=money(r.gross);
 $("homeHours").textContent=r.totalHours.toFixed(2)+" h";
 $("homeOvertime").textContent=(r.ot25Hours+r.ot50Hours).toFixed(2)+" h";
 $("homeCount").textContent=ds.length+" journée"+(ds.length>1?"s":"");
 $("simGross").textContent=money(r.gross);$("simDeductions").textContent="− "+money(r.totalDeductions);
 $("simReimburse").textContent="+ "+money(r.reimbursement);$("simNet").textContent=money(r.net);
 const sorted=[...ds].sort((a,b)=>a.date.localeCompare(b.date));
 $("allDays").className="list"+(sorted.length?"":" empty");
 $("allDays").innerHTML=sorted.map(d=>dayCard(d,true)).join("")||"Aucune journée saisie pour ce mois.";
 renderCalendar();renderCycle();
 const slip=data.slip||{};
 if($("slipNet") && document.activeElement!==$("slipNet"))$("slipNet").value=slip.net??"";
 if($("slipGross") && document.activeElement!==$("slipGross"))$("slipGross").value=slip.gross??"";
 if($("slipDeductions") && document.activeElement!==$("slipDeductions"))$("slipDeductions").value=slip.deductions??"";
}
function openEditor(d,date){
 editingId=d?.id||null;$("editorTitle").textContent=editingId?"Modifier la journée":"Nouvelle journée";
 const fields={Date:"date",Status:"status",Start:"start",End:"end",Break:"break",Tte:"tte",Jf:"jf",Plt:"plt",Pext:"pext",As:"as",Gpj:"gpj",Dimfer:"dimfer",MajHjf:"majHjf",Dep12:"dep12",CpJ:"cpj",Note:"note"};
 const defaults={date:date||new Date().toISOString().slice(0,10),status:"work",start:"08:00",end:"17:00",break:30,tte:"",jf:0,plt:0,pext:0,as:0,gpj:0,dimfer:0,majHjf:0,dep12:0,cpj:0,note:""};
 Object.entries(fields).forEach(([suffix,key])=>{$("f"+suffix).value=d?.[key]??defaults[key]});
 $("dayEditor").classList.remove("hidden");$("dayEditor").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeEditor(){$("dayEditor").classList.add("hidden");editingId=null}
$("newDay").onclick=()=>openEditor();$("closeEditor").onclick=closeEditor;$("cancelDay").onclick=closeEditor;
$("calendarGrid").addEventListener("click",e=>{const b=e.target.closest("[data-date]");if(b){const d=data.days.find(x=>x.date===b.dataset.date);openEditor(d,b.dataset.date)}});
$("allDays").addEventListener("click",e=>{
 const edit=e.target.dataset.edit,del=e.target.dataset.delete;
 if(edit){const d=data.days.find(x=>x.id===edit);if(d)openEditor(d)}
 if(del&&confirm("Supprimer cette journée ?")){data.days=data.days.filter(x=>x.id!==del);persist()}
});
$("saveDay").onclick=()=>{
 const date=$("fDate").value;if(!date){alert("Choisis une date.");return}
 const status=$("fStatus").value,start=$("fStart").value,end=$("fEnd").value,brk=val("fBreak");
 let tte=$("fTte").value.trim()===""?Core.hoursFromTimes(start,end,brk):val("fTte");
 if(status!=="work")tte=0;
 const d={id:editingId||String(Date.now()),date,status,start,end,break:brk,tte,
 jf:val("fJf"),plt:val("fPlt"),pext:val("fPext"),as:val("fAs"),gpj:val("fGpj"),
 dimfer:val("fDimfer"),majHjf:val("fMajHjf"),dep12:val("fDep12"),
 cpj:status==="leave"?Math.max(1,val("fCpJ")):val("fCpJ"),note:$("fNote").value};
 if(editingId)data.days=data.days.map(x=>x.id===editingId?d:x);else data.days.push(d);
 closeEditor();persist();
};
function renderCycle(){
 const weeks=Number(data.cycle.weeks)||4,start=data.cycle.start;
 $("cycleWeeks").value=String(weeks);$("cycleStart").value=start||"";
 if(!start){$("cycleSummary").textContent="Définis le début et la durée de ton cycle de paie."; $("cycleWeeksList").innerHTML='<div class="empty">Renseigne la date de début du cycle pour afficher les semaines.</div>';return}
 const end=new Date(start+"T12:00:00");end.setDate(end.getDate()+weeks*7-1);
 $("cycleSummary").textContent=`Cycle du ${new Date(start+"T12:00:00").toLocaleDateString("fr-FR")} au ${end.toLocaleDateString("fr-FR")} · ${weeks} semaines`;
 let html="";
 for(let i=0;i<weeks;i++){
  const monday=new Date(start+"T12:00:00");monday.setDate(monday.getDate()+i*7);
  const key=Core.isoWeek(monday.toISOString().slice(0,10)),w=data.weekSettings[key]||{};
  const dateEnd=new Date(monday);dateEnd.setDate(dateEnd.getDate()+6);
  const count=data.days.filter(d=>d.date>=monday.toISOString().slice(0,10)&&d.date<=dateEnd.toISOString().slice(0,10));
  html+=`<div class="week-card"><div class="week-card-head"><b>Semaine ${i+1} · ${key}</b><span class="muted">${count.length} jour(s) saisi(s)</span></div><div class="formgrid">
  <label>Semaine complète CP<input type="number" min="0" max="1" step="1" data-week="${key}" data-field="leaveWeeks" value="${Number(w.leaveWeeks)||0}"></label>
  <label>Jours CP supplémentaires<input type="number" min="0" step="0.5" data-week="${key}" data-field="extraCpDays" value="${Number(w.extraCpDays)||0}"></label>
  </div><div class="week-metrics">${count.filter(d=>d.status==="work"||!d.status).reduce((a,d)=>a+(Number(d.tte)||0),0).toFixed(2)} h de travail saisies · ${count.filter(d=>d.status==="leave").length} congé(s) · ${count.filter(d=>d.status==="sick").length} arrêt(s)</div></div>`;
 }
 $("cycleWeeksList").innerHTML=html;
}
$("saveCycle").onclick=()=>{data.cycle={weeks:Number($("cycleWeeks").value),start:$("cycleStart").value};persist()};
$("cycleWeeksList").addEventListener("change",e=>{
 const el=e.target;if(!el.dataset.week)return;const k=el.dataset.week,f=el.dataset.field;
 if(!data.weekSettings[k])data.weekSettings[k]={};data.weekSettings[k][f]=Math.max(0,Number(el.value)||0);persist();
});
function shiftMonth(delta){const d=new Date(month()+"-01T12:00:00");d.setMonth(d.getMonth()+delta);$("homeMonth").value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;render()}
$("prevMonth").onclick=()=>shiftMonth(-1);$("nextMonth").onclick=()=>shiftMonth(1);
const settingMap={
 sBase:"base",sRate:"rate",sSeniority:"seniority",sOt25:"ot25",sOt50:"ot50",sNonMaj:"nonMaj",
 sPlt:"plt",sPext:"pext",sAs:"as",sGpj:"gpj",sDimfer:"dimfer",sMajHjf:"majHjf",sDep12:"dep12",
 sCpDed:"cpDed",sCpPay:"cpPay",sThreshold:"threshold",sThreshold150:"threshold150",
 sJfReduction:"jfReduction",sCpReduction:"cpReduction",sLeaveHours:"leaveHours",sLeaveDays:"leaveDays",
 sDisability:"disability",sHealth:"health",sRet1:"ret1",sRet2:"ret2",sRet3:"ret3",
 sDialogue:"dialogue",sCsg1:"csg1",sCsg2:"csg2",sHsExempt:"hsExempt"
};
function loadSettings(){Object.entries(settingMap).forEach(([id,k])=>$(id).value=data.settings[k])}
$("saveSettings").onclick=()=>{Object.entries(settingMap).forEach(([id,k])=>data.settings[k]=val(id));persist();alert("Paramètres enregistrés.")};
$("resetSettings").onclick=()=>{if(confirm("Remettre les paramètres d'origine du classeur ?")){data.settings={...Core.DEFAULTS};loadSettings();persist()}};
$("compareBtn").onclick=()=>{
 const r=compute(),net=Number($("slipNet").value),gross=$("slipGross").value===""?null:Number($("slipGross").value),ded=$("slipDeductions").value===""?null:Number($("slipDeductions").value);
 if($("slipNet").value===""){alert("Saisis au moins le net payé du bulletin.");return}
 data.slip={net:$("slipNet").value,gross:$("slipGross").value,deductions:$("slipDeductions").value};persist();
 const diff=net-r.net;
 $("comparison").innerHTML=`Net estimé : <b>${money(r.net)}</b><br>Net bulletin : <b>${money(net)}</b><br>Écart bulletin − estimation : <b>${money(diff)}</b>${gross===null?"":`<br>Écart brut : <b>${money(gross-r.gross)}</b>`}${ded===null?"":`<br>Écart cotisations : <b>${money(ded-r.totalDeductions)}</b>`}<br><small>${Math.abs(diff)>20?"Écart à examiner : vérifie les rubriques et les paramètres avant toute correction.":"Écart limité : vérifie tout de même les rubriques du bulletin."}</small>`;
};
$("slipPhoto").addEventListener("change",e=>{const f=e.target.files?.[0];if(f)alert("Document sélectionné. Pour cette version, relève les montants sur la photo puis saisis-les ci-dessous. Le fichier n'est pas envoyé sur un serveur.")});
$("routePhoto").addEventListener("change",e=>{
 const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f);
 $("routePreview").innerHTML=`<img alt="Aperçu du carnet de route" src="${url}"><p class="muted smalltext">${esc(f.name)} · aperçu temporaire, non sauvegardé</p>`;
 $("routePreview").classList.remove("hidden");
});
$("routeToCalendar").onclick=()=>switchTab("calendar");
function download(name,blob){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
$("exportJson").onclick=()=>download("SALAIRE_Ambulancier_sauvegarde.json",new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
$("importJson").onchange=async e=>{try{const v=JSON.parse(await e.target.files[0].text());if(!Array.isArray(v.days)||!v.settings)throw Error("format");data={...defaultData(),...v,settings:{...Core.DEFAULTS,...v.settings}};persist();loadSettings();alert("Sauvegarde importée.")}catch{alert("Fichier JSON invalide ou incomplet.")}finally{e.target.value=""}};
$("clearAll").onclick=()=>{if(confirm("Effacer toutes les journées, les réglages hebdomadaires et les comparaisons enregistrés sur cet appareil ?")){data=defaultData();loadSettings();persist();$("comparison").textContent="Saisis les montants du bulletin pour calculer les écarts."}};
function excelXml(){
 const r=compute(),days=[["Date","Type","Début","Fin","Pause min","TTE h","JF","PLT","P.EXT","AS","GPJ/N","Dim/Fer","Maj HJF h","Dépassement 12 h","CP J","Note"],...selectedDays().map(d=>[d.date,dayStatus(d),d.start,d.end,d.break,d.tte,d.jf,d.plt,d.pext,d.as,d.gpj,d.dimfer,d.majHjf,d.dep12,d.cpj,d.note||""])];
 const sim=[["Rubrique","Montant (€)"],["Salaire brut",r.gross],["Cotisations estimées",r.totalDeductions],["Repas ext. hors brut",r.reimbursement],["Net estimé",r.net],["Heures HS 25 %",r.ot25Hours],["Heures HS 50 %",r.ot50Hours],["Heures non majorées",r.nonMajHours],["Jours CP retenus",r.cpDays]];
 const settings=[["Paramètre","Valeur"],...Object.entries(data.settings)];
 const x=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const sheet=(name,rows)=>`<Worksheet ss:Name="${name}"><Table>${rows.map(row=>"<Row>"+row.map(v=>`<Cell><Data ss:Type="${typeof v==="number"?"Number":"String"}">${x(v)}</Data></Cell>`).join("")+"</Row>").join("")}</Table></Worksheet>`;
 return `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("Journées",days)}${sheet("Simulation",sim)}${sheet("Paramètres",settings)}</Workbook>`;
}
$("exportExcel").onclick=()=>download("SALAIRE_Ambulancier_"+month()+".xls",new Blob([excelXml()],{type:"application/vnd.ms-excel;charset=utf-8"}));
$("printPdf").onclick=()=>window.print();$("exportPdfSettings").onclick=()=>{switchTab("calendar");window.print()};
$("themeToggle").onclick=()=>{document.documentElement.classList.toggle("light");localStorage.setItem("salaryTheme",document.documentElement.classList.contains("light")?"light":"dark")};
if(localStorage.getItem("salaryTheme")==="light")document.documentElement.classList.add("light");
const now=new Date(),thisMonth=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
$("homeMonth").value=thisMonth;$("homeMonth").onchange=render;
if(data.cycle.start){$("cycleStart").value=data.cycle.start;$("cycleWeeks").value=String(data.cycle.weeks||4)}
loadSettings();render();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();