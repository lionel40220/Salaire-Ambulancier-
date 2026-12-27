(()=>{
"use strict";
const $=id=>document.getElementById(id), Core=window.SalaryCore, STORAGE="salaireAmbulancierDataV1";
const isoLocal=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today=()=>isoLocal(new Date()), money=n=>(Number(n)||0).toLocaleString("fr-FR",{style:"currency",currency:"EUR"}), val=id=>Number($(id)?.value)||0;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const defaultData=()=>({days:[],weekSettings:{},settings:{...Core.DEFAULTS},slip:{},cycles:[],absences:[],activeCycleId:null});
let data;try{data=JSON.parse(localStorage.getItem(STORAGE))||defaultData()}catch{data=defaultData()}
data.days=Array.isArray(data.days)?data.days:[];data.weekSettings=data.weekSettings||{};data.settings={...Core.DEFAULTS,...(data.settings||{})};data.slip=data.slip||{};data.cycles=Array.isArray(data.cycles)?data.cycles:[];data.absences=Array.isArray(data.absences)?data.absences:[];
// Migration douce de l'ancien cycle unique vers la nouvelle liste annuelle.
if(!data.cycles.length&&data.cycle?.start){const weeks=Number(data.cycle.weeks)||4,s=new Date(data.cycle.start+"T12:00:00"),e=new Date(s);e.setDate(e.getDate()+weeks*7-1);data.cycles.push({id:"cycle-legacy",name:"Cycle 1",start:data.cycle.start,end:isoLocal(e)});data.activeCycleId="cycle-legacy"}
let editingId=null,editingAbsenceId=null,editingCycleId=null;
function activeCycle(){return data.cycles.find(c=>c.id===data.activeCycleId)||data.cycles[0]||null}
function cycleDays(c=activeCycle()){return c?data.days.filter(d=>d.date>=c.start&&d.date<=c.end):[]}
function cycleRange(c=activeCycle()){return c?{start:c.start,end:c.end}:null}
// Journée « en cours » : début saisi, fin laissée vide.
const isOpenDay=d=>(d.status||"work")==="work"&&!!d.start&&!d.end;
function openDayElapsedMin(d){const m=(Date.now()-new Date(d.date+"T"+d.start+":00").getTime())/60000;return m>=0&&m<=1440?m:null}
// Temps effectué depuis le début, pause déduite, arrondi au quart d'heure inférieur (6 h, 6 h 15, 6 h 30…).
function liveHours(d){const m=openDayElapsedMin(d);if(m===null)return 0;return Math.floor(Math.max(0,m-(Number(d.break)||0))/15)*15/60}
function dayHours(d){if(isOpenDay(d))return liveHours(d);return (d.status||"work")==="work"&&d.start&&d.end?Core.hoursFromTimes(d.start,d.end,d.break):Number(d.tte)||0}
// Calculatrice : jours restants entre aujourd'hui (inclus) et la fin du cycle.
// Les samedis et dimanches à venir ne sont pas comptés ; les jours déjà saisis ou en absence non plus.
function remainingCycleWorkDays(c){
  if(!c)return[];const t=today(),startKey=t>c.start?t:c.start;if(startKey>c.end)return[];
  const busy=new Set(data.days.map(d=>d.date)),out=[],cur=new Date(startKey+"T12:00:00"),last=new Date(c.end+"T12:00:00");
  while(cur<=last){const key=isoLocal(cur),wd=cur.getDay(),futureWeekend=(wd===0||wd===6)&&key>t;if(!futureWeekend&&!busy.has(key)&&!absenceFor(key))out.push(key);cur.setDate(cur.getDate()+1)}
  return out;
}
function calcExtraDays(dates,hours){return dates.map(date=>{const hol=!!holidayFor(date),wd=new Date(date+"T12:00:00").getDay();return {date,status:"work",tte:hours,dep12:Math.round(Math.max(0,hours-12)*4),jf:hol?"X":0,dimfer:(wd===0||hol)?1:0,majHjf:hol?hours:0}})}
function compute(c=activeCycle(),extraDays=null){
  const range=cycleRange(c);
  if(!range){const z=Core.calculate([],{},data.settings,"");return {...z,gross:0,net:0,totalDeductions:0,reimbursement:0,totalHours:0,ot25Hours:0,ot50Hours:0,nonMajHours:0}}
  const calcDays=data.days.map(d=>{const h=holidayFor(d.date),worked=(d.status||"work")==="work",tte=dayHours(d),dep12=worked?Math.round(Math.max(0,tte-12)*4):0;return {...d,tte,dep12,jf:h?(worked?"X":1):Number(d.jf)||0}});
  if(extraDays)extraDays.forEach(x=>calcDays.push(x));
  const seen=new Set(calcDays.map(d=>d.date)),cur=new Date(range.start+"T12:00:00"),last=new Date(range.end+"T12:00:00");
  while(cur<=last){const key=isoLocal(cur);if(holidayFor(key)&&!seen.has(key))calcDays.push({date:key,status:"rest",tte:0,jf:1});cur.setDate(cur.getDate()+1)}
  return Core.calculate(calcDays,data.weekSettings,data.settings,"",range,data.absences);
}
// Net estimé par semaine ISO : part fixe du cycle répartie au jour près + part variable de la semaine.
function weekNetMap(){
  const map={};
  data.cycles.forEach(c=>{
    const len=Math.round((new Date(c.end+"T12:00:00")-new Date(c.start+"T12:00:00"))/86400000)+1;if(len<=0)return;
    const r=compute(c),perDay=r.fixedNet/len;
    r.weeks.forEach(w=>{map[w.key]=(map[w.key]||0)+w.netW});
    const cur=new Date(c.start+"T12:00:00"),last=new Date(c.end+"T12:00:00");
    while(cur<=last){const k=Core.isoWeek(isoLocal(cur));map[k]=(map[k]||0)+perDay;cur.setDate(cur.getDate()+1)}
  });
  return map;
}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(data));render()}catch(e){alert("Stockage local indisponible ou plein. Exporte une sauvegarde JSON.")}}
function switchTab(id){document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id===id));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===id));if(id==="calendar")render();window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
function dayStatus(d){return ({work:"Travail",leave:"Congé payé",sick:"Arrêt",rest:"Repos"})[d.status||"work"]||"Travail"}
function parseClock(v){let s=String(v||"").replace(/\D/g,"");if(!s)return "";if(s.length<=2)s=s.padStart(2,"0")+"00";else if(s.length===3)s="0"+s;else s=s.slice(-4);const h=Number(s.slice(0,2)),m=Number(s.slice(2));return h<=23&&m<=59?`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`:""}
function bindClock(id){const el=$(id);if(!el)return;el.type="text";el.inputMode="numeric";el.placeholder=id==="fStart"?"Ex. 730":"Ex. 1930";el.maxLength=5;if(el.dataset.clockBound)return;el.dataset.clockBound="1";el.addEventListener("input",()=>{el.value=el.value.replace(/\D/g,"").slice(0,4)});el.addEventListener("blur",()=>{const v=parseClock(el.value);if(v)el.value=v})}
function easterSunday(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;return new Date(y,month-1,day)}
function holidays(y){const fixed=[[1,1,"Jour de l’An"],[5,1,"Fête du Travail"],[5,8,"Victoire 1945"],[7,14,"Fête nationale"],[8,15,"Assomption"],[11,1,"Toussaint"],[11,11,"Armistice"],[12,25,"Noël"]];const out={};fixed.forEach(([m,d,n])=>out[`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`]=n);const e=easterSunday(y);[[1,"Lundi de Pâques"],[39,"Ascension"],[50,"Lundi de Pentecôte"]].forEach(([offset,n])=>{const x=new Date(e);x.setDate(x.getDate()+offset);out[isoLocal(x)]=n});return out}
function holidayFor(date){return holidays(Number(date.slice(0,4)))[date]||""}
function absenceFor(date){return data.absences.find(a=>date>=a.start&&date<=a.end)||null}
function absenceHoursFor(date,absence=absenceFor(date)){
 if(!absence)return 0;
 const day=new Date(date+"T12:00:00").getDay();
 if(day===0)return 0; // Le dimanche ne génère jamais d'heures d'absence.
 if(absence.type==="Arrêt maladie"){
  let carence=absence.carenceDates;
  if(!Array.isArray(carence)){
   carence=[];const d=new Date(absence.start+"T12:00:00");
   for(let i=0;i<3;i++){carence.push(isoLocal(d));d.setDate(d.getDate()+1)}
  }
  if(carence.includes(date))return 0;
 }
 return 35/6; // 5 h 50 par jour du lundi au samedi.
}
function formatHours(h){const mins=Math.round((Number(h)||0)*60),hours=Math.floor(mins/60),rest=mins%60;return rest?`${hours}h${String(rest).padStart(2,"0")}`:`${hours} h`}
function dateKey(y,m,d){return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`}
function renderCalendar(){
 const month=$("homeMonth").value,[y,m]=month.split("-").map(Number),first=new Date(y,m-1,1),lastOfMonth=new Date(y,m,0);
 const monthName=first.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
 if($("monthDisplay"))$("monthDisplay").textContent=monthName.charAt(0).toLocaleUpperCase("fr-FR")+monthName.slice(1);
 if($("calendarTitle"))$("calendarTitle").textContent=monthName;
 const start=new Date(first);start.setDate(start.getDate()-((first.getDay()+6)%7));
 const end=new Date(lastOfMonth);end.setDate(end.getDate()+(6-((lastOfMonth.getDay()+6)%7)));
 const isoNum=date=>Number(Core.isoWeek(isoLocal(date)).split("-S")[1]);
 const weekdayNames=["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"];
 let html='<div class="cal-weekday cal-week-heading">ISO</div>'+weekdayNames.map(x=>`<div class="cal-weekday">${x}</div>`).join("");
 let weekCount=0;const weekNets=weekNetMap();
 for(let monday=new Date(start);monday<=end;monday.setDate(monday.getDate()+7)){
   weekCount++;
   const weekDates=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return isoLocal(d)});
   const weekHours=weekDates.reduce((sum,date)=>{
    const entry=data.days.find(x=>x.date===date),abs=absenceFor(date);
    if(entry)return sum+((entry.status||"work")==="work"?dayHours(entry):0);
    return sum+absenceHoursFor(date,abs);
   },0);
   const wkNet=weekNets[Core.isoWeek(weekDates[0])],showNet=wkNet!==undefined&&weekDates[0]<=today();
   html+=`<div class="cal-week-info"><b>S${String(isoNum(monday)).padStart(2,"0")}</b><small>${formatHours(weekHours)}</small>${showNet?`<small class="week-net" title="Net estimé de la semaine">${Math.round(wkNet).toLocaleString("fr-FR")}€</small>`:""}</div>`;
   for(const date of weekDates){
     const d=new Date(date+"T12:00:00"),day=d.getDate(),inMonth=d.getMonth()===m-1;
     const entry=data.days.find(x=>x.date===date),abs=absenceFor(date),status=entry?(entry.status||"work"):abs?(abs.type==="Congés payés"?"leave":"sick"):"none";
     const hol=holidayFor(date),worked=!!entry&&(entry.status||"work")==="work",meal=entry?.meal||(entry?.plt>0?"PLT":entry?.pext>0?"Ext":"");
     const absenceHours=!entry&&abs?absenceHoursFor(date,abs):0;
     const openEntry=!!entry&&isOpenDay(entry),details=entry?(openEntry&&openDayElapsedMin(entry)===null?"fin à saisir":formatHours(dayHours(entry))):abs?(absenceHours?`${formatHours(absenceHours)} · ${abs.type}`:abs.type==="Arrêt maladie"&&new Date(date+"T12:00:00").getDay()!==0?`Carence · ${abs.type}`:abs.type):"";
     const gardeLabel=entry?(entry.as>0?"AS":entry.gpj>0?"GPJ/N":""):"",bits=[details,meal,gardeLabel,hol?`${hol}${worked?" · travaillé":" · non travaillé"}`:""];
     html+=`<div class="cal-cell ${status} ${openEntry?"live":""} ${inMonth?"":"outside-month"} ${date===today()?"today":""} ${hol?"holiday":""} ${date.endsWith("-05-01")?"mayday":""}" data-date="${date}" role="group" aria-label="${date}"><button type="button" class="cal-open" data-date="${date}" aria-label="Ouvrir la journée du ${day}"><b>${day}</b><small>${esc(bits.filter(Boolean).join(" · "))}</small></button>${entry?`<button type="button" class="cal-delete" data-delete="${esc(entry.id)}" aria-label="Supprimer la journée du ${day}">×</button>`:abs?`<button type="button" class="cal-delete" data-absence-delete="${esc(abs.id)}" aria-label="Supprimer l’absence du ${day}">×</button>`:""}</div>`;
   }
 }
 $("calendarGrid").innerHTML=html;
 $("calendarGrid").classList.toggle("five-weeks",weekCount===5);
 $("calendarGrid").classList.toggle("six-weeks",weekCount===6);
}
function render(){const c=activeCycle(),r=compute(c);const baseHours=Math.max(0,r.totalHours-r.ot25Hours-r.ot50Hours);const outputs={homeBaseHours:baseHours.toFixed(2)+" h",homeGross:money(r.gross),homeHours:r.totalHours.toFixed(2)+" h",homeOt25:r.ot25Hours.toFixed(2)+" h",homeOt50:r.ot50Hours.toFixed(2)+" h",homeCount:c?`${c.name} · ${c.start} → ${c.end}`:"Aucun cycle sélectionné",simDeductions:"− "+money(r.totalDeductions),simReimburse:"+ "+money(r.reimbursement),simNet:money(r.net)};Object.entries(outputs).forEach(([id,value])=>{const el=$(id);if(el)el.textContent=value});renderCalendar();renderCycles();scheduleNotif();updateNotifStatus();const slip=data.slip||{};if($("slipNet")&&document.activeElement!==$("slipNet"))$("slipNet").value=slip.net??"";if($("slipGross")&&document.activeElement!==$("slipGross"))$("slipGross").value=slip.gross??"";if($("slipDeductions")&&document.activeElement!==$("slipDeductions"))$("slipDeductions").value=slip.deductions??""}
function openEditor(d,date){
 const abs=!d?absenceFor(date):null;editingId=d?.id||null;editingAbsenceId=abs?.id||null;
 const status=d?.status|| (abs?({"Congés payés":"leave","Arrêt maladie":"sick","Arrêt de travail":"stop"}[abs.type]||"work"):"work");
 $("editorTitle").textContent=editingId||editingAbsenceId?"Modifier la journée":"Nouvelle journée";
 const fields={Date:"date",Start:"start",End:"end",Break:"break",Meal:"meal",Note:"note"};
 const defaults={date:abs?.start||date||today(),start:"",end:"",break:"",meal:"",note:""};
 Object.entries(fields).forEach(([suffix,key])=>$("f"+suffix).value=d?.[key]??defaults[key]);
 $("fStart").value=parseClock($("fStart").value)||"";$("fEnd").value=parseClock($("fEnd").value)||"";
 $("fStatus").value=status;
 $("fGarde").value=Number(d?.as)>0?"AS":Number(d?.gpj)>0?"GPJ":"";
 if(d&&!d.meal)$("fMeal").value=Number(d.plt)>0?"PLT":Number(d.pext)>0?"Ext":"";
 $("fAbsenceEnd").value=abs?.end||date||today();
 const cds=abs?.carenceDates||[];[1,2,3].forEach(i=>$("fCarence"+i).value=cds[i-1]||"");
 updateDayAbsenceFields();bindClock("fStart");bindClock("fEnd");$("dayEditor").classList.remove("hidden");$("dayEditor").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeEditor(){$("dayEditor").classList.add("hidden");editingId=null;editingAbsenceId=null}
$("closeEditor").addEventListener("click",closeEditor);$("cancelDay").addEventListener("click",closeEditor);
function updateCarenceSummary(){const dates=[1,2,3].map(i=>$("fCarence"+i).value).filter(Boolean).sort();$("carenceSelectedSummary").textContent=dates.length?"Jours de carence sélectionnés : "+dates.map(d=>new Date(d+"T12:00:00").toLocaleDateString("fr-FR")).join(" · "):"Aucun jour de carence sélectionné."}
function updateDayAbsenceFields(){const st=$("fStatus").value,isAbs=["leave","sick","stop"].includes(st),isWork=st==="work";$("fDateLabel").textContent=isAbs?"Date de début":"Date";$("dayAbsenceFields").classList.toggle("hidden",!isAbs);$("dayCarenceFields").classList.toggle("hidden",st!=="sick");$("dayStartField").classList.toggle("hidden",!isWork);$("dayEndField").classList.toggle("hidden",!isWork);$("dayWorkFields").classList.toggle("hidden",!isWork);$("fAbsenceEnd").required=isAbs;[1,2,3].forEach(i=>{const el=$("fCarence"+i);el.required=false;el.min=$("fDate").value||"";el.max=$("fAbsenceEnd").value||""});updateCarenceSummary()}
$("fStatus").addEventListener("change",updateDayAbsenceFields);$("fDate").addEventListener("change",updateDayAbsenceFields);$("fAbsenceEnd").addEventListener("change",updateDayAbsenceFields);[1,2,3].forEach(i=>$("fCarence"+i).addEventListener("change",updateCarenceSummary));
$("calendarGrid").addEventListener("click",e=>{
 const del=e.target.closest("[data-delete]");if(del){e.stopPropagation();const id=del.dataset.delete;if(confirm("Supprimer cette journée ?")){data.days=data.days.filter(x=>x.id!==id);persist()}return}
 const delAbs=e.target.closest("[data-absence-delete]");if(delAbs){e.stopPropagation();const id=delAbs.dataset.absenceDelete;if(confirm("Supprimer cette absence ?")){data.absences=data.absences.filter(x=>x.id!==id);persist()}return}
 const cell=e.target.closest("[data-date]");if(cell){const date=cell.dataset.date,d=data.days.find(x=>x.date===date);openEditor(d,date)}
});
$("saveDay").onclick=()=>{
 const date=$("fDate").value;if(!date){alert("Choisis une date.");return}
 const status=$("fStatus").value;
 if(["leave","sick","stop"].includes(status)){
  const end=$("fAbsenceEnd").value;if(!end||end<date){alert("Vérifie la date de fin de l’absence.");return}
  let carenceDates=[];if(status==="sick"){carenceDates=[1,2,3].map(i=>$("fCarence"+i).value).filter(Boolean);if(carenceDates.some(d=>d<date||d>end)||new Set(carenceDates).size!==carenceDates.length){alert("Vérifie les dates de carence : elles doivent être différentes et comprises dans la période de l’arrêt.");return}}
  const type=status==="leave"?"Congés payés":status==="sick"?"Arrêt maladie":"Arrêt de travail";
  const a={id:editingAbsenceId||String(Date.now()),type,start:date,end,...(status==="sick"?{carenceDates}:{})};
  if(editingAbsenceId)data.absences=data.absences.map(x=>x.id===editingAbsenceId?a:x);else data.absences.push(a);
  if(editingId)data.days=data.days.filter(x=>x.id!==editingId);
  closeEditor();persist();return;
 }
 const start=parseClock($("fStart").value),end=parseClock($("fEnd").value),brk=val("fBreak"),endRaw=$("fEnd").value.trim(),openDay=status==="work"&&!!start&&!endRaw;if(status==="work"&&(!start||(!openDay&&!end))){alert("Saisis un début valide (ex. 0730). La fin peut rester vide si la journée est en cours.");return}
 const tte=status==="work"?Core.hoursFromTimes(start,end,brk):0,excess=Math.max(0,tte-12),meal=status==="work"?$("fMeal").value:"",garde=status==="work"?$("fGarde").value:"",holiday=!!holidayFor(date),weekday=new Date(date+"T12:00:00").getDay(),dimfer=status==="work"&&(weekday===0||holiday)?1:0,majHjf=status==="work"&&holiday?tte:0;
 const d={id:editingId||String(Date.now()),date,status,start,end,break:brk,tte,jf:holiday?(status==="work"?"X":1):0,plt:meal==="PLT"?1:0,pext:meal==="Ext"?1:0,meal,as:garde==="AS"?1:0,gpj:garde==="GPJ"?1:0,dimfer,majHjf,dep12:Math.round(excess*4),cpj:0,note:status==="work"?$("fNote").value:""};
 if(editingId)data.days=data.days.map(x=>x.id===editingId?d:x);else data.days.push(d);
 if(openDay&&data.notifTime)askNotifPermission();
 closeEditor();persist();
};
// Gestion des cycles dans leur onglet ; les absences sont gérées dans leur onglet dédié.
function renderCycles(){const sel=$("activeCycle");if(sel){sel.innerHTML=data.cycles.map(c=>`<option value="${esc(c.id)}" ${c.id===data.activeCycleId?"selected":""}>${esc(c.name)} (${c.start} → ${c.end})</option>`).join("");sel.value=activeCycle()?.id||""}const list=$("cyclesList");if(list)list.innerHTML=data.cycles.map(c=>`<div class="week-card"><div class="week-card-head"><b>${esc(c.name)}</b><span>${c.start} → ${c.end}</span></div><div class="button-row"><button class="secondary" data-cycle-select="${esc(c.id)}">Sélectionner</button><button class="secondary" data-cycle-edit="${esc(c.id)}">Modifier</button><button class="danger" data-cycle-delete="${esc(c.id)}">Supprimer</button></div></div>`).join("")||'<p class="muted">Aucun cycle créé.</p>';}
function setCycleEndFromStart(){const start=$("cycleStart").value;if(!start)return;const d=new Date(start+"T12:00:00");d.setDate(d.getDate()+(Number($("cycleWeeks").value)||4)*7-1);$("cycleEnd").value=isoLocal(d)}
function clearCycleForm(){editingCycleId=null;$("cycleName").value="Cycle "+(data.cycles.length+1);$("cycleWeeks").value="4";$("cycleStart").value="";$("cycleEnd").value=""}
$("cycleStart").addEventListener("change",setCycleEndFromStart);$("cycleWeeks").addEventListener("change",setCycleEndFromStart);
$("saveCycle").onclick=()=>{const start=$("cycleStart").value,end=$("cycleEnd").value,name=$("cycleName").value.trim()||`Cycle ${data.cycles.length+1}`;if(!start||!end||end<start){alert("Vérifie les dates de début et de fin du cycle.");return}const c={id:editingCycleId||String(Date.now()),name,start,end};if(editingCycleId)data.cycles=data.cycles.map(x=>x.id===editingCycleId?c:x);else data.cycles.push(c);data.cycles.sort((a,b)=>a.start.localeCompare(b.start));data.activeCycleId=c.id;clearCycleForm();persist()};
$("activeCycle")?.addEventListener("change",e=>{data.activeCycleId=e.target.value;persist()});$("cyclesList")?.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const c=data.cycles.find(x=>x.id===(b.dataset.cycleSelect||b.dataset.cycleEdit||b.dataset.cycleDelete));if(!c)return;if(b.dataset.cycleSelect){data.activeCycleId=c.id;persist()}else if(b.dataset.cycleEdit){editingCycleId=c.id;$("cycleName").value=c.name;$("cycleStart").value=c.start;$("cycleEnd").value=c.end;$("cycleWeeks").value=(Math.round((new Date(c.end+"T12:00:00")-new Date(c.start+"T12:00:00"))/86400000)+1)<=28?"4":"5";$("cycleName").focus()}else if(b.dataset.cycleDelete&&confirm("Supprimer ce cycle ? Les journées ne seront pas supprimées.")){data.cycles=data.cycles.filter(x=>x.id!==c.id);if(data.activeCycleId===c.id)data.activeCycleId=data.cycles[0]?.id||null;persist()}});
function shiftMonth(delta){const d=new Date($("homeMonth").value+"-01T12:00:00");d.setMonth(d.getMonth()+delta);$("homeMonth").value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;render()}$("prevMonth").onclick=()=>shiftMonth(-1);$("nextMonth").onclick=()=>shiftMonth(1);
const settingMap={sBase:"base",sTaskBonus:"taskBonus",sRate:"rate",sSeniority:"seniority",sOt25:"ot25",sOt50:"ot50",sNonMaj:"nonMaj",sPlt:"plt",sPext:"pext",sAs:"as",sGpj:"gpj",sDimfer:"dimfer",sMajHjf:"majHjf",sDep12:"dep12",sCpDed:"cpDed",sCpPay:"cpPay",sThreshold:"threshold",sThreshold150:"threshold150",sJfReduction:"jfReduction",sCpReduction:"cpReduction",sLeaveHours:"leaveHours",sLeaveDays:"leaveDays",sDisability:"disability",sHealth:"health",sRet1:"ret1",sRet2:"ret2",sRet3:"ret3",sDialogue:"dialogue",sCsg1:"csg1",sCsg2:"csg2",sHsExempt:"hsExempt"};function loadSettings(){Object.entries(settingMap).forEach(([id,k])=>{if($(id))$(id).value=data.settings[k]});if($("sNotifTime"))$("sNotifTime").value=data.notifTime||"";updateNotifStatus()}
$("saveSettings").onclick=()=>{Object.entries(settingMap).forEach(([id,k])=>data.settings[k]=val(id));data.notifTime=$("sNotifTime").value||"";data.notifiedDate=null;if(data.notifTime)askNotifPermission();persist();alert("Paramètres enregistrés.")};$("resetSettings").onclick=()=>{if(confirm("Remettre les paramètres de SALAIRE - REF ?")){data.settings={...Core.DEFAULTS};loadSettings();persist()}};
// Sections repliables des réglages (état mémorisé).
document.querySelectorAll("#settings details[data-key]").forEach(det=>{const k="salaryFold:"+det.dataset.key;if(localStorage.getItem(k)==="closed")det.open=false;det.addEventListener("toggle",()=>localStorage.setItem(k,det.open?"open":"closed"))});
// Rappel de fin de journée (⚙ Réglages)
function notifSupported(){return "Notification" in window&&"serviceWorker" in navigator}
function openDayToday(){return data.days.find(x=>isOpenDay(x)&&x.date===today())}
function updateNotifStatus(){
  const el=$("notifStatus");if(!el)return;const lines=[],d=openDayToday();
  if(!notifSupported())lines.push("Notifications non prises en charge par ce navigateur.");
  else if(Notification.permission==="granted")lines.push("Notifications autorisées.");
  else if(Notification.permission==="denied")lines.push("Notifications bloquées : réactive-les dans les réglages du navigateur pour ce site.");
  else lines.push("Autorisation pas encore accordée : appuie sur « Autoriser les notifications ».");
  if(d)lines.push(`Journée en cours : ${formatHours(liveHours(d))} effectuées depuis ${d.start}${Number(d.break)?` (pause ${d.break} min déduite)`:""}.`);
  if(!data.notifTime)lines.push("Aucune heure de rappel définie.");
  else if(d)lines.push(data.notifiedDate===today()?"Rappel déjà envoyé aujourd’hui.":d.start>data.notifTime?"Début après l’heure du rappel : pas de rappel aujourd’hui.":`Rappel prévu à ${data.notifTime}.`);
  else lines.push(`Rappel à ${data.notifTime} dès qu’une journée est en cours (début saisi, fin vide).`);
  el.innerHTML=lines.map(esc).join("<br>");
}
function askNotifPermission(){if(!notifSupported()||Notification.permission!=="default"){updateNotifStatus();return}Notification.requestPermission().then(()=>{updateNotifStatus();scheduleNotif()}).catch(()=>{})}
$("notifPermission").onclick=askNotifPermission;
async function swRegistration(){
  let reg=await navigator.serviceWorker.getRegistration();
  if(!reg)reg=await navigator.serviceWorker.register("./sw.js");
  if(!reg.active)await Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(new Error("service worker non actif")),5000))]);
  return navigator.serviceWorker.getRegistration()||reg;
}
async function showReminder(title,body,tag){
  const opts={body,icon:"./icon-192.png",tag};let err="";
  try{const reg=await swRegistration();await reg.showNotification(title,opts);return {ok:true}}catch(e){err=String(e&&e.message||e)}
  try{new Notification(title,opts);return {ok:true}}catch(e){return {ok:false,error:err||String(e&&e.message||e)}}
}
$("notifTest").onclick=async()=>{
  const out=$("notifResult");out.textContent="";
  if(!("Notification" in window)){alert("Ce navigateur ne gère pas les notifications. Sur iPhone, installe l’application sur l’écran d’accueil (Partager → Sur l’écran d’accueil) puis ouvre-la depuis son icône.");return}
  if(Notification.permission==="default")await Notification.requestPermission();
  updateNotifStatus();
  if(Notification.permission==="denied"){alert("Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur (cadenas de l’adresse, ou Réglages de l’application), puis réessaie.");return}
  if(Notification.permission!=="granted"){alert("Autorisation de notification non accordée.");return}
  const r=await showReminder("Test de notification","Les rappels de fin de journée s’afficheront ainsi.","salaire-test");
  const t=new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
  if(r.ok)out.textContent=`Notification envoyée à ${t}. Si rien ne s’affiche, vérifie que les notifications de l’appareil ne sont pas coupées (mode Ne pas déranger, réglages du navigateur).`;
  else{out.textContent=`Échec de l’envoi : ${r.error||"erreur inconnue"}`;alert("La notification n’a pas pu s’afficher : "+(r.error||"erreur inconnue"))}
};
let notifTimer=null;
async function fireNotif(){
  const d=openDayToday();
  if(!d||!notifSupported()||Notification.permission!=="granted"||data.notifiedDate===today())return;
  const ok=(await showReminder("Fin de journée",`${formatHours(liveHours(d))} effectuées depuis ${d.start}. Pense à saisir ton heure de fin.`,"salaire-fin-journee")).ok;
  if(ok){data.notifiedDate=today();try{localStorage.setItem(STORAGE,JSON.stringify(data))}catch{}updateNotifStatus()}
}
function scheduleNotif(){
  clearTimeout(notifTimer);
  const d=openDayToday();
  if(!d||!data.notifTime||data.notifiedDate===today()||d.start>data.notifTime)return;
  const [h,m]=data.notifTime.split(":").map(Number),t=new Date();t.setHours(h,m,0,0);
  const delay=t-Date.now();
  if(delay<=0)fireNotif();else notifTimer=setTimeout(fireNotif,Math.min(delay,2147483647));
}
$("routePhoto").addEventListener("change",e=>{const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f);$("routePreview").innerHTML=`<img alt="Aperçu du carnet de route" src="${url}"><p>${esc(f.name)} · aperçu temporaire</p>`;$("routePreview").classList.remove("hidden")});$("routeToCalendar").onclick=()=>switchTab("calendar");
function renderPlanningPhoto(){const wrap=$("planningPhotoView");if(!wrap)return;if(data.planningPhoto){wrap.innerHTML=`<img alt="Photo du planning mensuel" src="${data.planningPhoto}"><p>Photo enregistrée sur cet appareil</p>`;wrap.classList.remove("hidden");$("planningPhotoDelete").classList.remove("hidden")}else{wrap.innerHTML="";wrap.classList.add("hidden");$("planningPhotoDelete").classList.add("hidden")}}
const onPlanningPhoto=async e=>{const file=e.target.files?.[0];if(!file)return;try{const img=await createImageBitmap(file),scale=Math.min(1,1800/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);data.planningPhoto=canvas.toDataURL("image/jpeg",0.78);persist();renderPlanningPhoto();}catch(err){alert("Impossible de lire cette image.")}finally{e.target.value=""}};$("planningPhotoInput").addEventListener("change",onPlanningPhoto);$("planningPhotoCamera").addEventListener("change",onPlanningPhoto);
$("planningPhotoDelete").onclick=()=>{if(confirm("Supprimer la photo du planning enregistrée ?")){delete data.planningPhoto;persist();renderPlanningPhoto()}};renderPlanningPhoto();
function download(name,blob){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}$("exportJson").onclick=()=>download("SALAIRE_Ambulancier_sauvegarde.json",new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));$("importJson").onchange=async e=>{try{const v=JSON.parse(await e.target.files[0].text());if(!Array.isArray(v.days)||!v.settings)throw Error();data={...defaultData(),...v,settings:{...Core.DEFAULTS,...v.settings},cycles:v.cycles||data.cycles,absences:v.absences||[]};persist();loadSettings();alert("Sauvegarde importée.")}catch{alert("Fichier JSON invalide ou incomplet.")}finally{e.target.value=""}};$("clearAll").onclick=()=>{if(confirm("Effacer toutes les journées, cycles, absences et réglages enregistrés sur cet appareil ?")){data=defaultData();loadSettings();clearCycleForm();persist()}};
function excelXml(){const r=compute(),c=activeCycle(),days=[["Date","Type","Début","Fin","Pause min","TTE h","Repas","Jour férié","Dépassement 12 h","Note"],...cycleDays(c).map(d=>[d.date,dayStatus(d),d.start,d.end,d.break,d.tte,d.meal||"",holidayFor(d.date),Math.max(0,(Number(d.tte)||0)-12),d.note||""])],sim=[["Rubrique","Montant / heures"],["Salaire brut",r.gross],["Cotisations estimées",r.totalDeductions],["Repas ext. hors brut",r.reimbursement],["Net estimé",r.net],["Heures HS 25 %",r.ot25Hours],["Heures HS 50 %",r.ot50Hours],["Heures non majorées",r.nonMajHours]];const x=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");const sheet=(n,rows)=>`<Worksheet ss:Name="${n}"><Table>${rows.map(row=>"<Row>"+row.map(v=>`<Cell><Data ss:Type="${typeof v==="number"?"Number":"String"}">${x(v)}</Data></Cell>`).join("")+"</Row>").join("")}</Table></Worksheet>`;return `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("Journées",days)}${sheet("Simulation",sim)}</Workbook>`}$("exportExcel").onclick=()=>download("SALAIRE_Ambulancier_cycle.xls",new Blob([excelXml()],{type:"application/vnd.ms-excel;charset=utf-8"}));$("printPdf").onclick=()=>window.print();$("exportPdfSettings").onclick=()=>{switchTab("calendar");window.print()};$("themeToggle").onclick=()=>{document.documentElement.classList.toggle("light");localStorage.setItem("salaryTheme",document.documentElement.classList.contains("light")?"light":"dark")};
// Calculatrice : estimation du salaire en ajoutant des heures à chaque jour restant (hors samedis/dimanches à venir).
const calcOverlay=$("calculatorOverlay");
let calcCycleAmounts=null,calcCycleDisplay="gross";
function showCycleAmount(kind){
  if(!calcCycleAmounts)return;
  calcCycleDisplay=kind;
  $("calcShowGross").classList.toggle("selected",kind==="gross");
  $("calcShowNet").classList.toggle("selected",kind==="net");
  const amount=kind==="gross"?calcCycleAmounts.gross:calcCycleAmounts.net;
  $("calcResult").innerHTML=`Estimation du ${kind==="gross"?"brut":"net"} à la fin du cycle<br><strong>${money(amount)}</strong><br><span class="smalltext">Cycle : ${esc(calcCycleAmounts.cycleName)} · ${calcCycleAmounts.days} jour(s) restant(s) · ${calcCycleAmounts.hoursPerDay.toLocaleString("fr-FR")} h/jour · ${calcCycleAmounts.totalHours.toLocaleString("fr-FR")} h ajoutées au total</span>`;
}
$("calculatorToggle").onclick=()=>{calcOverlay.classList.remove("hidden");const c=activeCycle(),days=remainingCycleWorkDays(c);$("calcMissingDays").textContent=String(days.length);$("calcExtraHours").focus()};
$("calculatorClose").onclick=()=>calcOverlay.classList.add("hidden");calcOverlay.addEventListener("click",e=>{if(e.target===calcOverlay)calcOverlay.classList.add("hidden")});
document.addEventListener("keydown",e=>{if(e.key==="Escape")calcOverlay.classList.add("hidden")});
function calculateCycleAmount(kind){
  const c=activeCycle();
  if(!c){alert("Crée ou sélectionne d'abord un cycle dans l'onglet Cycles.");return}
  const raw=$("calcExtraHours").value;
  const hours=Number(raw);
  if(raw===""||!Number.isFinite(hours)||hours<0){alert("Saisis le nombre d'heures que tu veux travailler par jour (0 ou plus).");$("calcExtraHours").focus();return}
  const days=remainingCycleWorkDays(c);
  if(!days.length){alert("Aucun jour à travailler ne reste dans ce cycle (les samedis et dimanches à venir ne sont pas comptés). Vérifie le cycle sélectionné ou sa date de fin.");return}
  const estimate=compute(c,calcExtraDays(days,hours));
  calcCycleAmounts={hoursPerDay:hours,days:days.length,totalHours:hours*days.length,gross:estimate.gross,net:estimate.net,cycleName:c.name};
  showCycleAmount(kind);
}
$("calcShowGross").onclick=()=>calculateCycleAmount("gross");
$("calcShowNet").onclick=()=>calculateCycleAmount("net");
$("calcRun").onclick=()=>calculateCycleAmount(calcCycleDisplay);
$("settingsToggle").onclick=()=>switchTab("settings");if(localStorage.getItem("salaryTheme")==="light")document.documentElement.classList.add("light");
setInterval(()=>{if(data.days.some(isOpenDay))render();else if($("homeMonth").value===today().slice(0,7))renderCalendar();},60000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
const now=new Date();$("homeMonth").value=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;$("homeMonth").onchange=render;$("activeCycle")?.addEventListener("change",()=>render());loadSettings();clearCycleForm();updateDayAbsenceFields();render();renderPlanningPhoto();if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();
