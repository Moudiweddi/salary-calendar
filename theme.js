// theme.js: remembers the light/dark choice and the accent color on every page
(()=>{try{const r=document.documentElement,th=localStorage.getItem('salaryTheme');let a=JSON.parse(localStorage.getItem('salaryAccent')||'null');
// v3.6: older accent colours had weak contrast with white text, so map them to the new ones
const OLD={'#5b6cff':['#2f55d4','#5b3fd6'],'#0ea5a4':['#0b7a75','#0e6ba8'],'#f43f5e':['#c2255c','#b4430f'],'#16a34a':['#15803d','#3f6212'],'#f59e0b':['#b45309','#b91c1c']};
if(a&&OLD[a[0]]){a=OLD[a[0]];localStorage.setItem('salaryAccent',JSON.stringify(a))}
if(th)r.dataset.theme=th;if(a){r.style.setProperty('--primary',a[0]);r.style.setProperty('--primary2',a[1])}}catch(e){}})();
