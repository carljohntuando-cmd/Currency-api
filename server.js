const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Simple request rate limiter (per IP)
const limiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
app.use(limiter);

// Simple API key middleware (demo)
const DEMO_KEY = 'demo-key';
function requireApiKey(req, res, next){
  const key = req.header('x-api-key');
  if(!key || key !== DEMO_KEY){
    // allow GET from localhost for convenience
    const host = req.hostname || req.ip || '';
    if(req.method === 'GET' && (host === 'localhost' || host === '127.0.0.1' || req.ip === '::1')){
      return next();
    }
    return res.status(401).json({ error: 'Missing or invalid API key. Use x-api-key: demo-key for local testing.' });
  }
  next();
}

// Sample symbol metadata and sample rates (small dataset)
const SYMBOLS = {
  USD: { description: 'United States Dollar' },
  EUR: { description: 'Euro' },
  GBP: { description: 'British Pound' },
  JPY: { description: 'Japanese Yen' },
  AUD: { description: 'Australian Dollar' },
  CAD: { description: 'Canadian Dollar' },
  INR: { description: 'Indian Rupee' },
  CNY: { description: 'Chinese Yuan' }
};

// A very small historical dataset keyed by date for demo
const SAMPLE_RATES = {
  '2025-12-25': { base: 'USD', rates: { EUR: 0.92, GBP: 0.78, JPY: 136.5, AUD: 1.46, CAD: 1.34, INR: 83.2, CNY: 7.3 } },
  '2025-12-26': { base: 'USD', rates: { EUR: 0.915, GBP: 0.775, JPY: 135.9, AUD: 1.45, CAD: 1.335, INR: 83.5, CNY: 7.29 } },
};

// Today's rates (as latest)
const LATEST = { base: 'USD', date: '2025-12-27', rates: { EUR: 0.91, GBP: 0.77, JPY: 135.2, AUD: 1.44, CAD: 1.33, INR: 83.8, CNY: 7.28 } };

app.get('/', (req,res) => res.redirect('/docs'));

app.get('/docs', (req,res)=>{
  res.send(`<h1>Currency API (mock)</h1>
  <p>Available endpoints:</p>
  <ul>
    <li>GET /symbols</li>
    <li>GET /latest?base=USD</li>
    <li>GET /convert?from=USD&to=EUR&amount=1</li>
    <li>GET /historical/:date?base=USD</li>
    <li>GET /timeseries?start=2025-12-25&end=2025-12-27&base=USD</li>
  </ul>
  <p>For local testing use header <code>x-api-key: demo-key</code>.</p>`);
});

app.get('/symbols', requireApiKey, (req,res)=>{
  const payload = {};
  for(const k of Object.keys(SYMBOLS)) payload[k] = SYMBOLS[k];
  res.json({ symbols: payload });
});

app.get('/latest', requireApiKey, (req,res)=>{
  const base = (req.query.base || LATEST.base).toUpperCase();
  // for demo, if base is USD return LATEST, otherwise compute cross rates
  if(base === LATEST.base){
    return res.json({ base, date: LATEST.date, rates: LATEST.rates });
  }
  // compute cross rates simple: rate[to] = rateUSD[to] / rateUSD[base]
  const usdRates = LATEST.rates;
  if(!usdRates[base]){
    return res.status(400).json({ error: 'Unsupported base in demo dataset' });
  }
  const factor = usdRates[base];
  const rates = {};
  for(const k of Object.keys(usdRates)) rates[k] = +(usdRates[k] / factor).toFixed(6);
  rates[LATEST.base] = +(1 / factor).toFixed(6);
  res.json({ base, date: LATEST.date, rates });
});

app.get('/convert', requireApiKey, (req,res)=>{
  const from = (req.query.from || 'USD').toUpperCase();
  const to = (req.query.to || 'EUR').toUpperCase();
  const amount = parseFloat(req.query.amount || '1');
  if(isNaN(amount)) return res.status(400).json({ error: 'Invalid amount' });
  // Use latest for conversion by computing cross rate
  const usd = LATEST;
  if(from === usd.base){
    const rate = usd.rates[to];
    if(!rate) return res.status(400).json({ error: 'Unsupported currency' });
    return res.json({ query: { from, to, amount }, info: { rate }, result: +(amount * rate) });
  }
  // compute via USD
  const rateFrom = usd.rates[from];
  const rateTo = usd.rates[to];
  if(!rateFrom || !rateTo) return res.status(400).json({ error: 'Unsupported currency' });
  const cross = rateTo / rateFrom;
  return res.json({ query: { from, to, amount }, info: { rate: cross }, result: +(amount * cross) });
});

app.get('/historical/:date', requireApiKey, (req,res)=>{
  const date = req.params.date;
  const base = (req.query.base || 'USD').toUpperCase();
  const entry = SAMPLE_RATES[date];
  if(!entry) return res.status(404).json({ error: 'Date not found in demo dataset' });
  if(base === entry.base) return res.json({ base, date, rates: entry.rates });
  // convert base if needed
  const usdBase = entry.base;
  if(!entry.rates[base]) return res.status(400).json({ error: 'Unsupported base in demo dataset' });
  const factor = entry.rates[base];
  const rates = {};
  for(const k of Object.keys(entry.rates)) rates[k] = +(entry.rates[k] / factor).toFixed(6);
  rates[usdBase] = +(1 / factor).toFixed(6);
  res.json({ base, date, rates });
});

app.get('/timeseries', requireApiKey, (req,res)=>{
  const start = req.query.start; const end = req.query.end; const base = (req.query.base||'USD').toUpperCase();
  if(!start || !end) return res.status(400).json({ error: 'start and end required' });
  const out = { base, rates: {} };
  // very small demo: iterate SAMPLE_RATES keys between dates
  for(const d of Object.keys(SAMPLE_RATES).sort()){
    if(d >= start && d <= end){
      const entry = SAMPLE_RATES[d];
      if(base === entry.base){
        out.rates[d] = entry.rates;
      }else{
        const factor = entry.rates[base];
        if(!factor) continue;
        const converted = {};
        for(const k of Object.keys(entry.rates)) converted[k] = +(entry.rates[k] / factor).toFixed(6);
        converted[entry.base] = +(1/factor).toFixed(6);
        out.rates[d] = converted;
      }
    }
  }
  res.json(out);
});

app.listen(PORT, ()=> console.log(`Mock Currency API listening on http://localhost:${PORT} — demo key: ${DEMO_KEY}`));
