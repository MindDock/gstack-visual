// =============================================
//  Pipeline Orchestrator
//  Runs: requirement → CEO → Designer → Eng → QA → Release → Doc
// =============================================

import { streamChat } from './llm-adapter.js';
import { ROLES, buildMessages } from './roles.js';

/**
 * Run the full pipeline. Writes SSE events to the response.
 *
 * @param {string} requirement - User's input requirement
 * @param {string} providerId - LLM provider to use
 * @param {object} res - Express response object (SSE stream)
 */
export async function runPipeline(requirement, providerId, res) {
  const previousOutputs = [];

  for (let i = 0; i < ROLES.length; i++) {
    const role = ROLES[i];

    // Notify: role starting
    sendSSE(res, {
      type: 'role_start',
      role: role.id,
      name: role.name,
      nameZh: role.nameZh,
      icon: role.icon,
      index: i,
    });

    try {
      // Build messages with context from all previous roles
      const messages = buildMessages(role, requirement, previousOutputs);

      // Stream the response
      let fullOutput = '';

      for await (const chunk of streamChat(providerId, messages, {
        temperature: 0.7,
        maxTokens: 4096,
      })) {
        fullOutput += chunk;
        sendSSE(res, {
          type: 'role_chunk',
          role: role.id,
          content: chunk,
        });
      }

      // Store output for next role's context
      previousOutputs.push({
        id: role.id,
        name: role.name,
        nameZh: role.nameZh,
        icon: role.icon,
        output: fullOutput,
      });

      // Notify: role complete
      sendSSE(res, {
        type: 'role_complete',
        role: role.id,
        index: i,
      });

    } catch (error) {
      console.error(`Error in role ${role.id}:`, error.message);
      sendSSE(res, {
        type: 'error',
        role: role.id,
        message: `${role.name} 执行出错: ${error.message}`,
      });

      // Continue to next role despite error
      previousOutputs.push({
        id: role.id,
        name: role.name,
        nameZh: role.nameZh,
        icon: role.icon,
        output: `[Error: ${error.message}]`,
      });
    }
  }

  // Pipeline complete
  sendSSE(res, { type: 'pipeline_complete' });
  res.write('data: [DONE]\n\n');
  res.end();
}

function sendSSE(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}
