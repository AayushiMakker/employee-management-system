// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
// When served by the Express app, same-origin works. If you open index.html
// directly from disk, point this at your running backend instead.
const API_BASE =
  window.location.protocol === 'file:'
    ? 'http://localhost:5000/api/employees'
    : '/api/employees';

let employees = [];

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const tbody = document.getElementById('employee-tbody');

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------
function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSalary(salary) {
  if (salary == null || salary === '') return '-';
  const num = Number(salary);
  if (Number.isNaN(num)) return '-';
  return num.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString();
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------
async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    // Non-JSON response (e.g. empty body) — leave data null.
  }

  if (!res.ok) {
    const message =
      (data && (data.message || (data.errors && data.errors[0]?.message))) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function renderTable() {
  tbody.innerHTML = '';

  const rows = employees
    .map(
      (emp) => `
      <tr>
        <td>${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.department) || '-'}</td>
        <td>${escapeHtml(emp.role) || '-'}</td>
        <td>${formatSalary(emp.salary)}</td>
        <td>${formatDate(emp.joinDate)}</td>
      </tr>`
    )
    .join('');

  tbody.innerHTML = rows;
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------
async function loadEmployees() {
  try {
    employees = await apiRequest(API_BASE);
    renderTable();
  } catch (err) {
    console.error('Failed to load employees:', err);
  }
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
loadEmployees();
