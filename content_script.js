(function() {
  // Helper: visible text
  function getVisibleText() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    let text = '';
    while (node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent) continue;
      const style = window.getComputedStyle(parent);
      if (style && (style.visibility === 'hidden' || style.display === 'none')) continue;
      const t = node.textContent.trim();
      if (t) text += ' ' + t;
    }
    return text.replace(/\s+/g, ' ').trim();
  }

  // Helper: find buttons and links
  function collectInteractiveElements() {
    const els = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], a'));
    return els.map(el => {
      const rect = el.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
      return {
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.value || el.getAttribute('aria-label') || '').trim(),
        visible: !!visible,
        disabled: !!el.disabled,
        onclick: !!el.getAttribute('onclick')
      };
    });
  }

  // Helper: find checkboxes prechecked
  function findPrechecked() {
    const inputs = Array.from(document.querySelectorAll('input[type=checkbox], input[type=radio]'));
    return inputs.filter(i => i.checked).map(i => ({name: i.name || i.id || i.outerHTML.slice(0,100)}));
  }

  // Detection rules (simple, extendable)
  function analyzePage() {
    const text = getVisibleText().toLowerCase();
    const buttons = collectInteractiveElements();
    const prechecked = findPrechecked();

    const keywords = [
      'free trial', 'auto renew', 'auto-renew', 'cancel anytime', 'cancel anytime', 'only', 'last chance', 'don\'t miss', "don’t miss", 'keep my subscription', 'keep subscription', 'continue to', 'confirm', 'are you sure', 'please', 'just', 'only today'
    ];

    const suspiciousPhrases = [];
    keywords.forEach(k => { if (text.includes(k)) suspiciousPhrases.push(k); });

    // Confirmshaming detection: look for words that try to guilt
    const confirmshameWords = ['are you sure you want to leave', 'are you sure you want to cancel', 'don\'t leave', 'you\'re missing out', 'you will lose'];
    const confirmshameFound = confirmshameWords.filter(w => text.includes(w));

    // Cancel presence
    const hasCancel = /\b(cancel|unsubscribe|stop subscription|end trial)\b/.test(text);
    // Count visible cancel-like buttons
    const cancelButtons = buttons.filter(b => /cancel|unsubscribe|end trial|stop subscription/i.test(b.text));
    const visibleCancelButtons = cancelButtons.filter(b => b.visible && !b.disabled);

    // Hidden/obscure cancel detection heuristic
    const hiddenCancel = cancelButtons.length > 0 && visibleCancelButtons.length === 0;

    // Preselected auto-renew detection
    const precheckedCount = prechecked.length;

    // Button emphasis heuristic: is 'continue' more prominent than 'cancel' text existence
    const continueButtons = buttons.filter(b => /continue|keep|yes|accept|start trial|start subscription/i.test(b.text));
    const prominentContinue = continueButtons.length > visibleCancelButtons.length;

    // Build findings
    const findings = [];
    if (suspiciousPhrases.length) findings.push({type: 'suspicious_phrases', details: suspiciousPhrases});
    if (confirmshameFound.length) findings.push({type: 'confirmshaming', details: confirmshameFound});
    if (!hasCancel) findings.push({type: 'no_cancel_text', details: 'No obvious cancel/unsubscribe text found in visible text.'});
    if (hiddenCancel) findings.push({type: 'hidden_cancel', details: 'Cancel/unsubscribe exists but not visibly available (likely hidden or disabled).'});
    if (precheckedCount > 0) findings.push({type: 'prechecked_inputs', details: `${precheckedCount} preselected checkbox/radio inputs found.`});
    if (prominentContinue) findings.push({type: 'prominent_continue', details: 'Positive/affirmative action buttons (continue/keep) are more prominent than cancel options.'});

    // Simple score: start 100, subtract heuristics
    let score = 100;
    findings.forEach(f => {
      if (f.type === 'suspicious_phrases') score -= Math.min(20, f.details.length * 3);
      if (f.type === 'confirmshaming') score -= 25;
      if (f.type === 'no_cancel_text') score -= 30;
      if (f.type === 'hidden_cancel') score -= 25;
      if (f.type === 'prechecked_inputs') score -= Math.min(20, precheckedCount * 7);
      if (f.type === 'prominent_continue') score -= 15;
    });
    if (score < 0) score = 0;

    return {
      url: window.location.href,
      title: document.title,
      findings,
      score
    };
  }

  // Save analysis to chrome.storage for popup to view
  try {
    const report = analyzePage();
    chrome.storage.local.set({darkUxReport: report});
    // Also add a small overlay highlight toggle
    chrome.storage.local.set({lastAnalysisTime: Date.now()});
  } catch (e) {
    console.error('Dark UX Detector analysis error:', e);
  }

})();
