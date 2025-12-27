// Use local mock API by default for development
const API_BASE = location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'http://localhost:3000' : 'https://api.exchangerate.host';
const API_HEADERS = { 'x-api-key': 'demo-key' };
const spinnerEl = () => document.getElementById('spinner');
const resultCard = document.getElementById('resultCard');
const copyBtn = document.getElementById('copyResult');
const fromSel = document.getElementById('from');
const toSel = document.getElementById('to');
const amountIn = document.getElementById('amount');
const convertBtn = document.getElementById('convert');
const swapBtn = document.getElementById('swap');
const resultEl = document.getElementById('result');
const ratesList = document.getElementById('ratesList');

// store symbol descriptions for use in the UI
let symbolsMap = {};

function setLoading(state){
  convertBtn.disabled = state;
  amountIn.disabled = state;
  fromSel.disabled = state;
  toSel.disabled = state;
  swapBtn.disabled = state;
  const s = spinnerEl();
  const label = document.getElementById('convertLabel');
  if(s){
    if(state){ s.classList.remove('hidden'); label.textContent = 'Working…'; }
    else { s.classList.add('hidden'); label.textContent = 'Convert'; }
  }else{
    convertBtn.textContent = state ? 'Loading…' : 'Convert';
  }
}

function showMessage(msg){
  if(resultEl) resultEl.textContent = msg;
}

function updateResultDisplay(text){
  const el = document.getElementById('result');
  if(!el) return;
  el.textContent = text;
}

function copyResult(){
  const el = document.getElementById('result');
  if(!el) return;
  navigator.clipboard?.writeText(el.textContent || '')
    .then(()=>{ copyBtn.textContent = '✓'; setTimeout(()=>copyBtn.textContent='⧉',1200); })
    .catch(()=>{ copyBtn.textContent = '✕'; setTimeout(()=>copyBtn.textContent='⧉',1200); });
}

async function loadSymbols(){
  try{
    setLoading(true);
    const res = await fetch(`${API_BASE}/symbols`, { headers: API_HEADERS });
    const data = await res.json();
    if(!data || !data.symbols){
      throw new Error('Symbols not available');
    }
    const symbols = Object.keys(data.symbols);
    for(const s of symbols){
      const desc = data.symbols[s] && data.symbols[s].description ? data.symbols[s].description : '';
      symbolsMap[s] = desc;
      const o1 = document.createElement('option'); o1.value = s; o1.textContent = `${s} — ${desc}`;
      const o2 = document.createElement('option'); o2.value = s; o2.textContent = `${s} — ${desc}`;
      fromSel.appendChild(o1); toSel.appendChild(o2);
    }
    fromSel.value = 'USD'; toSel.value = 'EUR';
    return true;
  }catch(err){
    console.error('loadSymbols failed', err);
    // fallback minimal set
    const fallback = ['USD','EUR','GBP','JPY','AUD','CAD'];
    for(const s of fallback){
      symbolsMap[s] = s;
      const o1 = document.createElement('option'); o1.value = s; o1.textContent = `${s} — ${s}`;
      const o2 = document.createElement('option'); o2.value = s; o2.textContent = `${s} — ${s}`;
      fromSel.appendChild(o1); toSel.appendChild(o2);
    }
    fromSel.value = 'USD'; toSel.value = 'EUR';
    return false;
  }finally{
    setLoading(false);
  }
}

async function convert(){
  const from = fromSel.value, to = toSel.value, amt = parseFloat(amountIn.value||0);
  if(!amt || isNaN(amt) || amt<=0) return showMessage('Enter a valid amount');
  try{
    setLoading(true);
    updateResultDisplay('Converting…');
    const res = await fetch(`${API_BASE}/convert?from=${from}&to=${to}&amount=${amt}`, { headers: API_HEADERS });
    const data = await res.json();
    if(!data || typeof data.result === 'undefined'){
      console.error('convert failed', data);
      return updateResultDisplay('Conversion failed');
    }
    const formatted = `${Number(data.result).toLocaleString(undefined,{maximumFractionDigits:4})} ${to}`;
    updateResultDisplay(formatted);
  }catch(err){
    console.error('convert error', err);
    showMessage('Conversion error');
  }finally{
    setLoading(false);
  }
}

swapBtn.addEventListener('click', ()=>{[fromSel.value,toSel.value]=[toSel.value,fromSel.value]; loadPopular();});
convertBtn.addEventListener('click', convert);

async function loadPopular(){
  try{
    setLoading(true);
    const base = fromSel.value || 'USD';
    const resp = await fetch(`${API_BASE}/latest?base=${base}`, { headers: API_HEADERS });
    const data = await resp.json();
    if(!data || !data.rates){
      throw new Error('Rates unavailable');
    }
    const popular = ['USD','EUR','GBP','JPY','AUD','CAD','CNY','INR','BRL','ZAR'];
    ratesList.innerHTML = '';
      for(const p of popular){
      if(!data.rates[p]) continue;
      const c = document.createElement('div'); c.className='rateCard';
      const name = symbolsMap[p] || '';
      c.innerHTML = `<div class="cc">${p}</div><div class="name">${name}</div><div class="r">${(data.rates[p]).toFixed(4)}</div>`;
      c.addEventListener('click', ()=>{toSel.value = p; convert();});
      ratesList.appendChild(c);
    }
  }catch(err){
    console.error('loadPopular failed', err);
    ratesList.innerHTML = '<div class="rateCard">Rates not available</div>';
  }finally{
    setLoading(false);
  }
}

document.addEventListener('DOMContentLoaded', async ()=>{
  // initialise
  setLoading(true);
  const ok = await loadSymbols();
  await loadPopular();
  amountIn.value = '1';
  setLoading(false);
  // perform initial convert so UX shows result
  convert();

  // wire copy button
  try{ if(copyBtn) copyBtn.addEventListener('click', copyResult); }catch(e){}

  // Theme toggle: initialize from localStorage or prefers-color-scheme
  const themeToggle = document.getElementById('themeToggle');
  function applyTheme(theme){
    if(theme === 'light'){
      document.documentElement.classList.add('light-theme');
      if(themeToggle) { themeToggle.textContent = '☀️'; themeToggle.setAttribute('aria-pressed','true'); }
    }else{
      document.documentElement.classList.remove('light-theme');
      if(themeToggle) { themeToggle.textContent = '🌙'; themeToggle.setAttribute('aria-pressed','false'); }
    }
    try{ localStorage.setItem('theme', theme); }catch(e){}
  }

  const saved = localStorage.getItem('theme');
  if(saved){ applyTheme(saved); }
  else if(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches){ applyTheme('light'); }
  else { applyTheme('dark'); }

  if(themeToggle){
    themeToggle.addEventListener('click', ()=>{
      const current = document.documentElement.classList.contains('light-theme') ? 'light' : 'dark';
      applyTheme(current === 'light' ? 'dark' : 'light');
    });
  }
});

fromSel.addEventListener('change', ()=>{ loadPopular(); });
