// State Management Engine
let customers = JSON.parse(localStorage.getItem('qist_customers')) || [];
let activeCustomerId = null;

// DOM Selectors
const sections = document.querySelectorAll('.content-section');
const navButtons = document.querySelectorAll('.nav-btn');
const customerForm = document.getElementById('customer-form');
const customerTableBody = document.getElementById('customer-table-body');
const searchInput = document.getElementById('search-input');
const ledgerBox = document.getElementById('ledger-box');

// --- Initialization & Navigation ---
window.onload = () => {
    updateDashboardMetrics();
    renderCustomerTable();
};

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        navButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        sections.forEach(sec => sec.classList.remove('active'));
        document.getElementById(btn.dataset.target).classList.add('active');
        
        // Refresh views upon tab switches
        if(btn.dataset.target === 'dashboard-sec') updateDashboardMetrics();
        if(btn.dataset.target === 'records-sec') {
            renderCustomerTable();
            closeLedger();
        }
    });
});

// --- Calculation & Data Retention Hook ---
customerForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('cust-name').value;
    const phone = document.getElementById('cust-phone').value;
    const item = document.getElementById('cust-item').value;
    const total = parseFloat(document.getElementById('cust-total').value);
    const advance = parseFloat(document.getElementById('cust-advance').value);
    const months = parseInt(document.getElementById('cust-months').value);

    // Calculate installment math
    const totalNetReceivable = total - advance;
    const monthlyPayment = Math.round(totalNetReceivable / months);

    const newCustomer = {
        id: Date.now().toString(),
        name,
        phone,
        item,
        total,
        advance,
        monthlyPayment,
        remainingBalance: totalNetReceivable,
        payments: advance > 0 ? [{ date: new Date().toLocaleDateString(), amount: advance, type: 'Advance' }] : []
    };

    customers.push(newCustomer);
    saveData();
    
    customerForm.reset();
    alert('Customer Record Added successfully!');
    document.querySelector('[data-target="records-sec"]').click(); // route user to records screen
});

function saveData() {
    localStorage.setItem('qist_customers', JSON.stringify(customers));
}

// --- Analytics Dashboard Processor ---
function updateDashboardMetrics() {
    let totalReceivables = 0;
    let totalCollected = 0;

    customers.forEach(c => {
        totalReceivables += c.remainingBalance;
        // Total collected = Advance + sum of standard logged payments
        totalCollected += c.advance + c.payments.filter(p => p.type !== 'Advance').reduce((sum, p) => sum + p.amount, 0);
    });

    document.getElementById('total-customers').innerText = customers.length;
    document.getElementById('total-receivables').innerText = `Rs. ${totalReceivables.toLocaleString()}`;
    document.getElementById('total-collected').innerText = `Rs. ${totalCollected.toLocaleString()}`;
}

// --- Ledger Render Filters & UI builders ---
function renderCustomerTable(filterText = '') {
    customerTableBody.innerHTML = '';
    
    const filtered = customers.filter(c => 
        c.name.toLowerCase().includes(filterText.toLowerCase()) ||
        c.phone.includes(filterText) ||
        c.item.toLowerCase().includes(filterText.toLowerCase())
    );

    if(filtered.length === 0) {
        customerTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">No records discovered</td></tr>`;
        return;
    }

    filtered.forEach(c => {
        const tr = document.createElement('tr');
        const isPaid = c.remainingBalance <= 0;
        
        tr.innerHTML = `
            <td><strong>${c.name}</strong><br><small style="color:var(--text-muted)">${c.phone}</small></td>
            <td>${c.item}</td>
            <td>Rs. ${c.remainingBalance.toLocaleString()} / <small>Rs. ${c.total.toLocaleString()}</small></td>
            <td>Rs. ${c.monthlyPayment.toLocaleString()}/mo</td>
            <td><span class="status-badge ${isPaid ? 'paid' : 'active'}">${isPaid ? 'Completed' : 'Active'}</span></td>
            <td>
                <button onclick="openLedger('${c.id}')" class="btn primary-btn" style="padding:4px 10px; font-size:0.8rem;">Ledger</button>
                <button onclick="deleteCustomer('${c.id}')" class="btn danger-btn" style="padding:4px 10px; font-size:0.8rem;">Delete</button>
            </td>
        `;
        customerTableBody.appendChild(tr);
    });
}

searchInput.addEventListener('input', (e) => {
    renderCustomerTable(e.target.value);
});

// --- Dynamic Ledger Interactions & Collection Entry ---
function openLedger(id) {
    activeCustomerId = id;
    const customer = customers.find(c => c.id === id);
    if (!customer) return;

    document.getElementById('ledger-title').innerText = `${customer.name}'s Qist Ledger`;
    document.getElementById('ledger-phone').innerText = customer.phone;
    document.getElementById('ledger-monthly').innerText = customer.monthlyPayment.toLocaleString();
    document.getElementById('ledger-remaining').innerText = customer.remainingBalance.toLocaleString();

    // Render Payment Histories
    const historyList = document.getElementById('payment-history-list');
    historyList.innerHTML = '';
    
    customer.payments.forEach(p => {
        const li = document.createElement('li');
        li.innerHTML = `<span>📅 ${p.date} (${p.type || 'Qist Trans'})</span> <strong>Rs. ${p.amount.toLocaleString()}</strong>`;
        historyList.appendChild(li);
    });

    ledgerBox.classList.remove('hidden');
}

function closeLedger() {
    ledgerBox.classList.add('hidden');
    activeCustomerId = null;
}

function submitPayment() {
    const amtInput = document.getElementById('pay-amount');
    const amount = parseFloat(amtInput.value);
    
    if(isNaN(amount) || amount <= 0) {
        alert('Please enter a valid numeric value.');
        return;
    }

    const customer = customers.find(c => c.id === activeCustomerId);
    if(amount > customer.remainingBalance) {
        alert('Warning: Received payment exceeds outstanding customer balance limit.');
        return;
    }

    // Process balances changes
    customer.remainingBalance -= amount;
    customer.payments.push({
        date: new Date().toLocaleDateString(),
        amount: amount,
        type: 'Qist Payment'
    });

    saveData();
    amtInput.value = '';
    openLedger(activeCustomerId); // live ledger updates trigger
    renderCustomerTable(searchInput.value); // refresh main table metrics
}

function deleteCustomer(id) {
    if(confirm('Are you absolutely sure you want to completely remove this customer and all their transaction logs?')) {
        customers = customers.filter(c => c.id !== id);
        saveData();
        renderCustomerTable(searchInput.value);
        closeLedger();
    }
}