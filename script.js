let allProblems = [];
let solvedProblems = new Set();
let currentDiv = 'all';
let currentLetter = 'all';
let solveFilter = 'all';

const CACHE_KEY = 'cf_problems_data';

window.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    const savedHandle = localStorage.getItem('cf_handle');
    if (savedHandle) {
        document.getElementById('handle-input').value = savedHandle;
        linkHandle();
    }
    fetchData(); 
});

function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const target = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('theme', target);
}

async function forceRefresh() {
    console.log("Syncing fresh data...");
    const btn = document.querySelector('.sync-btn');
    btn.innerText = "Syncing...";
    btn.style.opacity = "0.5";
    
    localStorage.removeItem(CACHE_KEY);
    
    await fetchData();
    
    btn.innerText = "Sync Data";
    btn.style.opacity = "1";
}

async function fetchData() {
    try {
        const cached = localStorage.getItem(CACHE_KEY);
        let pData, cData;

        if (cached) {
            const parsed = JSON.parse(cached);
            pData = parsed.pData;
            cData = parsed.cData;
        } else {
            const [pRes, cRes] = await Promise.all([
                fetch('https://codeforces.com/api/problemset.problems'),
                fetch('https://codeforces.com/api/contest.list?gym=false')
            ]);
            pData = await pRes.json();
            cData = await cRes.json();
            
            localStorage.setItem(CACHE_KEY, JSON.stringify({ pData, cData }));
        }

        const cmap = {};
        cData.result.forEach(c => cmap[c.id] = c.name);

        allProblems = pData.result.problems.map(p => ({
            ...p,
            cName: cmap[p.contestId] || `Contest ${p.contestId}`,
            cat: classify(cmap[p.contestId]),
            letter: p.index.replace(/[0-9]/g, '').toUpperCase(),
            key: `${p.contestId}${p.index}`
        })).sort((a, b) => b.contestId - a.contestId);
        
        render();
    } catch (e) { 
        console.error("API Error:", e);
        alert("Codeforces API is busy. Please wait 1 minute and try Sync again.");
    }
}

function classify(name) {
    if (!name) return 'other';
    const n = name.toLowerCase();
    if (n.includes('educational')) return 'edu';
    if (n.includes('div. 1') && n.includes('div. 2')) return 'div12';
    if (n.includes('div. 1')) return 'div1';
    if (n.includes('div. 2')) return 'div2';
    if (n.includes('div. 3')) return 'div3';
    if (n.includes('div. 4')) return 'div4';
    if (n.includes('global') || n.includes('hello') || n.includes('goodbye')) return 'global';
    return 'other';
}

async function linkHandle() {
    const handle = document.getElementById('handle-input').value.trim();
    if (!handle) return;
    try {
        const res = await fetch(`https://codeforces.com/api/user.status?handle=${handle}`);
        const data = await res.json();
        if (data.status === 'OK') {
            solvedProblems.clear();
            data.result.forEach(s => { 
                if (s.verdict === 'OK') solvedProblems.add(`${s.problem.contestId}${s.problem.index}`); 
            });
            localStorage.setItem('cf_handle', handle);
            render();
        }
    } catch (e) { console.error(e); }
}

function selectDiv(d) {
    currentDiv = d;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.div === d));
    render();
}

function selectLetter(l) { currentLetter = l; render(); }

function setSolveFilter(f) {
    solveFilter = f;
    document.querySelectorAll('.tab').forEach(p => p.classList.toggle('active', p.dataset.solve === f));
    render();
}

function render() {
    let filtered = allProblems.filter(p => currentDiv === 'all' || p.cat === currentDiv);
    
    const letters = [...new Set(filtered.map(p => p.letter))].filter(l => l.length === 1).sort();
    const grid = document.getElementById('letter-grid');
    if (grid) {
        grid.innerHTML = `<button class="letter-btn ${currentLetter==='all'?'active':''}" onclick="selectLetter('all')">★</button>`;
        letters.forEach(l => {
            grid.innerHTML += `<button class="letter-btn ${currentLetter===l?'active':''}" onclick="selectLetter('${l}')">${l}</button>`;
        });
    }

    if (currentLetter !== 'all') filtered = filtered.filter(p => p.letter === currentLetter);
    if (solveFilter === 'solved') filtered = filtered.filter(p => solvedProblems.has(p.key));
    if (solveFilter === 'unsolved') filtered = filtered.filter(p => !solvedProblems.has(p.key));

    document.getElementById('stat-total').innerText = filtered.length;
    const rated = filtered.filter(p => p.rating);
    document.getElementById('stat-avg').innerText = rated.length ? Math.round(rated.reduce((a,b) => a + b.rating, 0) / rated.length) : 0;

    let html = "";
    filtered.forEach(p => {
        const solved = solvedProblems.has(p.key);
        html += `<tr class="${solved ? 'is-solved' : ''}">
            <td style="color:var(--text-dim); font-size: 11px; font-weight:bold;">${p.contestId}${p.index}</td>
            <td>
                <a class="prob-title" href="https://codeforces.com/problemset/problem/${p.contestId}/${p.index}" target="_blank">
                    ${solved ? '✔️ ' : ''}${p.name}
                </a>
                <span class="prob-sub">${p.cName}</span>
            </td>
            <td><span class="rating-pill">${p.rating || '---'}</span></td>
        </tr>`;
    });
    document.getElementById('problem-body').innerHTML = html;
}