// popup.js

function renderReport(report) {
  const summaryEl = document.getElementById('summary');
  const scoreEl = document.getElementById('scoreBox');
  const findingsEl = document.getElementById('findings');

  if (!report) {
    summaryEl.textContent = 'No analysis found for this page. Open a subscription page and reload the popup.';
    scoreEl.textContent = '';
    findingsEl.innerHTML = '';
    return;
  }

  summaryEl.textContent = `Page: ${report.title}`;
  scoreEl.textContent = `Transparency score: ${report.score}/100`;

  findingsEl.innerHTML = '';
  if (!report.findings || report.findings.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No suspicious patterns detected (basic checks).';
    findingsEl.appendChild(li);
  } else {
    report.findings.forEach(f => {
      const li = document.createElement('li');
      li.textContent = `${f.type.replace(/_/g,' ')} — ${typeof f.details === 'string' ? f.details : JSON.stringify(f.details)}`;
      findingsEl.appendChild(li);
    });
  }
}

// On load, fetch last report
window.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['darkUxReport'], (res) => {
    renderReport(res.darkUxReport);
  });

  document.getElementById('highlightBtn').addEventListener('click', () => {
    // ask content script to highlight suspicious phrases by injecting a temporary overlay
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (!tabs[0]) return;
      chrome.scripting.executeScript({
        target: {tabId: tabs[0].id},
        func: () => {
          // inject highlight overlay: find suspicious keywords and mark
          const keywords = ['free trial', 'auto renew', 'cancel anytime', 'don\'t miss', 'only today', 'keep subscription', 'continue'];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
          const matches = [];
          while (walker.nextNode()) {
            const node = walker.currentNode;
            const text = node.nodeValue;
            if (!text) continue;
            keywords.forEach(k => {
              const idx = text.toLowerCase().indexOf(k.toLowerCase());
              if (idx !== -1) {
                matches.push({node, k, idx});
              }
            });
          }
          // Wrap matches safely
          matches.forEach(m => {
            const node = m.node;
            const text = node.nodeValue;
            const k = m.k;
            const re = new RegExp(k, 'ig');
            const span = document.createElement('span');
            span.className = 'darkux-highlight';
            span.style.background = 'yellow';
            span.style.padding = '2px';
            span.style.borderRadius = '3px';
            const replaced = text.replace(re, (match) => `@@DARKUX_START@@${match}@@DARKUX_END@@`);
            const parts = replaced.split('@@DARKUX_START@@');
            const frag = document.createDocumentFragment();
            parts.forEach(p => {
              if (!p) return;
              if (p.includes('@@DARKUX_END@@')) {
                const [matchText, rest] = p.split('@@DARKUX_END@@');
                const highlight = document.createElement('span');
                highlight.textContent = matchText;
                highlight.style.background = 'yellow';
                highlight.style.padding = '2px';
                highlight.style.borderRadius = '3px';
                frag.appendChild(highlight);
                if (rest) frag.appendChild(document.createTextNode(rest));
              } else {
                frag.appendChild(document.createTextNode(p));
              }
            });
            node.parentNode.replaceChild(frag, node);
          });
          // add a small CSS cleanup button
          let btn = document.getElementById('darkuxCleanupBtn');
          if (!btn) {
            btn = document.createElement('button');
            btn.id = 'darkuxCleanupBtn';
            btn.textContent = 'Remove Highlights';
            Object.assign(btn.style, {position: 'fixed', right: '8px', bottom: '8px', zIndex: 999999, padding: '8px', background: '#fff', border: '1px solid #ccc'});
            btn.onclick = () => location.reload();
            document.body.appendChild(btn);
          }
        }
      });
    });
  });

  document.getElementById('reportBtn').addEventListener('click', () => {
    alert('Thanks! In a complete app we would send this report to a crowd-sourced database. For the hackathon, take a screenshot and file an issue.');
  });
});
