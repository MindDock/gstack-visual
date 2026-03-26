# gstack Visual Frontend 🌌

**A Cinematic 3D Visualization of the [gstack](https://github.com/garrytan/gstack) AI Engineering Workflow.**

![Demo Screenshot](./public/demo.png)

## Overview (项目概览)

`gstack-visual` is a high-fidelity, interactive 3D frontend designed to visualize the multi-agent AI development process of the `gstack` system. Instead of watching lines of code scroll in a terminal, users can now witness their prompt transform into a living, breathing **cinematic galactic ecosystem**. 

在原始的 `gstack` 架构基础之上，我们为其打造了一个极具科幻感、高保真且交互极佳的可视化前端项目。核心目标是将默默运行的多 Agent 工作流（Sprint Workflow）具象化为一个让非技术小白也能一眼看懂的“宇宙级应用构建车间”。

## 🪐 Key Features

### 1. High-Fidelity Celestial Visualization (高保真天体系统)
- **Physically Based Rendering (PBR)**: Each AI role (CEO, Designer, Eng Manager, etc.) is represented physically as a unique planet with procedural rock, gas, and ice textures.
- **Cinematic Environment**: Deep space is brought to life using an advanced volume of 30,000 galaxy particles, dark matter nebulas, and an intense additive-blended Galactic Core Flare.
- **Micro-Animations**: Real-time pulsing glow loops, varying planetary rotation speeds, and laser data packets moving across Beziér-curve tethers visualize the pipeline active state.

### 2. Multi-Provider LLM Integration (多模型适配)
Powered by a unified streaming adapter (`llm-adapter.js`) mapping to OpenAI REST conventions. Supported providers:
- **Claude API**: For elite reasoning tasks.
- **Kimi CN (Moonshot-v1)**: Excellent Chinese context handling.
- **Free Token Router (Local)**: Pre-configured to `localhost:18000/v1` to seamlessly handle 0-cost local endpoints.

### 3. Orchestrated Sprint Execution (全自动冲刺编排)
Features a Node.js/Express backend that orchestrates the workflow in sync:
`CEO 👑 -> Designer 🎨 -> Eng Manager ⚙️ -> QA 🧪 -> Release Manager 🚀 -> Doc Engineer 📝`
- Output text connects sequentially.
- Streams live via SSE (Server-Sent Events).
- Transparently rendered back to the beautiful Glassmorphism dashboard on the frontend.

## 🚀 Getting Started

Ensure you have [Node.js](https://nodejs.org/) installed, then run:

```bash
# Clone the repository
git clone https://github.com/MindDock/gstack-visual.git
cd gstack-visual

# Install dependencies (Frontend API and Backend)
npm install

# Start the full stack concurrently
npm run dev
```

Visit `http://localhost:5173/` in your browser. Select your preferred Provider, enter a feature description (e.g., "I want to build a Pomodoro focus app"), and hit **Start Sprint**.

## 🛠 Tech Stack
- Frontend: `Vanilla JS` + `Vite`
- 3D Engine: `Three.js` + `three-stdlib` (Custom Procedural shaders, ACES Filmic Tone Mapping)
- UI: Vanilla Glassmorphism + Marked.js for streaming markdown
- Backend: `Express.js`, `cors`, with concurrent SSE streams

## 🤝 Contribution (贡献)
Feel free to open an issue or submit a pull request if you'd like to improve the shaders, expand the team roles, or adapt the pipeline mechanism deeper. 欢迎提交 PR 共建这个充满极客浪漫的项目！

---
Built with ✨ by MindDock.
