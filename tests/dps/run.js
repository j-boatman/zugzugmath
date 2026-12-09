// Offline DPS checks: node tests/dps/run.js
// Runs the page's own functions (read from web/index.html) on the recorded cases.
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../../web/index.html'),'utf8');
const line=p=>{const l=html.split('\n').find(x=>x.startsWith(p));if(!l)throw new Error('not found in page: '+p);return l};
const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('not found in page: '+a);return html.slice(i,j)};
const page=new Function([
  line('const CL='),line('const SP='),line('const BOSS='),line('const BUFFS='),line('const n='),
  block('/* Add buffs to armory stats','function renderDamage'),
  block('/* Auto-attack DPS against',"$('armName').value"),
  'return {CL,SP,armoryDps,dmgModel};'].join('\n'))();
const {cases,buffs}=require('./cases.json');
let pass=0,fail=0;
const check=(label,ok,detail)=>{ok?pass++:(fail++,console.log('FAIL',label,detail))};
const near=(a,b)=>Math.abs(a-b)<=0.05;
const specFor=(cls,name)=>{const l=page.SP[cls],f=l.find(x=>x[0]===name)||l.find(x=>x[0].startsWith(name))||l[0];
  return Object.assign({},page.CL[cls],f[2]||{},{name:f[0],role:f[1]})};
for(const c of cases){
  const d={stats:c.stats,gear:c.gear,talents:c.talents}; // shape the Worker returns
  const sp=specFor(c.class,c.spec),base=page.armoryDps(d,sp,c.class);
  if(c.expected===null){check(c.id+' declines',!base.dps&&!!base.why,JSON.stringify(base));continue}
  check(c.id+' base',near(base.dps,c.expected),`got ${base.dps}, expected ${c.expected}`);
  d.k=base.ks; // the page keeps this with the lookup, so buffs and swaps don't change the character's sheet scale
  const m=page.dmgModel(d,sp,c.class,buffs);
  check(c.id+' buffed',near(m.total,c.expectedBuffed),`got ${m.total}, expected ${c.expectedBuffed}`);
}
// Druid forms (Blizzard: auto-attack DPS is the weapon's DPS in Cat and Bear Form); expected values worked out separately
const drSt=cases.find(c=>c.id==='C16');
const bear=specFor('Druid','Feral (Bear)'),cat=specFor('Druid','Feral (Cat)');
check('druid bear is parried',near(page.armoryDps({stats:drSt.stats,gear:drSt.gear},bear,'Druid').dps,48.27),'');
check('druid cat is not',page.armoryDps({stats:drSt.stats,gear:drSt.gear},cat,'Druid').parry===0,'');
check('druid without a weapon declines',!!page.armoryDps({stats:drSt.stats,gear:[]},cat,'Druid').why,'');
check('druid restoration declines',!!page.armoryDps({stats:drSt.stats,gear:drSt.gear},specFor('Druid','Restoration'),'Druid').why,'');
// Edge cases with made-up inputs
const war=specFor('Warrior','Fury'),hun=specFor('Hunter','Marksmanship');
const g=(slot,weaponDps)=>({slot,weaponDps});
const run=(stats,gear,sp=war,cls='Warrior')=>page.armoryDps({stats,gear},sp,cls);
check('no main hand',!!run({attackPower:140},[]).why,'');
check('hunter without ranged',!!run({},[g('MAIN_HAND',40)],hun,'Hunter').why,'');
// Plain swing: 8% miss, 6.5% dodged, 40% glancing for 65%
const plain=run({attackPower:140},[g('MAIN_HAND',40)]);
check('no crit, hit or expertise',near(plain.dps,50*(1-0.08-0.065-0.14)),JSON.stringify(plain));
const capped=run({attackPower:140,meleeHit:50,expertise:20},[g('MAIN_HAND',40)]);
check('hit and expertise above cap',capped.miss===0&&capped.dodge===0&&near(capped.dps,50*0.86),JSON.stringify(capped));
const dual=run({attackPower:140},[g('MAIN_HAND',40),g('OFF_HAND',40)]);
check('dual wield',dual.miss===27&&near(dual.dps,50*(1-0.27-0.065-0.14)*1.5),JSON.stringify(dual));
const full=run({attackPower:140,meleeCrit:100},[g('MAIN_HAND',40),g('OFF_HAND',40)]);
check('crit cannot exceed what is left of the table',near(full.dps,50*(1-0.27-0.065-0.14+(1-0.27-0.065-0.4))*1.5),JSON.stringify(full));
const noAmmo=run({},[g('RANGED',40)],hun,'Hunter');
check('hunter without ammo data',noAmmo.noAmmo===true&&near(noAmmo.dps,40*0.92),JSON.stringify(noAmmo));
const saved=run({},[g('RANGED',40),{slot:'AMMO',ammoDps:10}],hun,'Hunter');
check('hunter with saved ammo',near(saved.dps,50*0.92),JSON.stringify(saved));
const base={attackPower:140},one=[g('MAIN_HAND',40)],swing=1-0.08-0.065-0.14;
const tank=run(base,one,specFor('Warrior','Protection'));
check('tank is parried',tank.parry===14&&near(tank.dps,50*(swing-0.14)),JSON.stringify(tank));
check('damage player is not parried',run(base,one).parry===0,'');
check('sheet damage scales the weapon',near(run({attackPower:140,mainHand:{dps:55}},one).dps,55*swing),'');
check('nonsense sheet damage is ignored',near(run({attackPower:140,mainHand:{dps:1}},one).dps,50*swing),'');
const flurry=page.armoryDps({stats:{attackPower:140,meleeCrit:24.8},gear:one,talents:[{name:'Flurry',text:'Increases your melee attack speed by 30% for your next 3 swings after dealing a melee critical strike.'}]},war,'Warrior');
check('flurry',near(flurry.dps,50*(swing+0.2)/(1-(1-0.8**3)*0.3/1.3)),JSON.stringify(flurry));
const sword={stats:base,gear:[Object.assign(g('MAIN_HAND',40),{subclass:'Sword'})],talents:[{name:'Weaponmaster',text:'Sword: Your successful melee attacks have a 5% chance to trigger an extra attack on the target.'}]};
check('sword extra attack',near(page.armoryDps(sword,war,'Warrior').dps,50*swing*(1+0.05*(1-0.145))),'');
sword.gear[0].subclass='Axe';
check('no extra attack with the wrong weapon',near(page.armoryDps(sword,war,'Warrior').dps,50*swing),'');
const quiver=run({rangedHaste:10},[g('RANGED',40)],hun,'Hunter');
check('quiver haste',near(quiver.dps,40*0.92*1.1),JSON.stringify(quiver));
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
