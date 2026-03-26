// =============================================
//  UI Controller — DOM Overlay Interactions
// =============================================
import { marked } from 'marked';
import { ROLES } from './roles-3d.js';

// Configure marked for safe rendering
marked.setOptions({
  gfm: true,
  breaks: true,
});

let roleOutputs = {};
let currentTab = null;

export function initUI(onSubmit) {
  const submitBtn = document.getElementById('submit-btn');
  const resetBtn = document.getElementById('reset-btn');
  const input = document.getElementById('requirement-input');
  const outputClose = document.getElementById('output-close');

  // Submit handler
  submitBtn.addEventListener('click', () => {
    const text = input.value.trim();
    if (!text) return;
    submitBtn.disabled = true;
    onSubmit(text);
  });

  // Enter to submit (Ctrl/Cmd + Enter)
  input.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      submitBtn.click();
    }
  });

  // Reset handler
  resetBtn.addEventListener('click', () => {
    resetUI();
  });

  // Close output panel
  outputClose.addEventListener('click', () => {
    document.getElementById('output-panel').classList.add('panel-hidden');
  });

  // Build progress bar role items
  buildProgressBar();
}

function buildProgressBar() {
  const container = document.getElementById('progress-roles');
  ROLES.forEach((role, i) => {
    const item = document.createElement('div');
    item.className = 'progress-role-item';
    item.id = `progress-${role.id}`;
    item.innerHTML = `
      <div class="progress-role-dot"></div>
      <div class="progress-role-label">${role.icon} ${role.name}</div>
    `;
    item.addEventListener('click', () => showRoleOutput(role.id));
    container.appendChild(item);
  });
}

export function setStatus(text, state = 'running') {
  const statusEl = document.getElementById('pipeline-status');
  const statusText = statusEl.querySelector('.status-text');
  statusEl.className = `status-${state}`;
  statusText.textContent = text;
}

export function showPipeline() {
  document.getElementById('progress-bar').classList.add('visible');
  document.getElementById('input-panel').classList.add('panel-minimized');
  document.getElementById('reset-btn').style.display = 'flex';
}

export function updateProgress(roleIndex) {
  const fill = document.getElementById('progress-fill');
  const pct = ((roleIndex + 1) / ROLES.length) * 100;
  fill.style.width = pct + '%';
}

export function setRoleProgress(roleId, state) {
  const item = document.getElementById(`progress-${roleId}`);
  if (!item) return;
  item.className = `progress-role-item ${state}`;
}

export function onRoleStart(roleId) {
  const role = ROLES.find(r => r.id === roleId);
  if (!role) return;

  roleOutputs[roleId] = '';
  setRoleProgress(roleId, 'active');

  // Auto-show output panel for current role
  showRoleOutput(roleId);

  // Build/update tabs
  buildOutputTabs();
}

export function onRoleChunk(roleId, chunk) {
  if (!roleOutputs[roleId]) roleOutputs[roleId] = '';
  roleOutputs[roleId] += chunk;

  if (currentTab === roleId) {
    renderOutput(roleId);
  }
}

export function onRoleComplete(roleId) {
  setRoleProgress(roleId, 'complete');

  // Update tab state
  const tab = document.querySelector(`.output-tab[data-role="${roleId}"]`);
  if (tab) tab.classList.add('complete');

  if (currentTab === roleId) {
    renderOutput(roleId, true);
  }
}

export function onPipelineComplete() {
  setStatus('✅ Sprint 完成 / Sprint Complete', 'complete');
  document.getElementById('submit-btn').disabled = false;
}

function showRoleOutput(roleId) {
  const panel = document.getElementById('output-panel');
  panel.classList.remove('panel-hidden');
  currentTab = roleId;

  const role = ROLES.find(r => r.id === roleId);
  document.getElementById('output-role-name').textContent = `${role.icon} ${role.name} / ${role.nameZh}`;

  // Highlight active tab
  document.querySelectorAll('.output-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.role === roleId);
  });

  renderOutput(roleId);
}

function renderOutput(roleId, final = false) {
  const content = document.getElementById('output-content');
  const text = roleOutputs[roleId] || '';
  const role = ROLES.find(r => r.id === roleId);

  const avatarHtml = `<div class="role-avatar ${role.cssClass}">${role.icon} ${role.name}</div>`;
  const cursor = final ? '' : '<span class="typing-cursor"></span>';

  try {
    content.innerHTML = avatarHtml + marked.parse(text) + cursor;
  } catch {
    content.innerHTML = avatarHtml + `<pre>${text}</pre>` + cursor;
  }

  // Auto-scroll to bottom
  content.scrollTop = content.scrollHeight;
}

function buildOutputTabs() {
  const tabsContainer = document.getElementById('output-tabs');
  tabsContainer.innerHTML = '';

  ROLES.forEach(role => {
    if (roleOutputs[role.id] !== undefined) {
      const tab = document.createElement('div');
      tab.className = `output-tab ${currentTab === role.id ? 'active' : ''}`;
      tab.dataset.role = role.id;
      tab.textContent = `${role.icon} ${role.name}`;
      tab.addEventListener('click', () => showRoleOutput(role.id));
      tabsContainer.appendChild(tab);
    }
  });
}

export function getSelectedProvider() {
  return document.getElementById('provider-select').value;
}

function resetUI() {
  roleOutputs = {};
  currentTab = null;

  document.getElementById('requirement-input').value = '';
  document.getElementById('submit-btn').disabled = false;
  document.getElementById('reset-btn').style.display = 'none';
  document.getElementById('output-panel').classList.add('panel-hidden');
  document.getElementById('input-panel').classList.remove('panel-minimized');
  document.getElementById('progress-bar').classList.remove('visible');
  document.getElementById('progress-fill').style.width = '0%';
  document.getElementById('output-tabs').innerHTML = '';
  document.getElementById('output-content').innerHTML = '';

  setStatus('等待输入需求 / Ready', 'idle');

  ROLES.forEach(role => {
    const item = document.getElementById(`progress-${role.id}`);
    if (item) item.className = 'progress-role-item';
  });

  // Dispatch reset event for 3D scene
  window.dispatchEvent(new CustomEvent('pipeline-reset'));
}
