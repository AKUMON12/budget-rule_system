
/* ==========================================================================
   1. BUDGET SCHEMA (Easy to edit — add, rename, or remove items here)
   ========================================================================== */
const BUDGET_SCHEMA = [
    {
        id: 'needs',
        title: 'Needs',
        ratio: 0.50,
        percentLabel: '50%',
        items: [
            { id: 'housing', label: 'Housing' },
            { id: 'utilities', label: 'Utilities' },
            { id: 'insurance', label: 'Insurance' },
            { id: 'groceries', label: 'Groceries' },
            { id: 'healthcare', label: 'Healthcare' },
            { id: 'transportation', label: 'Transportation' },
            { id: 'personal_care', label: 'Personal Care' }
        ]
    },
    {
        id: 'wants',
        title: 'Wants',
        ratio: 0.30,
        percentLabel: '30%',
        items: [
            { id: 'amusement', label: 'Amusement' },
            { id: 'shopping', label: 'Shopping' },
            { id: 'dining_out', label: 'Dining Out' },
            {
                id: 'subscriptions',
                label: 'Subscriptions',
                note: 'incl. Google Gemini ₱1,100',
                defaultEstimate: 1100
            }
        ]
    },
    {
        id: 'savings',
        title: 'Savings',
        ratio: 0.20,
        percentLabel: '20%',
        items: [
            { id: 'retirement', label: 'Retirement' },
            { id: 'investing', label: 'Investing' },
            { id: 'emergencies', label: 'Emergencies' },
            { id: 'debt_payoff', label: 'Debt Pay-off' }
        ]
    }
];

/* ==========================================================================
   2. STATE
   - salary: Whole income amount
   - plan: Auto-balanced values per item
   - pinned: Items manually edited by the user in the Plan column
   - estimate: Independent manual estimate values per item
   ========================================================================== */
const state = {
    salary: 0,
    plan: {},
    pinned: {},
    estimate: {}
};

BUDGET_SCHEMA.forEach(bucket => {
    bucket.items.forEach(item => {
        state.plan[item.id] = 0;
        state.pinned[item.id] = false;
        state.estimate[item.id] = item.defaultEstimate || 0;
    });
});

/* ==========================================================================
   3. FORMATTING HELPERS
   ========================================================================== */
const pesoFormatter = new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

function formatPeso(amount) {
    return '₱' + pesoFormatter.format(amount);
}

function formatInputNumber(amount) {
    if (!amount || amount === 0) return '';
    return amount.toLocaleString('en-PH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

function parseNumber(str) {
    const cleaned = String(str).replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) && num >= 0 ? num : 0;
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ==========================================================================
   4. OPTION A: EVEN-SPLIT REBALANCE WITH PINNING
   Unpinned items evenly share (Target - Sum of Pinned Items).
   The last unpinned item absorbs any centavo rounding remainder.
   If Pinned Sum > Target, unpinned items floor at 0.
   ========================================================================== */
function rebalanceBucket(bucketId) {
    const bucket = BUDGET_SCHEMA.find(b => b.id === bucketId);
    if (!bucket) return;

    const target = Math.round(state.salary * bucket.ratio * 100) / 100;
    const pinnedItems = bucket.items.filter(item => state.pinned[item.id]);
    const unpinnedItems = bucket.items.filter(item => !state.pinned[item.id]);

    const pinnedSum = pinnedItems.reduce((sum, item) => sum + (state.plan[item.id] || 0), 0);
    const remaining = Math.round((target - pinnedSum) * 100) / 100;

    if (unpinnedItems.length === 0) {
        return;
    }

    if (remaining <= 0) {
        unpinnedItems.forEach(item => {
            state.plan[item.id] = 0;
        });
        return;
    }

    const count = unpinnedItems.length;
    const equalShare = Math.floor((remaining / count) * 100) / 100;
    let distributed = 0;

    unpinnedItems.forEach((item, index) => {
        if (index === count - 1) {
            state.plan[item.id] = Math.round((remaining - distributed) * 100) / 100;
        } else {
            state.plan[item.id] = equalShare;
            distributed += equalShare;
        }
    });
}

function rebalanceAllBuckets() {
    BUDGET_SCHEMA.forEach(bucket => rebalanceBucket(bucket.id));
}

/* ==========================================================================
   5. RENDER THE 3 SEPARATED LEDGER COLUMNS
   ========================================================================== */
function renderLedgerGrid() {
    const grid = document.getElementById('ledgerGrid');
    grid.innerHTML = '';

    BUDGET_SCHEMA.forEach(bucket => {
        const col = document.createElement('section');
        col.className = 'ledger-column';
        col.dataset.bucket = bucket.id;

        const rowsHtml = bucket.items.map(item => {
            const estVal = state.estimate[item.id] ? formatInputNumber(state.estimate[item.id]) : '';
            const noteHtml = item.note ? `<span class="row-note">${item.note}</span>` : '';

            return `
            <div class="ledger-row" data-row-id="${item.id}">
              <div class="row-info">
                <div class="row-label-line">
                  <label class="row-label" for="plan-${item.id}">${item.label}</label>
                  <span class="pin-indicator" id="pin-${item.id}" hidden>Pinned</span>
                </div>
                ${noteHtml}
              </div>

              <div class="field-stack">
                <div class="row-input-wrap" id="plan-wrap-${item.id}">
                  <span class="row-currency">&#8369;</span>
                  <input
                    type="text"
                    inputmode="decimal"
                    class="row-input tabular"
                    id="plan-${item.id}"
                    data-type="plan"
                    data-bucket="${bucket.id}"
                    data-item="${item.id}"
                    placeholder="0.00"
                    autocomplete="off"
                  />
                </div>
                <span class="beyond-msg" id="beyond-${item.id}" hidden>Beyond target</span>
              </div>

              <div class="field-stack">
                <div class="row-input-wrap">
                  <span class="row-currency">&#8369;</span>
                  <input
                    type="text"
                    inputmode="decimal"
                    class="row-input tabular"
                    id="est-${item.id}"
                    data-type="estimate"
                    data-bucket="${bucket.id}"
                    data-item="${item.id}"
                    value="${estVal}"
                    placeholder="0.00"
                    autocomplete="off"
                  />
                </div>
              </div>
            </div>
          `;
        }).join('');

        col.innerHTML = `
          <div class="col-header">
            <div class="col-title-row">
              <h2 class="col-title">${bucket.title}</h2>
              <span class="col-share">${bucket.percentLabel}</span>
            </div>

            <div class="col-metrics">
              <div class="metric-cell">
                <span class="metric-label">Target</span>
                <span class="metric-val tabular" id="target-${bucket.id}">&#8369;0.00</span>
              </div>
              <div class="metric-cell">
                <span class="metric-label">Est. Total</span>
                <span class="metric-val tabular" id="est-total-${bucket.id}">&#8369;0.00</span>
              </div>
              <div class="metric-cell right">
                <span class="metric-label" id="rem-label-${bucket.id}">Remaining</span>
                <span class="metric-val tabular" id="rem-${bucket.id}">&#8369;0.00</span>
              </div>
            </div>

            <div class="col-progress-track">
              <div class="col-progress-fill" id="progress-${bucket.id}"></div>
            </div>

            <div class="col-action-row">
              <span id="pct-${bucket.id}">0% of target est.</span>
              <button type="button" class="text-action" data-reset-bucket="${bucket.id}">Reset split</button>
            </div>
          </div>

          <div class="col-subhead">
            <span>Category</span>
            <span>Plan</span>
            <span>Estimate</span>
          </div>

          <div class="col-rows">
            ${rowsHtml}
          </div>
        `;

        grid.appendChild(col);
    });
}

/* ==========================================================================
   6. UPDATE UI CALCULATIONS & BEYOND-TARGET WARNINGS
   ========================================================================== */
function updateCalculations(activeInputId = null) {
    let grandPlan = 0;
    let grandEst = 0;

    // Top salary target readouts
    document.getElementById('targetNeeds').textContent = formatPeso(state.salary * 0.50);
    document.getElementById('targetWants').textContent = formatPeso(state.salary * 0.30);
    document.getElementById('targetSavings').textContent = formatPeso(state.salary * 0.20);

    BUDGET_SCHEMA.forEach(bucket => {
        const target = Math.round(state.salary * bucket.ratio * 100) / 100;
        const planSum = bucket.items.reduce((sum, item) => sum + (state.plan[item.id] || 0), 0);
        const estSum = bucket.items.reduce((sum, item) => sum + (state.estimate[item.id] || 0), 0);

        grandPlan += planSum;
        grandEst += estSum;

        // Check if pinned/entered Plan values exceed the bucket target
        const pinnedSum = bucket.items
            .filter(item => state.pinned[item.id])
            .reduce((sum, item) => sum + (state.plan[item.id] || 0), 0);
        const planBeyondTarget = state.salary > 0 && pinnedSum - target > 0.009;

        // Update each row's Plan input, pin label, and Beyond target warning
        bucket.items.forEach(item => {
            const planInput = document.getElementById(`plan-${item.id}`);
            const planWrap = document.getElementById(`plan-wrap-${item.id}`);
            const pinBadge = document.getElementById(`pin-${item.id}`);
            const beyondMsg = document.getElementById(`beyond-${item.id}`);

            if (planInput && activeInputId !== planInput.id) {
                planInput.value = formatInputNumber(state.plan[item.id]);
            }

            const isPinned = !!state.pinned[item.id];
            pinBadge.hidden = !isPinned;
            planWrap.classList.toggle('is-pinned', isPinned && !planBeyondTarget);

            const showBeyond = planBeyondTarget && isPinned && state.plan[item.id] > 0;
            planWrap.classList.toggle('is-beyond', showBeyond);
            beyondMsg.hidden = !showBeyond;
        });

        // Estimate vs Target header metrics
        const estRemaining = Math.round((target - estSum) * 100) / 100;
        document.getElementById(`target-${bucket.id}`).textContent = formatPeso(target);
        document.getElementById(`est-total-${bucket.id}`).textContent = formatPeso(estSum);

        const remLabel = document.getElementById(`rem-label-${bucket.id}`);
        const remEl = document.getElementById(`rem-${bucket.id}`);
        const progressEl = document.getElementById(`progress-${bucket.id}`);
        const pctEl = document.getElementById(`pct-${bucket.id}`);

        remEl.classList.remove('is-over', 'is-exact');
        progressEl.classList.remove('is-over');

        if (estRemaining < -0.009) {
            remLabel.textContent = 'Over';
            remEl.textContent = formatPeso(Math.abs(estRemaining));
            remEl.classList.add('is-over');
            progressEl.classList.add('is-over');
        } else if (Math.abs(estRemaining) <= 0.009 && target > 0) {
            remLabel.textContent = 'Remaining';
            remEl.textContent = formatPeso(0);
            remEl.classList.add('is-exact');
        } else {
            remLabel.textContent = 'Remaining';
            remEl.textContent = formatPeso(Math.max(0, estRemaining));
        }

        const pct = target > 0 ? Math.round((estSum / target) * 100) : (estSum > 0 ? 100 : 0);
        progressEl.style.width = `${Math.min(pct, 100)}%`;
        pctEl.textContent = `${pct}% of target est.`;
    });

    // Bottom Reconciliation Summary
    const diff = Math.round((state.salary - grandEst) * 100) / 100;
    const reconStatus = document.getElementById('reconStatus');
    const reconDiffLabel = document.getElementById('reconDiffLabel');
    const reconDiff = document.getElementById('reconDiff');

    document.getElementById('reconSalary').textContent = formatPeso(state.salary);
    document.getElementById('reconPlanned').textContent = formatPeso(grandPlan);
    document.getElementById('reconEstimated').textContent = formatPeso(grandEst);

    reconStatus.classList.remove('is-balanced', 'is-over');
    reconDiff.classList.remove('is-balanced', 'is-over');

    if (state.salary === 0 && grandEst === 0) {
        reconStatus.textContent = 'Enter a salary to begin';
        reconDiffLabel.textContent = 'Est. vs. Salary';
        reconDiff.textContent = formatPeso(0);
    } else if (diff < -0.009) {
        reconStatus.textContent = 'Estimates exceed salary';
        reconStatus.classList.add('is-over');
        reconDiffLabel.textContent = 'Est. Over Salary';
        reconDiff.textContent = formatPeso(Math.abs(diff));
        reconDiff.classList.add('is-over');
    } else if (Math.abs(diff) <= 0.009) {
        reconStatus.textContent = 'Estimates match salary';
        reconStatus.classList.add('is-balanced');
        reconDiffLabel.textContent = 'Est. Remaining';
        reconDiff.textContent = formatPeso(0);
        reconDiff.classList.add('is-balanced');
    } else {
        reconStatus.textContent = 'Estimates within salary';
        reconDiffLabel.textContent = 'Est. Remaining';
        reconDiff.textContent = formatPeso(diff);
    }
}

/* ==========================================================================
   7. EVENT LISTENERS
   ========================================================================== */
renderLedgerGrid();
updateCalculations();

const salaryInput = document.getElementById('salaryInput');
salaryInput.addEventListener('input', (e) => {
    state.salary = parseNumber(e.target.value);
    rebalanceAllBuckets();
    updateCalculations();
});
salaryInput.addEventListener('blur', () => {
    salaryInput.value = formatInputNumber(state.salary);
});

// Delegate Plan & Estimate input changes
document.getElementById('ledgerGrid').addEventListener('input', (e) => {
    const input = e.target;
    if (!input.classList.contains('row-input')) return;

    const { type, bucket, item } = input.dataset;

    if (type === 'plan') {
        if (input.value.trim() === '') {
            // Clearing a Plan input unpins it so it rejoins the even split
            state.pinned[item] = false;
            state.plan[item] = 0;
        } else {
            state.pinned[item] = true;
            state.plan[item] = parseNumber(input.value);
        }
        rebalanceBucket(bucket);
        updateCalculations(input.id);
    } else if (type === 'estimate') {
        state.estimate[item] = parseNumber(input.value);
        updateCalculations(input.id);
    }
});

document.getElementById('ledgerGrid').addEventListener('blur', (e) => {
    const input = e.target;
    if (!input.classList.contains('row-input')) return;

    const { type, item } = input.dataset;
    if (type === 'plan') {
        input.value = formatInputNumber(state.plan[item]);
    } else if (type === 'estimate') {
        input.value = formatInputNumber(state.estimate[item]);
    }
}, true);

// Reset split button per card (unpins all items & splits evenly again)
document.getElementById('ledgerGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reset-bucket]');
    if (!btn) return;

    const bucketId = btn.dataset.resetBucket;
    const bucket = BUDGET_SCHEMA.find(b => b.id === bucketId);
    if (!bucket) return;

    bucket.items.forEach(item => {
        state.pinned[item.id] = false;
    });
    rebalanceBucket(bucketId);
    updateCalculations();
    showToast(`${bucket.title} plan reset to even split`);
});

// Try ₱30,000 Example
document.getElementById('exampleBtn').addEventListener('click', () => {
    state.salary = 30000;
    salaryInput.value = '30,000';

    BUDGET_SCHEMA.forEach(bucket => {
        bucket.items.forEach(item => {
            state.pinned[item.id] = false;
        });
    });

    rebalanceAllBuckets();
    updateCalculations();
    showToast('Loaded ₱30,000 salary example');
});

// Clear All
document.getElementById('clearBtn').addEventListener('click', () => {
    state.salary = 0;
    salaryInput.value = '';

    BUDGET_SCHEMA.forEach(bucket => {
        bucket.items.forEach(item => {
            state.pinned[item.id] = false;
            state.plan[item.id] = 0;
            state.estimate[item.id] = item.defaultEstimate || 0;
            const estInput = document.getElementById(`est-${item.id}`);
            if (estInput) estInput.value = formatInputNumber(state.estimate[item.id]);
        });
    });

    updateCalculations();
    showToast('Cleared (kept Google Gemini ₱1,100 estimate)');
});