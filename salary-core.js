(function(root){
  const DEFAULTS = {
    base:1944.08, taskBonus:38.8816, rate:12.79, seniority:2,
    ot25:15.9875, ot50:19.185, nonMaj:12.79,
    plt:9.59, pext:15.54, as:20, gpj:30, dimfer:23.90,
    majHjf:12.79, dep12:12.79, cpDed:70, cpPay:75.75,
    threshold:35, threshold150:43, jfReduction:7, cpReduction:5.8,
    leaveHours:35, leaveDays:6,
    disability:0.6, health:23.10, ret1:6.9, ret2:0.4, ret3:4.79,
    dialogue:0.025, csg1:6.79, csg2:2.9, hsExempt:11.31
  };
  function isoWeek(dateString){
    const d=new Date(dateString+"T12:00:00");
    const u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
    u.setUTCDate(u.getUTCDate()+4-(u.getUTCDay()||7));
    const yearStart=new Date(Date.UTC(u.getUTCFullYear(),0,1));
    const week=Math.ceil((((u-yearStart)/86400000)+1)/7);
    return u.getUTCFullYear()+"-S"+String(week).padStart(2,"0");
  }
  function hoursFromTimes(start,end,breakMinutes){
    if(!start||!end)return 0;
    const [sh,sm]=start.split(":").map(Number),[eh,em]=end.split(":").map(Number);
    let a=sh*60+sm,b=eh*60+em;if(b<a)b+=1440;
    return Math.max(0,(b-a-(Number(breakMinutes)||0))/60);
  }
  function weekMondayFromKey(key){
    const m=/^(\d{4})-S(\d{2})$/.exec(key||"");
    if(!m)return null;
    const year=Number(m[1]),week=Number(m[2]);
    const jan4=new Date(Date.UTC(year,0,4));
    const monday=new Date(jan4);
    monday.setUTCDate(jan4.getUTCDate()-((jan4.getUTCDay()+6)%7)+(week-1)*7);
    return monday.toISOString().slice(0,10);
  }
  function weekOverlapsMonth(key,month){
    if(!month)return true;
    const monday=weekMondayFromKey(key);if(!monday)return false;
    const start=new Date(monday+"T12:00:00");
    const end=new Date(start);end.setDate(end.getDate()+6);
    const first=new Date(month+"-01T12:00:00");
    const last=new Date(first.getFullYear(),first.getMonth()+1,0,12);
    return start<=last&&end>=first;
  }
  function calculate(days,weekSettings,settings,month,range,absences){
    const s={...DEFAULTS,...(settings||{})};
    const inRange=d=>range?d>=range.start&&d<=range.end:(!month||String(d||"").startsWith(month));
    const source=(days||[]).filter(d=>inRange(d.date));
    const cpAbsenceDays=[],absenceEligibleDaysByWeek={};
    (absences||[]).forEach(a=>{
      const cur=new Date(a.start+"T12:00:00"),last=new Date(a.end+"T12:00:00");
      const isSick=a.type==="Arrêt maladie";
      // Les jours de carence sont facultatifs dans les nouveaux arrêts.
      // Compatibilité : les anciens arrêts sans champ carenceDates gardent les 3 premiers jours.
      const waitingDates=new Set(isSick?(Array.isArray(a.carenceDates)?a.carenceDates:(()=>{const out=[],d=new Date(a.start+"T12:00:00");for(let n=0;n<3;n++){out.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`);d.setDate(d.getDate()+1)}return out})()):[]);
      while(cur<=last){
        const key=`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,"0")}-${String(cur.getDate()).padStart(2,"0")}`;
        const day=cur.getDay();
        // Le dimanche ne génère jamais d'heures ; une date de carence peut néanmoins être un dimanche.
        const afterWaitingPeriod=!isSick||!waitingDates.has(key);
        if(inRange(key)&&day!==0&&afterWaitingPeriod){
          if(a.type==="Congés payés")cpAbsenceDays.push(key);
          else if(a.type==="Arrêt de travail"||isSick){
            const week=isoWeek(key);
            (absenceEligibleDaysByWeek[week]||(absenceEligibleDaysByWeek[week]=new Set())).add(key);
          }
        }
        cur.setDate(cur.getDate()+1);
      }
    });
    const absenceHoursByWeek={};
    const dailyAbsenceHours=35/6; // 5 h 50 min par jour ouvrable
    Object.entries(absenceEligibleDaysByWeek).forEach(([week,dates])=>{
      const count=dates.size;
      absenceHoursByWeek[week]=count*dailyAbsenceHours;
    });
    const monthDays=[...source];
    const groups={};
    const ensure=key=>groups[key]||(groups[key]={key,days:[],tte:0,jf:0,cpj:0,plt:0,pext:0,as:0,gpj:0,dimfer:0,majHjf:0,dep12:0,absenceCpDays:0,absenceHours:0});
    monthDays.forEach(d=>{const key=isoWeek(d.date),g=ensure(key);g.days.push(d);g.tte+=Number(d.tte)||0;g.jf+=Number(d.jf)||0;g.cpj+=Number(d.cpj)||0;for(const k of ["plt","pext","as","gpj","dimfer","majHjf","dep12"])g[k]+=Number(d[k])||0});
    cpAbsenceDays.forEach(date=>{const g=ensure(isoWeek(date));g.cpj+=1;g.absenceCpDays+=1});
    Object.entries(absenceHoursByWeek).forEach(([key,hours])=>{ensure(key).absenceHours+=hours});
    Object.keys(weekSettings||{}).forEach(key=>{if(!range&&weekOverlapsMonth(key,month)&&!groups[key])ensure(key)});
    let ot25Hours=0,ot50Hours=0,nonMajHours=0,cpDays=0;
    const ratePct=s.disability+s.ret1+s.ret2+s.ret3+s.dialogue+s.csg1+s.csg2;
    const weeks=Object.values(groups).sort((a,b)=>a.key.localeCompare(b.key)).map(g=>{
      const w=(weekSettings||{})[g.key]||{};
      const absenceFullWeeks=Math.floor(g.absenceCpDays/6),absenceExtraDays=g.absenceCpDays%6;
      const leaveWeeks=Math.max(0,Number(w.leaveWeeks)||0)+absenceFullWeeks;
      const extraCpDays=Math.max(0,Number(w.extraCpDays)||0)+absenceExtraDays;
      const paidCpDays=leaveWeeks*s.leaveDays+extraCpDays;
      const cpHours=g.absenceCpDays*dailyAbsenceHours+Math.max(0,Number(w.leaveWeeks)||0)*s.leaveHours+Math.max(0,Number(w.extraCpDays)||0)*dailyAbsenceHours;
      const totalHours=g.tte+cpHours+g.absenceHours;
      const reducedThreshold=s.threshold-g.jf*s.jfReduction-g.cpj*s.cpReduction;
      const h25=Math.max(0,Math.min(totalHours-s.threshold,s.threshold150-s.threshold));
      const h50=Math.max(0,totalHours-s.threshold150);
      const hNon=Math.max(0,Math.min(totalHours,s.threshold)-reducedThreshold);
      ot25Hours+=h25;ot50Hours+=h50;nonMajHours+=hNon;cpDays+=paidCpDays;
      // Part variable de la semaine (le calcul est additif d'une semaine à l'autre).
      const hsPayW=h25*s.ot25+h50*s.ot50,nonPayW=hNon*s.nonMaj;
      const grossW=hsPayW+nonPayW+(hsPayW+nonPayW)*s.seniority/100+paidCpDays*(s.cpPay-s.cpDed)+g.plt*s.plt+g.as*s.as+g.gpj*s.gpj+g.dimfer*s.dimfer+g.majHjf*s.majHjf+g.dep12*s.dep12;
      const netW=grossW*(1-ratePct/100)+hsPayW*s.hsExempt/100+g.pext*s.pext;
      return {...g,leaveWeeks,extraCpDays,paidCpDays,cpHours,totalHours,reducedThreshold,h25,h50,hNon,grossW,netW};
    });
    const sum=key=>monthDays.reduce((a,d)=>a+(Number(d[key])||0),0);
    const counts={plt:sum("plt"),pext:sum("pext"),as:sum("as"),gpj:sum("gpj"),dimfer:sum("dimfer"),majHjf:sum("majHjf"),dep12:sum("dep12")};
    const ot25Pay=ot25Hours*s.ot25,ot50Pay=ot50Hours*s.ot50,nonMajPay=nonMajHours*s.nonMaj;
    const cpDeduction=cpDays*s.cpDed,cpIndemnity=cpDays*s.cpPay;
    const seniorityBase=s.base+ot25Pay+ot50Pay+nonMajPay;
    const seniorityPay=seniorityBase*s.seniority/100;
    const items={base:s.base,taskBonusPay:s.taskBonus,cpIndemnity,cpDeduction,ot25Pay,ot50Pay,nonMajPay,seniorityPay,pltPay:counts.plt*s.plt,asPay:counts.as*s.as,gpjPay:counts.gpj*s.gpj,dimferPay:counts.dimfer*s.dimfer,majHjfPay:counts.majHjf*s.majHjf,dep12Pay:counts.dep12*s.dep12};
    const gross=s.base+s.taskBonus+cpIndemnity-cpDeduction+ot25Pay+ot50Pay+nonMajPay+seniorityPay+items.pltPay+items.asPay+items.gpjPay+items.dimferPay+items.majHjfPay+items.dep12Pay;
    const deductions={disability:gross*s.disability/100,health:s.health,ret1:gross*s.ret1/100,ret2:gross*s.ret2/100,ret3:gross*s.ret3/100,dialogue:gross*s.dialogue/100,csg1:gross*s.csg1/100,csg2:gross*s.csg2/100,hsExemption:-(ot25Pay+ot50Pay)*s.hsExempt/100};
    const totalDeductions=Object.values(deductions).reduce((a,b)=>a+b,0),reimbursement=counts.pext*s.pext,net=gross-totalDeductions+reimbursement;
    const fixedNet=(s.base*(1+s.seniority/100)+s.taskBonus)*(1-ratePct/100)-s.health;
    return {monthDays,weeks,fixedNet,counts,ot25Hours,ot50Hours,nonMajHours,cpDays,items,deductions,ot25Pay,ot50Pay,nonMajPay,gross,totalDeductions,reimbursement,net,totalHours:monthDays.reduce((a,d)=>a+(Number(d.tte)||0),0)};
  }
  const api={DEFAULTS,isoWeek,weekMondayFromKey,hoursFromTimes,calculate};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.SalaryCore=api;
})(typeof window!=="undefined"?window:globalThis);