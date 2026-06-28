// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
// When served by the Express app, same-origin works. If you open index.html
// directly from disk, point this at your running backend instead.
const API_BASE =
  window.location.protocol === 'file:'
    ? 'http://localhost:5000/api/employees'
    : '/api/employees';

// In-memory cache of employees, used for client-side search filtering.
let employees = [];
let pendingDeleteId = null;

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const tbody = document.getElementById('employee-tbody');
const loading = document.getElementById('loading');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');

const addForm = document.getElementById('add-form');

const editModal = document.getElementById('edit-modal');
const editForm = document.getElementById('edit-form');
const editId = document.getElementById('edit-id');

const confirmModal = document.getElementById('confirm-modal');
const confirmName = document.getElementById('confirm-name');

const toastContainer = document.getElementById('toast-container');

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, 3000);
}

function setLoading(isLoading) {
  loading.classList.toggle('hidden', !isLoading);
}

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

// Convert an ISO date string to the yyyy-mm-dd format a date input expects.
function toDateInputValue(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

// ---------------------------------------------------------------------------
// Client-side validation
// ---------------------------------------------------------------------------
function clearErrors(form) {
  form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  form.querySelectorAll('input').forEach((el) => el.classList.remove('invalid'));
}

function setFieldError(form, fieldId, message) {
  const input = form.querySelector(`#${fieldId}`);
  const errorEl = form.querySelector(`[data-error-for="${fieldId}"]`);
  if (input) input.classList.add('invalid');
  if (errorEl) errorEl.textContent = message;
}

// Validates a {prefix}-form (prefix is "add" or "edit"). Returns the payload
// object if valid, or null if any field failed.
function validateForm(form, prefix) {
  clearErrors(form);
  let valid = true;

  const name = form.querySelector(`#${prefix}-name`).value.trim();
  const department = form.querySelector(`#${prefix}-department`).value.trim();
  const role = form.querySelector(`#${prefix}-role`).value.trim();
  const salaryRaw = form.querySelector(`#${prefix}-salary`).value.trim();
  const joinDate = form.querySelector(`#${prefix}-joinDate`).value;

  if (!name) {
    setFieldError(form, `${prefix}-name`, 'Name is required');
    valid = false;
  }

  let salary;
  if (salaryRaw !== '') {
    salary = Number(salaryRaw);
    if (Number.isNaN(salary) || salary < 0) {
      setFieldError(form, `${prefix}-salary`, 'Salary must be a non-negative number');
      valid = false;
    }
  }

  if (!valid) return null;

  const payload = { name, department, role };
  if (salary !== undefined) payload.salary = salary;
  if (joinDate) payload.joinDate = joinDate;
  return payload;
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
function getFilteredEmployees() {
  const term = searchInput.value.trim().toLowerCase();
  if (!term) return employees;
  return employees.filter((emp) => {
    const name = (emp.name || '').toLowerCase();
    const dept = (emp.department || '').toLowerCase();
    return name.includes(term) || dept.includes(term);
  });
}

function renderTable() {
  const list = getFilteredEmployees();
  tbody.innerHTML = '';

  if (list.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  const rows = list
    .map(
      (emp) => `
      <tr>
        <td>${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.department) || '-'}</td>
        <td>${escapeHtml(emp.role) || '-'}</td>
        <td>${formatSalary(emp.salary)}</td>
        <td>${formatDate(emp.joinDate)}</td>
        <td class="actions-col">
          <div class="row-actions">
            <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${emp._id}">Edit</button>
            <button class="btn btn-danger btn-sm" data-action="delete" data-id="${emp._id}">Delete</button>
          </div>
        </td>
      </tr>`
    )
    .join('');

  tbody.innerHTML = rows;
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------
async function loadEmployees() {
  setLoading(true);
  emptyState.classList.add('hidden');
  tbody.innerHTML = '';
  try {
    employees = await apiRequest(API_BASE);
    renderTable();
  } catch (err) {
    showToast(err.message || 'Failed to load employees', 'error');
    emptyState.textContent = 'Could not load employees.';
    emptyState.classList.remove('hidden');
  } finally {
    setLoading(false);
  }
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------
addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = validateForm(addForm, 'add');
  if (!payload) return;

  const submitBtn = addForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const created = await apiRequest(API_BASE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    employees.unshift(created);
    renderTable();
    addForm.reset();
    clearErrors(addForm);
    showToast('Employee added', 'success');
  } catch (err) {
    showToast(err.message || 'Failed to add employee', 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

// ---------------------------------------------------------------------------
// Edit
// ---------------------------------------------------------------------------
function openEditModal(emp) {
  clearErrors(editForm);
  editId.value = emp._id;
  editForm.querySelector('#edit-name').value = emp.name || '';
  editForm.querySelector('#edit-department').value = emp.department || '';
  editForm.querySelector('#edit-role').value = emp.role || '';
  editForm.querySelector('#edit-salary').value = emp.salary ?? '';
  editForm.querySelector('#edit-joinDate').value = toDateInputValue(emp.joinDate);
  editModal.classList.remove('hidden');
}

function closeEditModal() {
  editModal.classList.add('hidden');
  editForm.reset();
}

editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = validateForm(editForm, 'edit');
  if (!payload) return;

  const id = editId.value;
  const submitBtn = editForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const updated = await apiRequest(`${API_BASE}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const idx = employees.findIndex((emp) => emp._id === id);
    if (idx !== -1) employees[idx] = updated;
    renderTable();
    closeEditModal();
    showToast('Employee updated', 'success');
  } catch (err) {
    showToast(err.message || 'Failed to update employee', 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('edit-cancel').addEventListener('click', closeEditModal);
document.getElementById('edit-cancel-btn').addEventListener('click', closeEditModal);

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------
function openConfirmModal(emp) {
  pendingDeleteId = emp._id;
  confirmName.textContent = emp.name || 'this employee';
  confirmModal.classList.remove('hidden');
}

function closeConfirmModal() {
  pendingDeleteId = null;
  confirmModal.classList.add('hidden');
}

document.getElementById('confirm-cancel').addEventListener('click', closeConfirmModal);

document.getElementById('confirm-delete').addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  const deleteBtn = document.getElementById('confirm-delete');
  deleteBtn.disabled = true;
  try {
    await apiRequest(`${API_BASE}/${id}`, { method: 'DELETE' });
    employees = employees.filter((emp) => emp._id !== id);
    renderTable();
    closeConfirmModal();
    showToast('Employee deleted', 'success');
  } catch (err) {
    showToast(err.message || 'Failed to delete employee', 'error');
  } finally {
    deleteBtn.disabled = false;
  }
});

// ---------------------------------------------------------------------------
// Event delegation for row Edit/Delete buttons
// ---------------------------------------------------------------------------
tbody.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  const emp = employees.find((item) => item._id === id);
  if (!emp) return;

  if (action === 'edit') openEditModal(emp);
  if (action === 'delete') openConfirmModal(emp);
});

// Search filtering (client-side)
searchInput.addEventListener('input', renderTable);

// Close modals when clicking the overlay backdrop
[editModal, confirmModal].forEach((overlay) => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      if (overlay === editModal) closeEditModal();
      if (overlay === confirmModal) closeConfirmModal();
    }
  });
});

// Close modals on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!editModal.classList.contains('hidden')) closeEditModal();
    if (!confirmModal.classList.contains('hidden')) closeConfirmModal();
  }
});

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
loadEmployees();
