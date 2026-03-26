// =============================================
//  Main Entry Point — Wire Everything Together
// =============================================
import { initScene, animate, getScene } from './scene.js';
import { createRoleNodes, updateRoleAnimations, setRoleState, ROLES } from './roles-3d.js';
import { createConnections, updateConnections, setActiveConnection, resetConnections } from './connections.js';
import {
  initUI, setStatus, showPipeline, updateProgress,
  onRoleStart, onRoleChunk, onRoleComplete, onPipelineComplete,
  getSelectedProvider,
} from './ui.js';

// Initialize
const { scene } = initScene();
createRoleNodes(scene);
createConnections(scene);

// UI initialization
initUI(handleSubmit);

// Listen for reset
window.addEventListener('pipeline-reset', () => {
  ROLES.forEach(r => setRoleState(r.id, 'idle'));
  resetConnections();
});

// Animation loop
animate((delta, elapsed) => {
  updateRoleAnimations(delta, elapsed);
  updateConnections(delta, elapsed);
});

// =============================================
//  Pipeline Execution
// =============================================
async function handleSubmit(requirement) {
  const provider = getSelectedProvider();

  setStatus('🔄 正在启动 Sprint... / Starting Sprint...', 'running');
  showPipeline();

  // Reset all roles to idle
  ROLES.forEach(r => setRoleState(r.id, 'idle'));
  resetConnections();

  try {
    const response = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requirement, provider }),
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Parse SSE events
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const event = JSON.parse(data);
            handleSSEEvent(event);
          } catch {
            // ignore parse errors for partial data
          }
        }
      }
    }
  } catch (error) {
    console.error('Pipeline error:', error);
    setStatus(`❌ 错误 / Error: ${error.message}`, 'idle');
    document.getElementById('submit-btn').disabled = false;
  }
}

function handleSSEEvent(event) {
  switch (event.type) {
    case 'role_start': {
      const roleIdx = ROLES.findIndex(r => r.id === event.role);
      setRoleState(event.role, 'active');
      setStatus(`${ROLES[roleIdx]?.icon} ${event.role.toUpperCase()} 正在工作... / Working...`, 'running');
      updateProgress(roleIdx);
      if (roleIdx > 0) {
        setActiveConnection(roleIdx - 1);
      }
      onRoleStart(event.role);
      break;
    }
    case 'role_chunk': {
      onRoleChunk(event.role, event.content);
      break;
    }
    case 'role_complete': {
      setRoleState(event.role, 'complete');
      onRoleComplete(event.role);
      break;
    }
    case 'pipeline_complete': {
      onPipelineComplete();
      break;
    }
    case 'error': {
      setStatus(`❌ ${event.message}`, 'idle');
      document.getElementById('submit-btn').disabled = false;
      break;
    }
  }
}
