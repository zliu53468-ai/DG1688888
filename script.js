/*******************************
 * 百家樂 AI（持久化 + 暖啟動 + 下注建議 + 匯入匯出 + 分段訓練）
 * + 多機器人（DL / SP / Fusion / Backend）— 不改 HTML/CSS，不動登入邏輯
 *******************************/

// ==== UI 元素取得 ====
const loginContainer = document.querySelector('.login-container');
const passwordInput  = document.getElementById('password-input');
const loginBtn       = document.getElementById('login-btn');
const loginStatusEl  = document.getElementById('login-status');
const appContainer   = document.querySelector('.app-container');

const historyEl    = document.getElementById('history');
const probBEl      = document.getElementById('prob-B');
const probPEl      = document.getElementById('prob-P');
const probTEl      = document.getElementById('prob-T');
const suggestionEl = document.getElementById('suggestion');

const btnB = document.getElementById('btn-B');
const btnP = document.getElementById('btn-P');
const btnT = document.getElementById('btn-T');
const btnUndo = document.getElementById('btn-undo');
const btnReset = document.getElementById('btn-reset');

const currentCapitalEl = document.getElementById('current-capital');
const currentStakeEl   = document.getElementById('current-stake');
const lossStreakEl     = document.getElementById('loss-streak');

const setCapital5000Btn  = document.getElementById('set-capital-5000');
const setCapital10000Btn = document.getElementById('set-capital-10000');
const setCapital20000Btn = document.getElementById('set-capital-20000');
const setCapital30000Btn = document.getElementById('set-capital-30000');
const setCapital40000Btn = document.getElementById('set-capital-40000');
const setCapital50000Btn = document.getElementById('set-capital-50000');

const btnWin  = document.getElementById('btn-win');
const btnLose = document.getElementById('btn-lose');

// 匯入/匯出
const historyInputTextarea = document.getElementById('history-input-textarea');
const btnImportText = document.getElementById('btn-import-text');
const btnImportFile = document.getElementById('btn-import-file');
const fileInput      = document.getElementById('file-input');
const btnExportHistory = document.getElementById('btn-export-history');
const btnExportFull    = document.getElementById('btn-export-full');

// 模擬/重訓
const btnSimulate = document.getElementById('btn-simulate');
const btnRetrain  = document.getElementById('btn-retrain');

// ==== 全域狀態 ====
let gameHistory = [];
let aiPredictor = null;
let initialCapital = 10000;
let currentCapital = initialCapital;
let baseStake = 0;
let lastStake = 0;
let lossStreak = 0;
let isReadyToPredict = false;
let trainingAbort = false;

// ==== 常數 ====
//（保留你原本的數值）
const INITIAL_TRAINING_ITERS = 20000;
const INCREMENTAL_ITERS      = 4000;
const CHUNK_ITERS            = 500;
const THRESHOLD_BP           = 0.07; // 你原本的門檻（只看莊/閒差距≥7%）

// 🔹 多機器人設定（不改 UI）
const FUSION_INPUT = 4; // DL/SP 都看最近 4 手；與你原本一致
const FUSION_WEIGHTS = { DL: 0.6, SP: 0.4, XG: 0.0 }; // 未接 XGBOT 時 XG=0
const CONFIDENCE_MIN = 0.0; // 保持 0（不改你原本觀望邏輯）

// 後端 API URL
const BACKEND_URL = 'https://supposed-estrellita-3a88888789-b161d109.koyeb.app';

// localStorage Keys
const LS = {
  MODEL:   'bacc_ai_model_v1',
  HISTORY: 'bacc_ai_history_v1',
  META:    'bacc_ai_meta_v1'
};

// 內建預載牌路
const PRELOADED_HISTORY_DATA = `P P T B T B P B P P B B T B B P B B P B B T P B B T P B P B P B B T P T B B P P B P B P T P B B B P B B B B P P P B P B P B P B T P B B P B P T B B P B B P T T B P B B P P B P B P T P B P B P T T B P B B P B B P T T B P B B B B B P P B P B B P P P P P P B B T B T B P P P B P B P B P B T P B B P B B B P P B B P B B T P T B B P B P B P B B P B P T T B B B B P B B B P B T P P B B B P P P B P B P P P B P T B P B T B P B P P P P B P B P B T T B P P B P P B B P B P T P P P P B B B B B P B P B P B B P B P P B B T P B P B P B B B P B P B P T B P B P T B B P B B P P P B B P B T B T B P B P T P B B P P P B P B P B B T P B P B P B B B B P B B B B B P P P P P B P P P P P B P P B P B B P T B P B P P T P B B T B P T P B P B B P B B T P P P P T P T B B P B B P P P B P B P T P P T P P B P P B P P B P P T B P B
P P B B B B T T T B B B B B B P P P T P T B P P T P B P P B P P P P B P B P P B B P B B B B P P P P P T P B P P B T B B B B P B B B B B B P B P P B P P B P B B P B P B P P T P B P B B P P T B B P P B T T B P B B B T T B B P B T P B P B P P P B P B P P B P P P P B B P P T P B B P P B T B B P P P T P B T P B B P B B T T B B P B B P P P P B B P P T P B B P P B T B B P P P T P B T P B B P B B T T B B P B B B B B B P B T T P B B B P B B P B P B P B P P P P P P P B B B P T P B T B B B B T B P B B B B B B P B P B B P P B P P P P P B B B B B T B B P B P T P B P B B P B B B P P P B P P B P P B B P P B P B B B B B B B B P T P B P B P P B B P B P P T B B P P B B P B B T P P B T P B B P B P B P B B B B B P P P B B P P B T P P B T B P P P B B P B B B P B P P B B B B B P P T B B P P B P B P P P P B B P P B P P T P P P B P P P B B B P P B P B B T P B P P T P P P B B P P T P T B T P B P P B B P P P B B P P B P T P P P B B P P B P B P B B P T B P T T P T B T P T P T P P B B P P P P P`;

// ==== 小工具 ====
const setStatus = (msg) => (suggestionEl.innerHTML = msg);
const log = (...a) => console.log('[AI]', ...a);

function debounce(fn, ms = 300){
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ==== 資料處理 ====
function makeDataset(history, inputSize = 4){
  const ds = [];
  for (let i = 0; i < history.length - inputSize; i++){
    const x = history.slice(i, i + inputSize);
    const y = history[i + inputSize];
    const input = x.map(r => r === 'B' ? 1 : r === 'P' ? 0 : 0.5);
    let output;
    if (y === 'B') output = [1,0,0];
    else if (y === 'P') output = [0,1,0];
    else output = [0,0,1];
    ds.push({ input, output });
  }
  return ds;
}

// 分段訓練（不阻塞 UI）
function trainInChunks(nn, data, totalIters, chunkIters, onProgress, onDone){
  let done = 0;
  function step(){
    if (trainingAbort){ trainingAbort = false; onDone && onDone(); return; }
    const remain = totalIters - done;
    if (remain <= 0){ onDone && onDone(); return; }
    const iters = Math.min(remain, chunkIters);
    nn.train(data, { iterations: iters, errorThresh: 0.005, learningRate: 0.03, log: false });
    done += iters;
    onProgress && onProgress(done, totalIters);
    if (done < totalIters){
      (typeof requestIdleCallback === 'function')
        ? requestIdleCallback(step, { timeout: 50 })
        : setTimeout(step, 0);
    } else {
      onDone && onDone();
    }
  }
  step();
}

// ==== 資本控制 ====
function setInitialCapital(amount){
  initialCapital = amount;
  currentCapital = initialCapital;
  baseStake = initialCapital * 0.05;
  lastStake = baseStake;
  lossStreak = 0;
  updateUI();
}
function calculateStake(){
  const stakes = [0.05, 0.15, 0.3, 0.5];
  return lossStreak < stakes.length ? initialCapital * stakes[lossStreak] : 0;
}

// ==== 安全讀取輸出 ====
function readOutputAsArray(out){
  let arr;
  if (Array.isArray(out)) arr = out.slice(0,3);
  else if (out && typeof out === 'object') arr = Object.values(out).slice(0,3);
  else return { probs:[1/3,1/3,1/3], degenerate:true };

  arr = arr.map(v => Number.isFinite(+v) ? +v : 0);
  const sum = arr.reduce((a,b)=>a+b,0);
  if (sum > 0) return { probs:[arr[0]/sum, arr[1]/sum, arr[2]/sum], degenerate:false };
  return { probs:[1/3,1/3,1/3], degenerate:true };
}

// ==== 下注建議（保留你原本的 7% 差距規則與輸出樣式） ====
function renderAiBetSuggestion(probB, probP, probT, opts = {}){
  const stake = typeof opts.stake === 'number' ? opts.stake : null;
  const diff  = Math.abs(probB - probP);

  const pctB = (probB*100).toFixed(2);
  const pctP = (probP*100).toFixed(2);
  const pctT = (probT*100).toFixed(2);

  if (!(probB + probP + probT > 0)){
    suggestionEl.innerHTML = '輸出過低，暫以均分（觀望）';
    return;
  }

  if (diff >= THRESHOLD_BP){
    const side = probB > probP ? '莊' : '閒';
    const gap = (diff*100).toFixed(2);
    const sidePct = (Math.max(probB,probP)*100).toFixed(2);
    suggestionEl.innerHTML = `
      <div>莊家 ${pctB}% / 閒家 ${pctP}% / 和局 ${pctT}%</div>
      <div style="margin-top:6px;font-weight:700;">
        下注建議：<span style="padding:2px 8px;border-radius:10px;box-shadow:0 0 10px rgba(0,255,231,.55);">${side}</span>
        （優勢 ${gap}%｜${side} 機率 ${sidePct}%）
        ${stake !== null ? `｜建議下注金額：${stake.toFixed(2)}` : ''}
      </div>
    `;
  } else {
    suggestionEl.innerHTML = `
      <div>莊家 ${pctB}% / 閒家 ${pctP}% / 和局 ${pctT}%</div>
      <div style="margin-top:6px;font-weight:700;">下注建議：觀望（莊/閒差距 < 7%）</div>
    `;
  }
}

/* =========================
    這裡開始是「三個機器人」
    ========================= */

// 1) Deep Learning PredictionAI（取 NN 機率）
function dlPredictProbs(history){
  if (!aiPredictor || history.length < FUSION_INPUT) return null;
  const input = history.slice(-FUSION_INPUT).map(r => r==='B'?1 : r==='P'?0 : 0.5);
  let out;
  try { out = aiPredictor.run(input); }
  catch { return null; }
  const { probs:[b,p,t], degenerate } = readOutputAsArray(out);
  if (degenerate) return null;
  return { b, p, t, conf: Math.max(b,p), name: 'Deep Learning PredictionAI' };
}

// 2) Statistical Pattern RecognitionAI（n-gram + 平滑）
function statPredictProbs(history){
  const n = history.length;
  const K = Math.min(5, FUSION_INPUT); // 看 4～5 手
  if (n < K) return null;

  const tail = history.slice(-K).join('');
  let cnt = { B:1, P:1, T:1 }; // Laplace 平滑
  for (let i=0; i+K<n; i++){
    const key = history.slice(i, i+K).join('');
    const nxt = history[i+K];
    if (key === tail) cnt[nxt] = (cnt[nxt] || 0) + 1;
  }

  // 近期基準分佈（近 50 手）
  const recent = history.slice(-50);
  if (recent.length){
    const bR = recent.filter(x=>x==='B').length + 1;
    const pR = recent.filter(x=>x==='P').length + 1;
    const tR = recent.filter(x=>x==='T').length + 1;
    cnt.B += 0.5 * bR / recent.length;
    cnt.P += 0.5 * pR / recent.length;
    cnt.T += 0.2 * tR / recent.length;
  }

  let b = cnt.B, p = cnt.P, t = cnt.T;
  const s = b+p+t || 1; b/=s; p/=s; t/=s;
  return { b, p, t, conf: Math.max(b,p), name: 'Statistical Pattern RecognitionAI' };
}

// 3) Multi-Source Data FusionAI（DL+SP；若未來你接 XGBOT 可一併加權）
function fuseBots(models){
  const valid = models.filter(Boolean);
  if (!valid.length) return null;

  let sumW = 0, B=0, P=0, T=0;
  for (const m of valid){
    const base =
      m.name.includes('Deep') ? FUSION_WEIGHTS.DL :
      m.name.includes('Statistical') ? FUSION_WEIGHTS.SP :
      m.name.includes('XGBOT') ? FUSION_WEIGHTS.XG : 0;
    const w = base * Math.max(0.01, Math.min(1, m.conf || 0.5));
    sumW += w; B += w*m.b; P += w*m.p; T += w*m.t;
  }
  if (sumW === 0) return null;
  let b = B/sumW, p = P/sumW, t = T/sumW;

  // 正規化保險
  const s = b+p+t || 1; b/=s; p/=s; t/=s;
  return { b, p, t, conf: Math.max(b,p), name: 'Multi-Source Data FusionAI' };
}

// ==== 新增後端預測功能 ====
async function backendPredictProbs(history) {
    if (history.length < 3) return null; // 後端要求至少 3 筆歷史

    setStatus('AI 預測中... (呼叫後端)');
    try {
        const response = await fetch(`${BACKEND_URL}/predict`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ history: history }),
        });

        if (!response.ok) {
            console.error('Backend API error:', response.status, response.statusText);
            setStatus('後端預測失敗，嘗試本地模型。');
            return null;
        }

        const data = await response.json();
        if (data.error) {
            console.error('Backend API returned error:', data.error);
            setStatus('後端預測錯誤，嘗試本地模型。');
            return null;
        }
        return { b: data.probB, p: data.probP, t: data.probT, name: 'BackendAI' };
    } catch (e) {
        console.error('Error fetching from backend:', e);
        setStatus('連線後端失敗，嘗試本地模型。');
        return null;
    }
}

// ==== 預測（改成用「集成機率」餵給你原本的建議渲染函式） ====
async function predictNextResult(){ // <-- 函式設為非同步
    if (!aiPredictor){
        probBEl.textContent = probPEl.textContent = probTEl.textContent = '—';
        setStatus('AI 模組尚未載入');
        currentStakeEl.textContent = (calculateStake() || 0).toFixed(2);
        return;
    }
    if (!isReadyToPredict){
        probBEl.textContent = probPEl.textContent = probTEl.textContent = '—';
        setStatus('AI 訓練中…請稍候');
        currentStakeEl.textContent = (calculateStake() || 0).toFixed(2);
        return;
    }

    lastStake = calculateStake();
    currentStakeEl.textContent = lastStake.toFixed(2);

    let finalPrediction = null;

    // 優先嘗試從後端獲取預測 (後端要求至少 3 局歷史)
    if (gameHistory.length >= 3) {
        const backendResult = await backendPredictProbs(gameHistory); // 等待後端結果
        if (backendResult) {
            finalPrediction = backendResult;
        }
    }

    // 如果後端沒有提供預測，或者歷史不足以讓後端預測，則回退到本地多機器人融合邏輯
    // 本地融合至少需要 FUSION_INPUT (4) 局
    if (!finalPrediction && gameHistory.length >= FUSION_INPUT) {
        const dl = dlPredictProbs(gameHistory);
        const sp = statPredictProbs(gameHistory);
        finalPrediction = fuseBots([dl, sp]) || dl; // 如果融合失敗，退回使用 DL
    }

    // 如果所有預測方法都未能提供有效結果
    if (!finalPrediction) {
        probBEl.textContent = probPEl.textContent = probTEl.textContent = '—';
        if (gameHistory.length < FUSION_INPUT) { // 如果歷史不足本地預測的最低要求
            setStatus(`請累積至少 ${FUSION_INPUT} 局紀錄以啟用本地預測`);
        } else {
            setStatus('未能獲取有效預測 (後端或本地模型錯誤)');
        }
        return;
    }

    // 如果歷史局數少於 15，顯示「—」並建議觀望
    if (gameHistory.length <= 15) {
        probBEl.textContent = probPEl.textContent = probTEl.textContent = '—';
        setStatus(`累計局數 ${gameHistory.length} 局，建議觀望`);
        return;
    }

    // 用最終的預測結果顯示與出建議
    const { b:probB, p:probP, t:probT } = finalPrediction;
    probBEl.textContent = (probB*100).toFixed(2);
    probPEl.textContent = (probP*100).toFixed(2);
    probTEl.textContent = (probT*100).toFixed(2);
    renderAiBetSuggestion(probB, probP, probT, { stake: lastStake });
}

// ==== UI 操作 ====
function handleWin(){ currentCapital += lastStake; lossStreak = 0; lastStake = calculateStake(); updateUI(); }
function handleLose(){ currentCapital -= lastStake; lossStreak++;    lastStake = calculateStake(); updateUI(); }

function handleResult(result){
  gameHistory.push(result);
  saveHistoryDebounced();
  updateUI();
  incrementalTrainWithSession();
}
function handleUndo(){
  if (gameHistory.length){
    gameHistory.pop();
    saveHistoryDebounced();
    updateUI();
  }
}
function handleReset(){
  gameHistory = [];
  lossStreak = 0;
  currentCapital = initialCapital;
  lastStake = baseStake;
  saveHistoryDebounced();
  updateUI();
}
function updateUI(){
  historyEl.textContent = gameHistory.length ? gameHistory.join(' ') : '—';
  currentCapitalEl.textContent = currentCapital.toFixed(2);
  lossStreakEl.textContent = lossStreak;
  predictNextResult(); // 此處呼叫 predictNextResult 會等待其完成
}
function handleCapitalButtonClick(e){
  document.querySelectorAll('.button-group.capital-buttons .neon-btn').forEach(btn => btn.classList.remove('active'));
  e.target.classList.add('active');
  setInitialCapital(parseInt(e.target.textContent.replace(/,/g,''),10));
}

// ==== 匯入 ====
function importHistory(newHistoryArray){
  const clean = newHistoryArray.filter(x => ['B','P','T'].includes(x));
  const combined = [...gameHistory, ...clean];
  gameHistory = combined.slice(-10000);
  saveHistoryDebounced();
  incrementalTrainWithSession();
  updateUI();
}
function handleImportText(){
  const text = historyInputTextarea.value.toUpperCase().trim();
  const arr = text.split(/\s+|(?=[BPT])/).filter(Boolean);
  if (arr.length){
    importHistory(arr);
    historyInputTextarea.value = '';
    setStatus(`已成功匯入 ${arr.length} 筆牌路數據。`);
  } else setStatus('請輸入有效的牌路數據（例如：B P B T）');
}
function handleImportFile(e){
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try{
      const data = JSON.parse(ev.target.result);
      if (data.model && data.history){
        if (aiPredictor){
          aiPredictor.fromJSON(data.model);
          isReadyToPredict = true;
          gameHistory = data.history || [];
          saveHistory(); saveModel();
          setStatus('已成功匯入完整學習資料，模型已恢復。');
          updateUI();
        } else {
          setStatus('AI 模組尚未初始化，無法匯入完整學習資料。');
        }
      } else if (Array.isArray(data)){
        importHistory(data);
        setStatus(`已從檔案成功匯入 ${data.length} 筆牌路數據。`);
      } else {
        setStatus('檔案格式不正確，請匯入有效的 JSON 陣列或完整學習資料檔。');
      }
    } catch(err){
      log('File read error:', err);
      setStatus('檔案讀取失敗或格式錯誤，請檢查檔案。');
    }
  };
  reader.readAsText(file);
}

// ==== 持久化 ====
function saveHistory(){
  try{ localStorage.setItem(LS.HISTORY, JSON.stringify(gameHistory.slice(-10000))); }
  catch(e){ log('saveHistory error', e); }
}
const saveHistoryDebounced = debounce(saveHistory, 300);

function saveModel(){
  try{
    if (!aiPredictor) return;
    const json = aiPredictor.toJSON();
    localStorage.setItem(LS.MODEL, JSON.stringify(json));
    localStorage.setItem(LS.META, JSON.stringify({ savedAt: Date.now() }));
  }catch(e){ log('saveModel error', e); }
}
const saveModelDebounced = debounce(saveModel, 600);

function loadHistory(){
  try{
    const raw = localStorage.getItem(LS.HISTORY);
    gameHistory = raw ? JSON.parse(raw) : [];
  }catch(e){
    gameHistory = []; log('loadHistory error', e);
  }
}

// ==== 初始化/訓練 ====
function loadModelAndInitialTrain(){
  isReadyToPredict = false;
  setStatus('AI 訓練中...請稍候（初次訓練較久）');

  const preloadedHistory = PRELOADED_HISTORY_DATA.trim().split(/\s+/).filter(Boolean);
  const preloadedDataset = makeDataset(preloadedHistory);

  aiPredictor = new brain.NeuralNetwork({
    activation: 'leaky-relu',
    hiddenLayers: [8,8]
  });

  const localModelRaw = localStorage.getItem(LS.MODEL);
  if (localModelRaw){
    try{
      const json = JSON.parse(localModelRaw);
      aiPredictor.fromJSON(json);
      isReadyToPredict = true;
      setStatus('已載入本地模型（熱啟動完成）');
      updateUI();
      return;
    }catch(e){
      log('本地模型載入失敗，將重新訓練:', e);
    }
  }

  trainInChunks(
    aiPredictor, preloadedDataset, INITIAL_TRAINING_ITERS, CHUNK_ITERS,
    (done, total) => setStatus(`AI 訓練中... ${(done/total*100).toFixed(1)}%`),
    () => {
      isReadyToPredict = true;
      setStatus('初始訓練完成！模型已為您準備就緒。');
      saveModel();
      updateUI();
    }
  );
}

function incrementalTrainWithSession(){
  const combined = gameHistory.slice();
  if (combined.length < 8) return;
  const ds = makeDataset(combined);
  setStatus('增量訓練中… 0%');
  trainInChunks(
    aiPredictor, ds, INCREMENTAL_ITERS, CHUNK_ITERS,
    (done, total) => setStatus(`增量訓練中… ${(done/total*100).toFixed(1)}%`),
    () => { setStatus('增量訓練完成 ✅'); saveModelDebounced(); predictNextResult(); }
  );
}

// 匯出
function downloadFile(filename, data){
  const blob = new Blob([data], { type:'application/json' });
  const url  = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
function exportCurrentHistory(){
  const data = JSON.stringify(gameHistory, null, 2);
  const date = new Date().toISOString().slice(0,10);
  downloadFile(`牌路歷史_${date}.json`, data);
  setStatus('已匯出當前牌路歷史。');
}
function exportFullModel(){
  if (!aiPredictor){ setStatus('AI 模組尚未初始化，無法匯出完整學習資料。'); return; }
  try{
    const modelJson = aiPredictor.toJSON();
    const exportData = { model: modelJson, history: gameHistory };
    const data = JSON.stringify(exportData, null, 2);
    const date = new Date().toISOString().slice(0,10);
    downloadFile(`百家樂AI_完整學習資料_${date}.json`, data);
    setStatus('已匯出完整學習資料。');
  }catch(e){
    log('Export full model error:', e);
    setStatus('匯出完整學習資料時發生錯誤。');
  }
}

// 隨機模擬 & 重訓
function simulateRandomGame(){
  const probs = [{r:'B', p:0.4586}, {r:'P', p:0.4462}, {r:'T', p:0.0952}];
  const hands = Math.floor(Math.random()*(150-50+1))+50;
  const newHistory = [];
  for (let i=0;i<hands;i++){
    const rand = Math.random(); let sum = 0;
    for (const prob of probs){ sum += prob.p; if (rand <= sum){ newHistory.push(prob.r); break; } }
  }
  gameHistory = [];
  importHistory(newHistory);
  setStatus(`已生成 ${hands} 局隨機牌路，正在重新訓練 AI。`);
  retrainAI(true);
}
function retrainAI(isFromSimulate = false){
  trainingAbort = true;
  localStorage.removeItem(LS.MODEL);
  if (!isFromSimulate) handleReset();
  loadModelAndInitialTrain();
}

// 初始化入口（登入後呼叫）
function initializeSystem(){
  if (typeof brain === 'undefined'){ setTimeout(initializeSystem, 100); return; }
  setInitialCapital(initialCapital);
  loadHistory();
  loadModelAndInitialTrain();
  updateUI();
}

// ==== 登入（保留你的密碼） ====
const validPasswords = ['pp0213','pp021115','pp03561','pp078954','pp09548'];
function checkPassword(){
  const entered = passwordInput.value.trim();
  if (validPasswords.includes(entered)){
    loginContainer.style.display = 'none';
    appContainer.style.display = 'flex';
    initializeSystem();
  } else {
    loginStatusEl.textContent = '密碼錯誤，請重新輸入';
    loginStatusEl.style.color = '#ff6347';
  }
}

// ==== 事件繫結 ====
loginBtn.addEventListener('click', checkPassword);
passwordInput.addEventListener('keypress', e => { if (e.key === 'Enter') checkPassword(); });

btnB.addEventListener('click', () => handleResult('B'));
btnP.addEventListener('click', () => handleResult('P'));
btnT.addEventListener('click', () => handleResult('T'));
btnUndo.addEventListener('click', handleUndo);
btnReset.addEventListener('click', handleReset);
btnWin.addEventListener('click', handleWin);
btnLose.addEventListener('click', handleLose);

[
  setCapital5000Btn,setCapital10000Btn,setCapital20000Btn,
  setCapital30000Btn,setCapital40000Btn,setCapital50000Btn
].forEach(btn => btn && btn.addEventListener('click', handleCapitalButtonClick));

btnImportText.addEventListener('click', handleImportText);
btnImportFile.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleImportFile);
btnExportHistory.addEventListener('click', exportCurrentHistory);
btnExportFull.addEventListener('click', exportFullModel);

btnSimulate.addEventListener('click', simulateRandomGame);
btnRetrain.addEventListener('click', () => retrainAI(false));

// 頁面卸載前保險保存
window.addEventListener('beforeunload', () => { try{ saveHistory(); saveModel(); }catch(_){} });