// theme.js: remembers the light/dark choice and the accent color on every page
(()=>{try{const r=document.documentElement,th=localStorage.getItem('salaryTheme'),a=JSON.parse(localStorage.getItem('salaryAccent')||'null');
if(th)r.dataset.theme=th;if(a){r.style.setProperty('--primary',a[0]);r.style.setProperty('--primary2',a[1])}}catch(e){}})();
