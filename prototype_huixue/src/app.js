(function () {
  'use strict';

  const E = window.HuixueEngine;
  const STORAGE_KEY = 'huixue-lab-v2';
  const defaultAiMemory = () => [];
  const defaultHealth = () => ({
    source: '尚未录入',
    lastSync: '',
    sleepHours: null,
    baselineSleepHours: null,
    restingHr: null,
    baselineRestingHr: null,
    steps7d: null,
    baselineSteps: null,
    coverage: 0,
    missingWindow: '',
    isDemo: false,
    hasData: false
  });
  const demoHealth = () => Object.assign({}, E.DEMO_HEALTH, {
    isDemo: true,
    hasData: true
  });
  const SCENARIOS = [
    { id: 'exam', label: '考试周', hint: '复习与考试集中' },
    { id: 'ddl', label: '赶 DDL', hint: '多个截止时间相连' },
    { id: 'competition', label: '比赛准备', hint: '原型、材料和提交' },
    { id: 'paper', label: '论文/课题', hint: '阅读、实验与写作' }
  ];
  const defaultBoundaries = () => ({
    startTime: '',
    bedtime: '',
    availableTodayMinutes: null,
    weeklyAvailableMinutes: null,
    maxFocusMinutes: null,
    restMinutes: null
  });

  function localDateOffset(offsetDays) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offsetDays);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function exampleTasksFor(scenario) {
    const templates = {
      exam: [
        { name: '整理数据结构重点', type: '复习', estimateMinutes: 90, dueOffset: 2 },
        { name: '完成英语真题一套', type: '练习', estimateMinutes: 60, dueOffset: 4 },
        { name: '实验报告收尾', type: 'DDL', estimateMinutes: 60, dueOffset: 6 }
      ],
      ddl: [
        { name: '课程论文初稿', type: '论文', estimateMinutes: 180, dueOffset: 1 },
        { name: '小组报告', type: 'DDL', estimateMinutes: 90, dueOffset: 3 },
        { name: '实验报告', type: 'DDL', estimateMinutes: 60, dueOffset: 5 }
      ],
      competition: [
        { name: '完善作品原型', type: '比赛', estimateMinutes: 240, dueOffset: 1 },
        { name: '准备路演稿', type: '比赛', estimateMinutes: 60, dueOffset: 3 },
        { name: '核对提交材料', type: 'DDL', estimateMinutes: 45, dueOffset: 5 }
      ],
      paper: [
        { name: '整理文献综述', type: '论文', estimateMinutes: 120, dueOffset: 2 },
        { name: '完成论文初稿', type: '论文', estimateMinutes: 240, dueOffset: 4 },
        { name: '检查图表与引用', type: '论文', estimateMinutes: 90, dueOffset: 6 }
      ]
    };
    return (templates[scenario] || []).map((task, index) => ({
      id: 'demo-' + scenario + '-' + (index + 1),
      name: task.name,
      type: task.type,
      dueDate: localDateOffset(task.dueOffset),
      estimateMinutes: task.estimateMinutes,
      progress: 0,
      fixed: false,
      event: false,
      demo: true
    }));
  }

  function migrateTasks(tasks) {
    if (!Array.isArray(tasks)) return [];
    return tasks.map((task) => {
      const next = Object.assign({}, task);
      if (next.demo && next.name === '数据结构考前复习') {
        next.name = '整理数据结构重点';
        next.type = '复习';
        next.estimateMinutes = 90;
      } else if (next.demo && next.name === '英语考试准备') {
        next.name = '完成英语真题一套';
        next.type = '练习';
        next.estimateMinutes = 60;
      }
      if (next.fixed && ['日历', '考试', '课程'].includes(next.type)) {
        next.event = true;
      }
      return next;
    });
  }

  const defaultScenarios = () =>
    SCENARIOS.map((scenario) => Object.assign({}, scenario, {
      custom: false,
      showOnHome: false
    }));
  const app = document.getElementById('app');
  const sheetWrap = document.getElementById('sheetWrap');
  const sheet = document.getElementById('sheet');
  const toastEl = document.getElementById('toast');

  const defaultFeedback = () => ({
    calm: null,
    energy: null,
    burden: 2,
    repeat: null,
    interest: null,
    note: ''
  });

  const initial = {
    tab: 'home',
    screen: 'home',
    checkIn: {
      feeling: null,
      energy: null,
      minutes: null,
      social: null,
      customFeeling: ''
    },
    health: defaultHealth(),
    scenario: null,
    scenarios: defaultScenarios(),
    tasks: [],
    boundaries: defaultBoundaries(),
    planningMode: 'draft',
    plan: null,
    planLoading: false,
    correction: null,
    selectedId: null,
    skippedIds: [],
    ai: {
      status: 'checking',
      mode: null,
      provider: null,
      model: null,
      message: '正在检查 AI 服务',
      plan: null,
      note: '',
      loading: false,
      error: null,
      fallbackUsed: false
    },
    feedback: defaultFeedback(),
    lastResult: null,
    timer: { total: 0, remaining: 0, running: false },
    settings: {
      useHealth: true,
      suggestions: true,
      saveHistory: true
    },
    history: [],
    aiMemory: defaultAiMemory(),
    chat: {
      messages: [],
      loading: false,
      error: null,
      lastPlan: null
    },
    interactionLog: []
  };

  const state = loadState();
  let timerId = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return initial;
      const saved = JSON.parse(raw);
      return Object.assign({}, initial, saved, {
        tab: 'home',
        screen: 'home',
        selectedId: null,
        skippedIds: [],
        ai: {
          status: 'checking',
          mode: null,
          provider: null,
          model: null,
          message: '正在检查 AI 服务',
          plan: null,
          note: saved.aiNote || '',
          loading: false,
          error: null,
          fallbackUsed: false
        },
        chat: {
          messages: Array.isArray(saved.chatMessages) ? saved.chatMessages.slice(-24) : [],
          loading: false,
          error: null,
          lastPlan: null
        },
        feedback: defaultFeedback(),
        lastResult: null,
        scenario: saved.scenario || null,
        scenarios: Array.isArray(saved.scenarios) && saved.scenarios.length
          ? saved.scenarios
          : defaultScenarios(),
        tasks: Array.isArray(saved.tasks) ? migrateTasks(saved.tasks) : [],
        boundaries: Object.assign(defaultBoundaries(), saved.boundaries || {}),
        planningMode: saved.planningMode || 'draft',
        plan: saved.plan || null,
        planLoading: false,
        timer: { total: 0, remaining: 0, running: false }
      });
    } catch (error) {
      return initial;
    }
  }

  function persist() {
    if (!state.settings.saveHistory) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        checkIn: state.checkIn,
        correction: state.correction,
        scenario: state.scenario,
        scenarios: state.scenarios,
        tasks: state.tasks,
        boundaries: state.boundaries,
        planningMode: state.planningMode,
        plan: state.plan,
        settings: state.settings,
        history: state.history,
        aiMemory: state.aiMemory,
        health: state.health,
        chatMessages: state.chat.messages.slice(-24),
        interactionLog: state.interactionLog.slice(-100),
        aiNote: state.ai.note
      }));
    } catch (error) {
      // 本地存储失败不影响本次使用。
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function dateLabel() {
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        month: 'long',
        day: 'numeric',
        weekday: 'short'
      }).format(new Date());
    } catch (error) {
      return '今天';
    }
  }

  function currentCorrection() {
    return state.settings.useHealth && state.health.hasData ? state.correction : 'sensor';
  }

  function checkInComplete() {
    return Boolean(
      state.checkIn.feeling &&
      state.checkIn.energy != null &&
      state.checkIn.minutes != null &&
      state.checkIn.social
    );
  }

  function stateInfo() {
    if (!checkInComplete()) {
      return {
        incomplete: true,
        title: '还没有足够信息',
        summary: '完成下面的 20 秒签到后，小余才会分析此刻的状态。',
        confidence: '待填写',
        coverage: 0,
        evidence: [],
        correction: null,
        dataNote: state.health.hasData
          ? '健康数据已录入，但还需要你的主观签到。'
          : '还没有健康数据，也不会先用假数据替你判断。'
      };
    }
    return E.evaluateState(state.checkIn, state.health, currentCorrection());
  }

  function suggestions() {
    if (!checkInComplete()) return [];
    const activeMemory = (state.aiMemory || []).filter((item) => item.enabled);
    const avoidIds = activeMemory
      .filter((item) => item.type === 'avoid-activity')
      .map((item) => item.value);
    const preferredCategories = new Set(
      activeMemory
        .filter((item) => item.type === 'prefer-category')
        .map((item) => item.value)
    );
    const local = E.recommend(
      state.checkIn,
      stateInfo(),
      state.history,
      Array.from(new Set(state.skippedIds.concat(avoidIds)))
    );
    if (!preferredCategories.size) return local;
    return local.slice().sort((a, b) => {
      const aPreferred = preferredCategories.has(a.activity.category) ? 1 : 0;
      const bPreferred = preferredCategories.has(b.activity.category) ? 1 : 0;
      return bPreferred - aPreferred || b.score - a.score;
    });
  }

  function selectedRecommendation() {
    return optionSet().find((item) => item.activity.id === state.selectedId) || null;
  }

  function optionSet() {
    const local = suggestions();
    const plan = state.ai.plan;
    if (!plan || !Array.isArray(plan.recommendations)) return local;

    const byId = new Map(local.map((item) => [item.activity.id, item]));
    const ordered = [];
    plan.recommendations.forEach((aiItem, index) => {
      const localItem = byId.get(aiItem.activityId);
      if (!localItem) return;
      ordered.push(Object.assign({}, localItem, {
        role: index === 0 ? 'AI 首推' : index === 1 ? 'AI 备选' : 'AI 新尝试',
        reason: aiItem.reason || localItem.reason,
        aiSelected: true
      }));
      byId.delete(aiItem.activityId);
    });
    for (const item of local) {
      if (ordered.length >= 3) break;
      if (!byId.has(item.activity.id)) continue;
      ordered.push(item);
      byId.delete(item.activity.id);
    }
    return ordered.slice(0, 3);
  }

  function aiStatusLabel() {
    if (state.ai.loading) return '正在分析';
    if (state.ai.status === 'ready' && state.ai.mode === 'mock') return '接口演示';
    if (state.ai.status === 'ready') return '模型在线';
    if (state.ai.status === 'error') return '连接失败';
    if (state.ai.status === 'offline') return '未连接';
    return '连接中';
  }

  function aiStatusClass() {
    return state.ai.status === 'ready' ? '' : 'warn';
  }

  function aiNoteText() {
    return state.ai.note || '';
  }

  function clearAiPlan() {
    state.ai.plan = null;
    state.ai.fallbackUsed = false;
    state.ai.error = null;
  }

  async function checkAiConnection() {
    if (location.protocol === 'file:') {
      state.ai.status = 'offline';
      state.ai.mode = 'offline';
      state.ai.message = '本地文件模式没有 AI 服务';
      return;
    }
    try {
      const response = await fetch('/api/ai/health', { cache: 'no-store' });
      const data = await response.json();
      state.ai.status = data.ready ? 'ready' : 'offline';
      state.ai.mode = data.mode;
      state.ai.provider = data.provider;
      state.ai.model = data.model;
      state.ai.message = data.message;
    } catch (error) {
      state.ai.status = 'error';
      state.ai.message = 'AI 服务连接失败';
    }
  }

  function aiHealthSummary() {
    if (!state.settings.useHealth || !state.health.hasData || currentCorrection() === 'sensor') return null;
    return {
      source: state.health.source,
      lastSync: state.health.lastSync,
      sleepHours: state.health.sleepHours,
      baselineSleepHours: state.health.baselineSleepHours,
      restingHr: state.health.restingHr,
      baselineRestingHr: state.health.baselineRestingHr,
      steps7d: state.health.steps7d,
      baselineSteps: state.health.baselineSteps,
      coverage: state.health.coverage,
      missingWindow: state.health.missingWindow
    };
  }

  function recentExperienceSummary() {
    return state.history.slice(-6).map((item) => ({
      activity: item.activityName,
      category: item.category,
      calm: item.calm,
      energy: item.energy,
      burden: item.burden,
      repeat: item.repeat
    }));
  }

  function activeMemorySummary() {
    return (state.aiMemory || [])
      .filter((item) => item.enabled)
      .map((item) => ({
        type: item.type,
        value: item.value,
        text: item.text,
        source: item.source
      }));
  }

  async function generateAiPlan() {
    const noteInput = document.getElementById('aiNote');
    state.ai.note = noteInput ? noteInput.value.trim() : state.ai.note;
    persist();

    if (location.protocol === 'file:') {
      state.ai.status = 'offline';
      openAiSetupSheet();
      return;
    }
    if (state.ai.loading) return;

    state.skippedIds = [];
    const candidates = suggestions();
    if (!candidates.length) {
      toast('当前没有满足安全约束的候选活动');
      return;
    }

    state.ai.loading = true;
    state.ai.error = null;
    render();

    try {
      const response = await fetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          checkIn: state.checkIn,
          note: state.ai.note,
          correction: currentCorrection(),
          healthSummary: aiHealthSummary(),
          recentExperienceSummary: recentExperienceSummary(),
          memory: activeMemorySummary(),
          candidates: candidates.map((item) => ({
            id: item.activity.id,
            name: item.activity.name,
            category: item.activity.category,
            minutes: item.activity.minutes,
            energy: item.activity.energy,
            social: item.activity.social,
            place: item.activity.place,
            tone: item.activity.tone
          }))
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.plan) {
        throw new Error(data.message || data.error || 'AI_REQUEST_FAILED');
      }
      state.ai.plan = data.plan;
      state.ai.mode = data.meta?.mode || 'live';
      state.ai.provider = data.meta?.provider || state.ai.provider;
      state.ai.model = data.meta?.model || state.ai.model;
      state.ai.status = 'ready';
      state.ai.message = 'AI 已完成结构化分析';
      state.ai.fallbackUsed = false;
      state.ai.error = null;
      state.ai.loading = false;
      state.screen = 'options';
      state.interactionLog.push({
        at: new Date().toISOString(),
        type: 'ai_plan',
        mode: state.ai.mode,
        recommendations: data.plan.recommendations.map((item) => item.activityId)
      });
      render();
    } catch (error) {
      state.ai.loading = false;
      state.ai.status = 'error';
      state.ai.error = error.message;
      state.ai.plan = null;
      state.ai.fallbackUsed = true;
      state.screen = 'options';
      render();
      toast('AI 暂不可用，已切换为离线规则');
    }
  }

  function openAiSetupSheet() {
    sheet.innerHTML = `
      <h2>连接真实 AI 模型</h2>
      <p>浏览器直接打开本地文件时不会发送模型请求。请通过本地服务启动，并在启动前配置 API 密钥。</p>
      <div class="learned-box">
        <strong>在 PowerShell 中设置</strong>
        <span>$env:DEEPSEEK_API_KEY="你的本地密钥"<br>cd &lt;项目目录&gt;\\prototype_huixue<br>node server.mjs</span>
      </div>
      <p>随后打开 http://127.0.0.1:4173 。也可使用 AI_API_BASE 和 AI_MODEL 接入其他 OpenAI 兼容服务。</p>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="retry-ai">检查连接</button>
        <button class="quiet-button" type="button" data-action="open-offline-options">先用离线规则</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('button')?.focus();
  }

  function openChat(prefill) {
    stopTimer();
    state.tab = 'chat';
    state.screen = 'home';
    clearSheet(false);
    render();
    const input = document.getElementById('chatInput');
    if (input && prefill) input.value = String(prefill).slice(0, 1000);
    if (input) input.focus();
  }

  function chatApiContext() {
    return {
      checkIn: state.checkIn,
      healthSummary: aiHealthSummary(),
      recentExperienceSummary: recentExperienceSummary(),
      memory: activeMemorySummary(),
      scenario: state.scenario,
      tasks: state.tasks.slice(0, 20),
      boundaries: state.boundaries,
      planningMode: state.planningMode
    };
  }

  async function sendChat(starterText) {
    const input = document.getElementById('chatInput');
    const text = String(starterText ?? input?.value ?? '').trim().slice(0, 1000);
    if (!text || state.chat.loading) return;

    if (location.protocol === 'file:') {
      openAiSetupSheet();
      return;
    }

    const userMessage = { role: 'user', content: text };
    state.chat.messages.push(userMessage);
    state.chat.messages = state.chat.messages.slice(-24);
    state.chat.loading = true;
    state.chat.error = null;
    persist();
    render();

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign(chatApiContext(), {
          messages: state.chat.messages.map((message) => ({
            role: message.role,
            content: message.content
          })),
          candidates: suggestions().map((item) => ({
            id: item.activity.id,
            name: item.activity.name,
            category: item.activity.category,
            minutes: item.activity.minutes,
            energy: item.activity.energy,
            social: item.activity.social,
            place: item.activity.place,
            tone: item.activity.tone
          }))
        }))
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.message) {
        throw new Error(data.message || data.error || 'CHAT_REQUEST_FAILED');
      }
      state.ai.status = 'ready';
      state.ai.mode = data.meta?.mode || 'live';
      state.ai.provider = data.meta?.provider || state.ai.provider;
      state.ai.model = data.meta?.model || state.ai.model;
      state.chat.messages.push({
        role: 'assistant',
        content: data.message.reply,
        shouldRecommend: data.message.shouldRecommend === true,
        heardSignals: data.message.heardSignals || [],
        uncertainties: data.message.uncertainties || [],
        stateReflection: data.message.stateReflection || '',
        followUpQuestion: data.message.followUpQuestion || '',
        recommendations: data.message.recommendations || [],
        safetyNote: data.message.safetyNote || '',
        meta: data.meta || {}
      });
      state.chat.messages = state.chat.messages.slice(-24);
      state.chat.loading = false;
      state.chat.error = null;
      state.interactionLog.push({
        at: new Date().toISOString(),
        type: 'ai_chat',
        userTurns: state.chat.messages.filter((message) => message.role === 'user').length,
        shouldRecommend: data.message.shouldRecommend === true
      });
      persist();
      render();
    } catch (error) {
      state.ai.status = 'error';
      state.chat.loading = false;
      state.chat.error = '小余暂时无法连接模型。可以稍后重试，或回到“今天”页使用离线规则。';
      state.chat.messages.push({
        role: 'assistant',
        content: '我暂时没连上模型服务。你的这条消息已经保留，可以检查 AI 连接后再继续。',
        shouldRecommend: false,
        heardSignals: [],
        uncertainties: [],
        recommendations: []
      });
      persist();
      render();
      toast('AI 对话连接失败');
    }
  }

  function applyChatPlan(index) {
    const message = state.chat.messages[Number(index)];
    if (!message || !Array.isArray(message.recommendations) || message.recommendations.length !== 3) return;
    state.ai.plan = {
      assistantReply: message.content,
      heardSignals: message.heardSignals || [],
      uncertainties: message.uncertainties || [],
      stateReflection: message.stateReflection || '',
      followUpQuestion: message.followUpQuestion || '',
      recommendations: message.recommendations,
      safetyNote: message.safetyNote || '这只是生活恢复建议，不替代专业医疗帮助。'
    };
    state.ai.mode = message.meta?.mode || state.ai.mode || 'live';
    state.ai.provider = message.meta?.provider || state.ai.provider;
    state.ai.model = message.meta?.model || state.ai.model;
    state.ai.status = 'ready';
    state.ai.fallbackUsed = false;
    state.skippedIds = [];
    state.tab = 'home';
    state.screen = 'options';
    persist();
    render();
  }

  function clearChat() {
    if (!state.chat.messages.length) return;
    if (!window.confirm('清空当前对话吗？这不会删除你的实验记录。')) return;
    state.chat.messages = [];
    state.chat.error = null;
    state.chat.lastPlan = null;
    persist();
    render();
    toast('对话已清空');
  }

  function feelingLabel(id) {
    if (id === 'custom' && state.checkIn.customFeeling) {
      return '自己写：' + state.checkIn.customFeeling;
    }
    return E.FEELINGS.find((item) => item.id === id)?.label || '已记录';
  }

  function categoryGlyph(category) {
    return {
      安静: '息',
      感官: '听',
      创作: '写',
      专注: '整',
      身体: '动',
      探索: '看',
      社交: '伴'
    }[category] || '试';
  }

  function pageHeader(eyebrow, title, copy) {
    return `
      <div class="page-head">
        <p class="eyebrow">${escapeHtml(eyebrow)}</p>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(copy)}</p>
      </div>
    `;
  }

  function render() {
    if (!sheetWrap.hidden) closeSheet(false);
    updateTabs();
    const badge = document.getElementById('dataBadge');
    if (badge) {
      badge.textContent = !state.health.hasData
        ? '未录入'
        : state.health.isDemo
          ? '演示数据'
          : '我的数据';
      badge.setAttribute(
        'aria-label',
        !state.health.hasData
          ? '录入健康数据'
          : state.health.isDemo
            ? '查看演示数据说明'
            : '查看和编辑我的健康数据'
      );
    }

    if (state.tab === 'plan') {
      app.innerHTML = renderPlan();
    } else if (state.tab === 'chat') {
      app.innerHTML = renderChat();
    } else if (state.tab === 'map') {
      app.innerHTML = renderMap();
    } else if (state.tab === 'settings') {
      app.innerHTML = renderSettings();
    } else if (state.screen === 'options') {
      app.innerHTML = renderOptions();
    } else if (state.screen === 'run') {
      app.innerHTML = renderRun();
    } else if (state.screen === 'feedback') {
      app.innerHTML = renderFeedback();
    } else if (state.screen === 'result') {
      app.innerHTML = renderResult();
    } else {
      app.innerHTML = renderHome();
    }

    app.scrollTop =
      state.tab === 'chat' || (state.tab === 'plan' && state.plan)
        ? app.scrollHeight
        : 0;
  }

  function updateTabs() {
    document.querySelectorAll('[data-tab]').forEach((button) => {
      button.setAttribute('data-active', String(button.dataset.tab === state.tab));
    });
  }

  function renderHome() {
    const info = stateInfo();
    const complete = checkInComplete();
    const correction =
      complete && state.health.hasData
        ? E.CORRECTIONS.find((item) => item.id === currentCorrection())
        : null;
    const evidenceRows = info.evidence.map((item) => `
      <li class="fact">
        <span class="fact-key">${escapeHtml(item.label)}</span>
        <span class="fact-value">${escapeHtml(item.value)}
          ${item.note ? `<span class="fact-note">${escapeHtml(item.note)}</span>` : ''}
        </span>
      </li>
    `).join('');

    return `
      ${pageHeader(dateLabel(), '给此刻的你，留一点余力', '用几分钟，选一个现在做得到的小方法。不需要一次想清楚。')}

      <div class="section-label">
        <span>我的常见场景</span>
        <button class="muted-link" type="button" data-action="manage-scenarios">管理</button>
      </div>
      <div class="home-scenarios" aria-label="首页常见场景">
        ${state.scenarios.filter((scenario) => scenario.showOnHome).map((scenario) => `
          <button type="button" class="home-scenario ${state.scenario === scenario.id ? 'active' : ''}" data-action="use-home-scenario" data-value="${escapeHtml(scenario.id)}">
            <strong>${escapeHtml(scenario.label)}</strong>
            <span>${escapeHtml(scenario.hint)}</span>
          </button>
        `).join('') || '<div class="home-scenario-empty">还没有放到首页的场景，点“管理”选择。</div>'}
      </div>

      <section class="card ai-launch-card">
        <div class="ai-launch-copy">
          <span class="ai-avatar small" aria-hidden="true">AI</span>
          <div>
            <strong>不想逐项选择？直接告诉 AI 最近怎么了</strong>
            <span>${escapeHtml(aiStatusLabel())} · 先理解状态，再解释三个恢复实验</span>
          </div>
        </div>
        <button class="secondary-button" type="button" data-action="open-chat" ${complete ? '' : 'disabled'}>
          ${complete ? '打开 AI 向导' : '先完成签到'}
        </button>
      </section>

      <div class="section-label"><span>快速签到</span><span>约 20 秒</span></div>
      <section class="card checkin-card" aria-label="当前状态签到">
        <p class="field-label">现在最接近</p>
        <div class="chip-row">
          ${E.FEELINGS.map((item) => `
            <button class="chip" type="button" data-action="set-feeling" data-value="${item.id}" aria-pressed="${state.checkIn.feeling === item.id}">
              ${escapeHtml(item.label)}<small>${escapeHtml(item.hint)}</small>
            </button>
          `).join('')}
          <button class="chip custom-chip" type="button" data-action="open-custom-feeling" aria-pressed="${state.checkIn.feeling === 'custom'}">
            ${state.checkIn.feeling === 'custom' && state.checkIn.customFeeling
              ? escapeHtml(state.checkIn.customFeeling)
              : '自己写'}
            <small>用自己的话描述</small>
          </button>
        </div>

        <p class="field-label">现在有多少精力和余力</p>
        <div class="chip-row">
          ${[
            ['1', '很低'],
            ['2', '偏低'],
            ['3', '一般'],
            ['4', '尚可'],
            ['5', '充足']
          ].map(([value, label]) => `
            <button class="chip" type="button" data-action="set-energy" data-value="${value}" aria-pressed="${String(state.checkIn.energy) === value}">
              ${label}
            </button>
          `).join('')}
        </div>

        <p class="field-label">可以拿出多少时间</p>
        <div class="chip-row">
          ${[5, 10, 20].map((minutes) => `
            <button class="chip" type="button" data-action="set-minutes" data-value="${minutes}" aria-pressed="${state.checkIn.minutes === minutes}">
              ${minutes} 分钟
            </button>
          `).join('')}
        </div>

        <p class="field-label">现在更想</p>
        <div class="chip-row">
          ${[
            ['alone', '独处'],
            ['either', '都行'],
            ['together', '有人陪']
          ].map(([value, label]) => `
            <button class="chip" type="button" data-action="set-social" data-value="${value}" aria-pressed="${state.checkIn.social === value}">
              ${label}
            </button>
          `).join('')}
        </div>
      </section>

      <div class="section-label">
        <span>状态线索</span>
        <button class="muted-link" type="button" data-action="open-data-info">来源与编辑</button>
      </div>
      <section class="card state-card">
        <div class="state-kicker">
          <span class="status-pill ${info.confidence === '中等' || info.incomplete ? 'warn' : ''}">
            ${info.incomplete ? '待填写' : escapeHtml(info.confidence) + '置信度'}
          </span>
          ${complete && state.health.hasData
            ? '<button class="muted-link" type="button" data-action="open-correction">这和我不太像</button>'
            : ''}
        </div>
        <h2>${escapeHtml(info.title)}</h2>
        <p>${escapeHtml(info.summary)}</p>
        ${!info.incomplete ? `
          <div class="meta-row">
            <span>${escapeHtml(info.source)}</span>
            <span>${escapeHtml(feelingLabel(state.checkIn.feeling))}</span>
            <span>${state.checkIn.minutes} 分钟内可完成</span>
          </div>
        ` : ''}
        ${correction ? `<div class="data-note">已按“${escapeHtml(correction.label)}”修正：${escapeHtml(correction.detail)}。</div>` : ''}
      </section>

      ${!state.health.hasData
        ? `<section class="card empty-data-card">
            <h3>还没有健康数据</h3>
            <p>不会先用一组演示数值替你判断。可以手动填写，也可以在 Android 版授权读取设备。</p>
            <div class="task-tools">
              <button class="secondary-button" type="button" data-action="edit-health-data">手动填写</button>
              <button class="quiet-button" type="button" data-action="read-device">读取设备</button>
            </div>
          </section>`
        : info.incomplete
          ? '<div class="empty-data-card card">完成签到后，这里才会出现状态判断。不会预设你的状态。</div>'
          : `<section class="card card-pad" style="margin-top: 10px">
              <ul class="fact-list">${evidenceRows}</ul>
              <div class="data-note">${escapeHtml(info.dataNote)} 数据仅用于给出恢复建议，不用于疾病诊断。</div>
            </section>`}

      <div class="section-label"><span>AI 向导</span><span>${escapeHtml(aiStatusLabel())}</span></div>
      <section class="card ai-card" aria-label="AI 恢复向导">
        <div class="ai-head">
          <div class="ai-avatar" aria-hidden="true">AI</div>
          <div class="ai-title">
            <h3>把此刻的状态说给我听</h3>
            <p>我会把自然语言、签到和活动反馈一起分析，只从审核过的活动库中选择。</p>
          </div>
          <span class="status-pill ${aiStatusClass()}">${escapeHtml(aiStatusLabel())}</span>
        </div>
        <div class="ai-bubble">
          ${state.ai.status === 'offline'
            ? '当前是本地文件模式。启动 AI 服务后可进行自然语言分析与模型排序；现在仍可用离线规则体验完整流程。'
            : state.ai.loading
              ? '我正在理解你的状态、时间和社交意愿，并核对可选活动……'
              : state.ai.error
                ? 'AI 服务暂时没有响应，已保留离线规则作为安全回退。'
                : '进入对话后，我会先听懂你的状态，也可以一次只问一个问题；信息足够后再给出三个实验。'}
        </div>
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="open-chat" ${complete ? '' : 'disabled'}>
            ${complete ? '开始和小余对话' : '先完成签到'}
          </button>
          <button class="quiet-button" type="button" data-action="open-options" ${complete ? '' : 'disabled'}>
            ${complete ? '先用离线规则看看' : '完成签到后可用'}
          </button>
        </div>
        <div class="data-note">AI 只负责理解、排序和解释，不能诊断疾病；推荐会经过时间、精力、社交与安全约束校验。</div>
      </section>

      <div class="button-stack">
        <button class="quiet-button" type="button" data-action="show-privacy">
          这次不想被建议
        </button>
      </div>

      ${!state.settings.suggestions ? '<div class="note-box">你已经关闭了主动建议。仍可在“我的”中重新打开。</div>' : ''}
      <p class="footer-note">小有余力不是医疗器械，也不替代专业心理或医疗服务。</p>
    `;
  }

  function chatText(value) {
    return escapeHtml(value).replace(/\n/g, '<br>');
  }

  function renderChatMessage(message, index) {
    if (message.role === 'user') {
      return `
        <div class="chat-message user">
          <div class="chat-bubble">${chatText(message.content)}</div>
        </div>
      `;
    }
    const hasSignals = Array.isArray(message.heardSignals) && message.heardSignals.length;
    const hasUncertainties = Array.isArray(message.uncertainties) && message.uncertainties.length;
    const canRecommend =
      message.shouldRecommend === true &&
      Array.isArray(message.recommendations) &&
      message.recommendations.length === 3;
    return `
      <div class="chat-message assistant">
        <div class="chat-avatar" aria-hidden="true">余</div>
        <div class="chat-bubble-wrap">
          <div class="chat-bubble">${chatText(message.content)}</div>
          ${hasSignals ? `
            <div class="chat-meta-card">
              <span>我听到</span>
              <div>${message.heardSignals.map((item) => `<em>${escapeHtml(item)}</em>`).join('')}</div>
            </div>
          ` : ''}
          ${hasUncertainties ? `
            <div class="chat-meta-card uncertain">
              <span>还不确定</span>
              <div>${message.uncertainties.map((item) => `<em>${escapeHtml(item)}</em>`).join('')}</div>
            </div>
          ` : ''}
          ${message.followUpQuestion && message.shouldRecommend ? `
            <div class="chat-follow-up">完成后想继续问你：${escapeHtml(message.followUpQuestion)}</div>
          ` : ''}
          ${canRecommend ? `
            <button class="secondary-button chat-plan-button" type="button" data-action="apply-chat-plan" data-value="${index}">
              查看小余选择的三个实验
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderChat() {
    const messages = state.chat.messages || [];
    return `
      ${pageHeader('小余 · AI 恢复与探索向导', '先聊聊，再一起做件小事', '可以只说一句，也可以慢慢补充。我会保留这轮对话上下文，信息不足时先追问，不急着给方案。')}

      <div class="chat-topline">
        <span class="status-pill ${aiStatusClass()}">${escapeHtml(aiStatusLabel())}</span>
        ${messages.length ? '<button class="muted-link" type="button" data-action="clear-chat">清空对话</button>' : '<span>新对话</span>'}
      </div>

      <section class="chat-thread" id="chatThread" aria-label="与小余的对话">
        <div class="chat-message assistant">
          <div class="chat-avatar" aria-hidden="true">余</div>
          <div class="chat-bubble-wrap">
            <div class="chat-bubble">不用急着找到正确答案。先告诉我，考试周里的你怎么了？</div>
          </div>
        </div>
        ${messages.map(renderChatMessage).join('')}
        ${state.chat.loading ? `
          <div class="chat-message assistant">
            <div class="chat-avatar" aria-hidden="true">余</div>
            <div class="chat-typing"><span></span><span></span><span></span><em>正在理解</em></div>
          </div>
        ` : ''}
      </section>

      ${!messages.length ? `
        <div class="chat-starters" aria-label="对话示例">
          <button type="button" data-action="chat-starter" data-value="我很累，但还有两章没看完，脑子一直转。">我很累，但学习停不下来</button>
          <button type="button" data-action="chat-starter" data-value="我今晚只想安静一会儿，但不知道该做什么。">我只想安静一会儿</button>
          <button type="button" data-action="chat-starter" data-value="我有点想尝试新东西，但不想给自己太大压力。">我想试点新东西</button>
        </div>
      ` : ''}

      ${state.chat.error ? `<div class="note-box">${escapeHtml(state.chat.error)}</div>` : ''}
      <div class="chat-composer">
        <label class="sr-only" for="chatInput">给小余发消息</label>
        <textarea id="chatInput" rows="2" maxlength="1000" placeholder="说说你现在的状态，例如：今晚还有两章没看完……"></textarea>
        <button class="primary-button" type="button" data-action="send-chat" ${state.chat.loading ? 'disabled' : ''}>发送</button>
      </div>
      <p class="footer-note">小余不是医生。出现明显不适或持续心理困扰时，请停止实验并寻求专业帮助。</p>
    `;
  }

  function daysUntil(dateString) {
    const due = new Date(String(dateString) + 'T23:59:59');
    const now = new Date();
    return Math.ceil((due.getTime() - now.getTime()) / 86400000);
  }

  function dueLabel(dateString) {
    const days = daysUntil(dateString);
    if (days < 0) return '已过期 ' + Math.abs(days) + ' 天';
    if (days === 0) return '今天截止';
    if (days === 1) return '明天截止';
    if (days <= 7) return days + ' 天后截止';
    return String(dateString).slice(5).replace('-', '/');
  }

  function dateBadge(dateString) {
    const date = new Date(String(dateString) + 'T12:00:00');
    if (Number.isNaN(date.getTime())) return { month: '', day: '', relative: '日期未知' };
    return {
      month: date.getMonth() + 1 + '月',
      day: String(date.getDate()),
      relative: dueLabel(dateString)
    };
  }

  function isEventTask(task) {
    return task.event === true || (task.fixed && ['日历', '考试', '课程', '日程'].includes(task.type));
  }

  function taskRemaining(task) {
    return Math.max(
      0,
      Math.round(Number(task.estimateMinutes || 0) * (1 - Number(task.progress || 0) / 100))
    );
  }

  function capacitySummary() {
    const tasks = Array.isArray(state.tasks) ? state.tasks : [];
    const estimatedMinutes = tasks
      .filter((task) => Number(task.progress) < 100)
      .reduce((sum, task) => sum + taskRemaining(task), 0);
    const configured =
      Boolean(state.boundaries.startTime) &&
      Boolean(state.boundaries.bedtime) &&
      Number.isFinite(Number(state.boundaries.weeklyAvailableMinutes));
    const weeklyAvailableMinutes = configured
      ? Math.max(0, Number(state.boundaries.weeklyAvailableMinutes) || 0)
      : null;
    let verdict = 'unconfigured';
    if (configured) {
      verdict = 'enough';
      if (estimatedMinutes > weeklyAvailableMinutes) verdict = 'overloaded';
      else if (estimatedMinutes > weeklyAvailableMinutes * 0.85) verdict = 'tight';
    }
    return {
      configured,
      estimatedMinutes,
      weeklyAvailableMinutes,
      remainingMinutes: configured ? weeklyAvailableMinutes - estimatedMinutes : null,
      verdict
    };
  }

  function scenarioMeta(id) {
    return state.scenarios.find((scenario) => scenario.id === id) || null;
  }

  function renderPlan() {
    const capacity = capacitySummary();
    const verdictText = {
      enough: '有缓冲',
      tight: '偏紧',
      overloaded: '超出可用时间',
      unconfigured: '未设置'
    }[capacity.verdict];
    const verdictClass = capacity.verdict === 'enough' ? '' : 'warn';
    const tasks = (state.tasks || []).slice().sort((a, b) =>
      String(a.dueDate).localeCompare(String(b.dueDate))
    );
    const visibleScenarios = state.scenarios.filter((scenario) => scenario.showOnHome);
    const currentScenario = scenarioMeta(state.scenario);
    const activePlan = state.plan;
    return `
      ${pageHeader('任务与余力', '先排重要的事，再给余力留位置', '把正在忙的事放进来，看看时间够不够，也给休息留个位置。')}

      <div class="section-label"><span>我的场景</span><span>这里只显示已放首页的场景</span></div>
      <section class="card scenario-manager-card">
        <div class="scenario-grid">
          ${visibleScenarios.map((scenario) => `
            <div class="scenario-option ${state.scenario === scenario.id ? 'active' : ''}">
              <button class="scenario-select" type="button" data-action="set-scenario" data-value="${escapeHtml(scenario.id)}" aria-pressed="${state.scenario === scenario.id}">
                <strong>${escapeHtml(scenario.label)}</strong>
                <span>${escapeHtml(scenario.hint)}</span>
              </button>
              <button class="scenario-pin" type="button" data-action="toggle-home-scenario" data-value="${escapeHtml(scenario.id)}" aria-pressed="${scenario.showOnHome}">
                移出首页
              </button>
            </div>
          `).join('') || '<div class="home-scenario-empty">还没有放到首页的场景。可以在“管理全部场景”中添加或放回首页。</div>'}
        </div>
        <div class="scenario-manager-actions">
          <button class="quiet-button small" type="button" data-action="open-scenario-editor">＋ 添加我的常见场景</button>
          <button class="quiet-button small" type="button" data-action="manage-scenarios">管理全部场景</button>
        </div>
      </section>

      <div class="section-label"><span>任务与截止时间</span><span>与当前场景一起设置</span></div>
      <div class="task-tools">
        <button class="secondary-button" type="button" data-action="open-task-editor">添加任务</button>
        ${currentScenario && !currentScenario.custom
          ? '<button class="quiet-button" type="button" data-action="load-example-tasks">载入场景示例</button>'
          : '<button class="quiet-button" type="button" data-action="open-scenario-editor">添加新场景</button>'}
        <label class="quiet-button import-button">
          导入 ICS
          <input id="icsInput" type="file" accept=".ics,text/calendar">
        </label>
      </div>

      ${tasks.length ? tasks.map((task) => {
        const badge = dateBadge(task.dueDate);
        if (isEventTask(task)) {
          return `
            <article class="card event-card">
              <div class="event-date">
                <span>${escapeHtml(badge.month)}</span>
                <strong>${escapeHtml(badge.day)}</strong>
              </div>
              <div class="event-copy">
                <span class="event-label">${escapeHtml(task.type || '固定日程')}</span>
                <h3>${escapeHtml(task.name)}</h3>
                <p>${escapeHtml(badge.relative)} · 固定日期</p>
              </div>
              <button class="text-button" type="button" data-action="remove-task" data-value="${escapeHtml(task.id)}">移除</button>
            </article>
          `;
        }
        const progress = Math.max(0, Math.min(100, Number(task.progress) || 0));
        return `
          <article class="card task-card ${progress >= 100 ? 'completed' : ''}">
            <div class="task-top">
              <div class="task-main">
                <span class="task-type">${escapeHtml(task.type || '任务')}</span>
                <h3>${escapeHtml(task.name)}</h3>
                <p>${escapeHtml(badge.relative)} · 预计还需 ${taskRemaining(task)} 分钟</p>
              </div>
              <div class="task-percent"><strong>${progress}%</strong><span>${progress >= 100 ? '已完成' : progress === 0 ? '未开始' : '进行中'}</span></div>
            </div>
            <div class="task-progress"><span style="width:${progress}%"></span></div>
            <div class="task-actions">
              ${progress < 100 ? `<button class="quiet-button small" type="button" data-action="complete-task" data-value="${escapeHtml(task.id)}">完成</button>` : ''}
              <button class="quiet-button small" type="button" data-action="remove-task" data-value="${escapeHtml(task.id)}">移除</button>
            </div>
          </article>
        `;
      }).join('') : '<div class="card card-pad task-empty">还没有任务。可以手动添加，也可以导入 ICS。</div>'}

      <div class="section-label"><span>时间够不够</span><span>根据你填写的估算</span></div>
      <section class="card capacity-card">
        <div class="capacity-head">
          <span class="status-pill ${verdictClass}">${escapeHtml(verdictText)}</span>
          <button class="muted-link" type="button" data-action="edit-boundaries">调整余力底线</button>
        </div>
        <div class="capacity-numbers">
          <div><strong>${capacity.estimatedMinutes}</strong><span>预计还需要</span></div>
          <div><strong>${capacity.configured ? capacity.weeklyAvailableMinutes : '—'}</strong><span>本周可用</span></div>
          <div><strong>${capacity.configured ? Math.abs(capacity.remainingMinutes) : '—'}</strong><span>${capacity.configured ? (capacity.remainingMinutes >= 0 ? '时间缓冲' : '超出时间') : '等待设置'}</span></div>
        </div>
        <p>${!capacity.configured
          ? '还没有设置余力底线。设置后，小余才会判断任务和可用时间是否匹配，也才会生成安排。'
          : capacity.verdict === 'overloaded'
          ? '按现在的估算，任务比可用时间多 ' + Math.abs(capacity.remainingMinutes) + ' 分钟。可以先缩小范围、调整优先级，或者把一部分事交给队友。'
          : '按现在的估算，时间还有 ' + capacity.remainingMinutes + ' 分钟缓冲。任务时长可以随时改，怎么安排由你决定。'}</p>
        ${capacity.configured ? `<div class="meta-row">
          <span>${escapeHtml(state.boundaries.startTime)} 后可安排</span>
          <span>${escapeHtml(state.boundaries.bedtime)} 后不自动安排</span>
          <span>专注上限 ${state.boundaries.maxFocusMinutes} 分钟</span>
          <span>恢复 ${state.boundaries.restMinutes} 分钟</span>
        </div>` : ''}
      </section>

      <div class="section-label"><span>AI 是否参与规划</span><span>由你选择</span></div>
      <section class="card card-pad">
        <div class="chip-row">
          ${[
            ['off', '不规划'],
            ['suggest', '只给建议'],
            ['draft', '生成草案']
          ].map(([value, label]) => `
            <button class="chip" type="button" data-action="set-planning-mode" data-value="${value}" aria-pressed="${state.planningMode === value}">
              ${label}
            </button>
          `).join('')}
        </div>
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="generate-plan" ${state.planningMode === 'off' || state.planLoading ? 'disabled' : ''}>
            ${state.planningMode === 'off'
              ? '已关闭 AI 规划'
              : state.planLoading
                ? '小余正在检查任务与时间……'
                : state.planningMode === 'suggest'
                  ? '让小余检查计划是否过满'
                  : '让小余生成安排草案'}
          </button>
        </div>
        <div class="data-note">草案不会自动写入日历，也不会突破你设置的睡眠边界和恢复底线。</div>
      </section>

      ${activePlan ? `
        <div class="section-label"><span>小余的${state.planningMode === 'suggest' ? '容量建议' : '安排草案'}</span><span>可确认、可修改</span></div>
        <section class="card plan-result-card">
          <div class="state-kicker">
            <span class="status-pill">${escapeHtml(verdictText)}</span>
            <span class="text-small">${escapeHtml(activePlan.meta?.mode === 'mock' ? '接口演示' : 'AI生成')}</span>
          </div>
          <h3>${escapeHtml(activePlan.summary)}</h3>
          <p>${escapeHtml(activePlan.planningNote)}</p>
          ${activePlan.blocks.length ? `
            <div class="plan-blocks">
              ${activePlan.blocks.map((block) => `
                <div class="plan-block ${escapeHtml(block.kind)}">
                  <span>${escapeHtml(block.startTime)}–${escapeHtml(block.endTime)}</span>
                  <div>
                    <strong>${escapeHtml(block.title)}</strong>
                    <p>${escapeHtml(block.reason)}</p>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : '<div class="note-box">本次只检查容量，没有生成具体日程。</div>'}
          <div class="learned-box">
            <strong>完成后继续确认</strong>
            <span>${escapeHtml(activePlan.followUpQuestion)}</span>
          </div>
          <div class="data-note">${escapeHtml(activePlan.safetyNote)}</div>
        </section>
      ` : ''}
      <p class="footer-note">不合适就随时改。任务可以少排一点，休息也算计划的一部分。</p>
    `;
  }

  function renderOptions() {
    const recommendations = optionSet();
    if (!state.settings.suggestions) {
      return `
        <div class="back-row">
          <button class="back-button" type="button" data-action="back-home" aria-label="返回">‹</button>
          <h1>恢复实验</h1>
        </div>
        <section class="card card-pad" style="margin-top: 14px">
          <h2 style="margin:0;font-size:21px">现在不主动给建议</h2>
          <p style="color:var(--muted);font-size:12px;line-height:1.7;margin:8px 0 0">
            你已经在设置中关闭主动建议。可以随时重新打开，或者直接回到今天。
          </p>
          <button class="primary-button" type="button" data-action="back-home" style="margin-top:16px">回到今天</button>
        </section>
      `;
    }
    return `
      <div class="back-row">
        <button class="back-button" type="button" data-action="back-home" aria-label="返回">‹</button>
        <h1>${state.ai.plan ? 'AI 选出的三次实验' : '三次低负担实验'}</h1>
      </div>
      <p class="page-head" style="padding:8px 4px 0">
        <span style="display:block;color:var(--muted);font-size:12px;line-height:1.6">
          根据你的状态、时间和社交意愿，先只看这三个。都不适合也没关系。
        </span>
      </p>

      ${state.ai.plan ? `
        <section class="card ai-plan-card">
          <div class="ai-head">
            <div class="ai-avatar" aria-hidden="true">AI</div>
            <div class="ai-title">
              <h3>${state.ai.mode === 'mock' ? 'AI 接口演示' : 'AI 向导分析'}</h3>
              <p>${escapeHtml(state.ai.plan.assistantReply)}</p>
            </div>
          </div>
          <div class="ai-insight">
            <strong>AI 听到的状态信号</strong>
            <div class="ai-signal-list">
              ${(state.ai.plan.heardSignals || []).map((signal) => `<span>${escapeHtml(signal)}</span>`).join('')}
            </div>
            <strong>仍然不确定</strong>
            <div class="ai-signal-list uncertain">
              ${(state.ai.plan.uncertainties || []).map((signal) => `<span>${escapeHtml(signal)}</span>`).join('')}
            </div>
            <strong>我目前的理解</strong>
            <p>${escapeHtml(state.ai.plan.stateReflection)}</p>
            <strong>完成后我想继续问你</strong>
            <p>${escapeHtml(state.ai.plan.followUpQuestion)}</p>
          </div>
          <div class="data-note">${escapeHtml(state.ai.plan.safetyNote)}</div>
        </section>
      ` : `
        <div class="note-box">
          当前使用离线可解释规则。启动 AI 服务后，模型会结合你的自然语言补充并解释候选顺序。
        </div>
      `}

      ${recommendations.map((item, index) => `
        <article class="card option-card ${item.aiSelected ? 'ai-selected' : ''}">
          <div class="option-top">
            <div class="option-icon" aria-hidden="true">${categoryGlyph(item.activity.category)}</div>
            <div class="option-title">
              <span class="role-pill">${escapeHtml(item.role)}</span>
              <h3>${escapeHtml(item.activity.name)}</h3>
              <p>${escapeHtml(item.activity.tone)} · ${item.activity.minutes} 分钟</p>
            </div>
            <span class="type-pill">${escapeHtml(item.activity.category)}</span>
          </div>
          <p class="option-copy">${escapeHtml(item.reason)}</p>
          <div class="tag-row">
            <span class="tag">${escapeHtml(item.activity.place)}</span>
            <span class="tag">${item.activity.energy === 1 ? '低体力' : '轻活动'}</span>
            <span class="tag">${item.activity.social === 'together' ? '可以结伴' : '一个人也行'}</span>
          </div>
          <div class="option-actions">
            <button class="primary-button" type="button" data-action="choose-activity" data-value="${item.activity.id}">
              试试这个
            </button>
            <button class="quiet-button" type="button" data-action="next-set" data-value="${item.activity.id}">
              先跳过
            </button>
          </div>
        </article>
      `).join('')}

      <div class="button-stack">
        <button class="quiet-button" type="button" data-action="decline-suggestion">现在不需要建议</button>
      </div>
      <p class="footer-note">三张卡只根据当前情境排序，不表示某一种放松方式对所有人有效。</p>
    `;
  }

  function renderRun() {
    const selected = selectedRecommendation();
    if (!selected) {
      return renderOptions();
    }
    const activity = selected.activity;
    const remaining = state.timer.remaining || activity.minutes * 60;
    const total = state.timer.total || activity.minutes * 60;
    const progress = 100 - (remaining / total) * 100;

    return `
      <div class="back-row">
        <button class="back-button" type="button" data-action="back-options" aria-label="返回选项">‹</button>
        <h1>正在进行</h1>
      </div>
      <section class="card run-card">
        <div class="run-icon" aria-hidden="true">${categoryGlyph(activity.category)}</div>
        <h2>${escapeHtml(activity.name)}</h2>
        <p>${escapeHtml(activity.tone)} · 随时可以提前结束</p>
        <div class="timer-wrap" id="timerWrap" style="--progress:${progress}%">
          <div class="timer-face">
            <div class="timer-value" id="timerValue">${formatTime(remaining)}</div>
            <div class="timer-hint" id="timerHint">${state.timer.running ? '正在计时' : '准备好就开始'}</div>
          </div>
        </div>
        <div class="button-stack">
          <button class="secondary-button" type="button" id="timerButton" data-action="${state.timer.running ? 'pause-timer' : 'start-timer'}">
            ${state.timer.running ? '暂停计时' : remaining === total ? '开始计时' : '继续计时'}
          </button>
          <button class="primary-button" type="button" data-action="finish-run">我做完了，记下感受</button>
        </div>
      </section>
      <ol class="step-list">
        ${activity.steps.map((step, index) => `<li data-step="${index + 1}">${escapeHtml(step)}</li>`).join('')}
      </ol>
      <div class="note-box">这不是任务考核。如果中途觉得不舒服，停止也算一次真实反馈。</div>
    `;
  }

  function renderFeedback() {
    const selected = selectedRecommendation();
    if (!selected) return renderOptions();
    return `
      <div class="back-row">
        <button class="back-button" type="button" data-action="back-run" aria-label="返回实验">‹</button>
        <h1>完成后，记下变化</h1>
      </div>
      <section class="card card-pad" style="margin-top:14px">
        <div class="state-kicker">
          <span class="status-pill">${escapeHtml(selected.activity.name)}</span>
          <span class="text-small" style="color:var(--muted)">只需 30 秒</span>
        </div>
        <div class="question">
          <h3>现在比刚才更放松吗？</h3>
          <div class="choice-grid" role="group" aria-label="放松程度">
            ${[
              ['better', '更放松'],
              ['same', '差不多'],
              ['worse', '更紧绷']
            ].map(([value, label]) => `
              <button type="button" data-action="feedback-choice" data-group="calm" data-value="${value}" aria-pressed="${state.feedback.calm === value}">${label}</button>
            `).join('')}
          </div>
        </div>
        <div class="question">
          <h3>现在的精力呢？</h3>
          <div class="choice-grid" role="group" aria-label="精力变化">
            ${[
              ['better', '有精神一点'],
              ['same', '没变'],
              ['worse', '更累']
            ].map(([value, label]) => `
              <button type="button" data-action="feedback-choice" data-group="energy" data-value="${value}" aria-pressed="${state.feedback.energy === value}">${label}</button>
            `).join('')}
          </div>
        </div>
        <div class="question">
          <h3>这次做起来有多大负担？</h3>
          <div class="burden-row">
            <input id="burdenRange" type="range" min="1" max="5" step="1" value="${state.feedback.burden}" aria-label="活动负担">
            <strong id="burdenValue" class="tabular-nums">${state.feedback.burden} / 5</strong>
          </div>
        </div>
        <div class="question">
          <h3>以后还愿意再试吗？</h3>
          <div class="choice-grid" role="group" aria-label="重复意愿">
            ${[
              ['yes', '愿意'],
              ['maybe', '看情况'],
              ['no', '不想']
            ].map(([value, label]) => `
              <button type="button" data-action="feedback-choice" data-group="repeat" data-value="${value}" aria-pressed="${state.feedback.repeat === value}">${label}</button>
            `).join('')}
          </div>
        </div>
        <div class="question">
          <h3>除了放松，它有没有让你想继续多一点？</h3>
          <div class="choice-grid" role="group" aria-label="兴趣线索">
            ${[
              ['restore', '只想恢复'],
              ['curious', '有点好奇'],
              ['invested', '愿意继续']
            ].map(([value, label]) => `
              <button type="button" data-action="feedback-choice" data-group="interest" data-value="${value}" aria-pressed="${state.feedback.interest === value}">${label}</button>
            `).join('')}
          </div>
        </div>
        <div class="question">
          <h3>想补充一句吗？<span style="color:var(--faint);font-weight:500">可选</span></h3>
          <textarea id="feedbackNote" placeholder="例如：不想说话 / 下次想长一点 / 比想象中容易">${escapeHtml(state.feedback.note)}</textarea>
        </div>
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="submit-feedback">记入我的余力画像</button>
          <button class="quiet-button" type="button" data-action="back-home">先不记录</button>
        </div>
      </section>
      <p class="footer-note">感受没有对错。系统会把“更累”和“不想再来”当作重要信号。</p>
    `;
  }

  function renderResult() {
    const result = state.lastResult || { title: '已经记下', body: '这次体验会成为下一次推荐的一条证据。', type: 'feedback' };
    if (result.type === 'skip') {
      return `
        <section class="card result-card">
          <div class="result-check" aria-hidden="true">–</div>
          <h1>${escapeHtml(result.title)}</h1>
          <p>${escapeHtml(result.body)}</p>
          <div class="button-stack">
            <button class="primary-button" type="button" data-action="back-home">回到今天</button>
          </div>
        </section>
        <p class="footer-note">“不需要建议”也是你的真实选择，系统不只是记录完成。</p>
      `;
    }
    return `
      <section class="card result-card">
        <div class="result-check" aria-hidden="true">✓</div>
        <p class="eyebrow">这次实验已记下</p>
        <h1>${escapeHtml(result.title)}</h1>
        <p>${escapeHtml(result.body)}</p>
        <div class="learned-box">
          <strong>你的反馈如何被使用</strong>
          <span>放松、精力、负担和重复意愿会一起参与下一次排序；后续仍会保留一张低风险新方案，避免推荐越来越单一。</span>
        </div>
        ${result.exploration ? `
          <div class="exploration-box">
            <span class="status-pill">续航新线索</span>
            <strong>${escapeHtml(result.exploration.title)}</strong>
            <p>${escapeHtml(result.exploration.body)}</p>
          </div>
        ` : ''}
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="view-map">看看我的余力足迹</button>
          <button class="quiet-button" type="button" data-action="back-home">回到今天</button>
        </div>
      </section>
    `;
  }

  function renderMap() {
    const profile = E.summarizeProfile(state.history);
    const recent = state.history.slice().reverse().slice(0, 8);
    const topCategory = profile.topCategory;
    return `
      ${pageHeader('你的真实体验', '余力足迹', '这里记录的不是“健康分数”，而是你在不同状态下试过什么、是否愿意再来。')}

      <div class="compact-summary">
        <div><strong>${profile.total}</strong><span>次实验</span></div>
        <div><strong>${profile.rows.length}</strong><span>种方式</span></div>
        <div><strong>${topCategory ? escapeHtml(topCategory.label) : '待发现'}</strong><span>目前更匹配</span></div>
      </div>

      <div class="section-label"><span>个人排序</span><span>不是大众排行</span></div>
      <section class="card card-pad">
        ${profile.rows.length ? `
          <div class="bars">
            ${profile.rows.map((row) => `
              <div class="bar-row">
                <span class="bar-name">${escapeHtml(row.name)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${E.clamp(Math.round(row.score * 100), 8, 100)}%"></div></div>
                <span class="bar-value">${row.count} 次</span>
              </div>
            `).join('')}
          </div>
        ` : `<p style="margin:0;color:var(--muted);font-size:12px;line-height:1.7">还没有实验记录。先从一次很小的尝试开始吧。</p>`}
      </section>

      <div class="section-label"><span>更适合你的方向</span><span>基于当前记录</span></div>
      <section class="card card-pad">
        ${profile.categories.length ? `
          <div class="bars">
            ${profile.categories.slice(0, 5).map((row) => `
              <div class="bar-row">
                <span class="bar-name">${escapeHtml(row.label)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${E.clamp(Math.round(row.score * 100), 8, 100)}%;background:var(--coral)"></div></div>
                <span class="bar-value">${row.count} 次</span>
              </div>
            `).join('')}
          </div>
        ` : '<p style="margin:0;color:var(--muted);font-size:12px">完成一次实验后会生成。</p>'}
      </section>

      <div class="section-label"><span>续航线索</span><span>从放松走向兴趣</span></div>
      <section class="card card-pad">
        ${profile.exploration.length ? profile.exploration.slice(0, 4).map((item) => `
          <div class="explore-row">
            <div class="explore-top">
              <span class="timeline-dot">${categoryGlyph(item.category)}</span>
              <div>
                <h3>${escapeHtml(item.activityName)}</h3>
                <p>${escapeHtml(item.label)} · ${item.count} 次正向探索反馈</p>
              </div>
            </div>
            <p>${escapeHtml(item.nextStep)}</p>
          </div>
        `).join('') : '<p style="margin:0;color:var(--muted);font-size:12px;line-height:1.7">如果某次活动不仅让你恢复，还带来一点好奇或继续意愿，它会出现在这里。</p>'}
      </section>

      <div class="section-label"><span>最近记录</span><span>感受比标签重要</span></div>
      <section class="card card-pad">
        ${recent.length ? recent.map((item) => `
          <div class="timeline-item">
            <span class="timeline-dot">${categoryGlyph(item.category)}</span>
            <div>
              <h3>${escapeHtml(item.activityName)}</h3>
              <p>${item.calm === 'better' ? '更放松' : item.calm === 'worse' ? '更紧绷' : '差不多'} ·
                ${item.energy === 'better' ? '精力更好' : item.energy === 'worse' ? '更累' : '精力没变'} ·
                负担 ${item.burden}/5
                ${item.note ? `<br>“${escapeHtml(item.note)}”` : ''}
              </p>
            </div>
          </div>
        `).join('') : '<p style="margin:0;color:var(--muted);font-size:12px">暂无记录。</p>'}
      </section>

      <div class="note-box">当前为本地规则解释，不声称发现因果关系。它在寻找“你的哪些体验反复出现”，而不是给你下诊断。</div>
    `;
  }

  function renderSettings() {
    return `
      ${pageHeader('数据与边界', '我的设置', '所有涉及健康的数据都应可见、可追溯、可撤回。')}

      <div class="section-label"><span>数据来源</span><span>全部可关闭</span></div>
      <section class="card card-pad data-table">
        <div class="data-row"><span>当前数据集</span><strong>${escapeHtml(state.health.source)}</strong></div>
        <div class="data-row"><span>最后更新</span><strong>${escapeHtml(state.health.lastSync || '尚未录入')}</strong></div>
        <div class="data-row"><span>睡眠 / 静息心率</span><strong>${state.health.hasData ? `${state.health.sleepHours} 小时 / ${state.health.restingHr} 次/分` : '未录入'}</strong></div>
        <div class="data-row"><span>步数 / 活动量</span><strong>${state.health.hasData ? `近7日 ${Math.round(state.health.steps7d)} 步/日` : '未录入'}</strong></div>
        <div class="data-row"><span>主观状态</span><strong>${checkInComplete() ? '已完成签到' : '未填写'}</strong></div>
        <div class="data-row"><span>数据覆盖</span><strong>${Math.round(state.health.coverage * 100)}%${state.health.missingWindow ? ' · 有缺失时段' : ''}</strong></div>
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="edit-health-data">手动填写我的健康数据</button>
          <button class="secondary-button" type="button" data-action="read-device">读取智能穿戴设备</button>
        </div>
      </section>

      <div class="section-label"><span>用户可以控制</span><span>无需注册</span></div>
      <section class="card card-pad">
        <div class="setting-row">
          <div class="setting-copy"><strong>使用穿戴数据线索</strong><span>关闭后只用你的主观签到</span></div>
          <label class="switch"><input type="checkbox" data-setting="useHealth" ${state.settings.useHealth ? 'checked' : ''}><span></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>接收恢复实验建议</strong><span>可以随时暂停，不使用连续签到催促</span></div>
          <label class="switch"><input type="checkbox" data-setting="suggestions" ${state.settings.suggestions ? 'checked' : ''}><span></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>保留本机体验记录</strong><span>关闭后本次仍可使用，但不会继续保存</span></div>
          <label class="switch"><input type="checkbox" data-setting="saveHistory" ${state.settings.saveHistory ? 'checked' : ''}><span></span></label>
        </div>
      </section>

      <div class="section-label"><span>AI 采用的记忆</span><span>可随时关闭</span></div>
      <section class="card card-pad">
        ${(state.aiMemory || []).length ? state.aiMemory.map((memory) => `
          <div class="setting-row memory-row">
            <div class="setting-copy">
              <strong>${escapeHtml(memory.text)}</strong>
              <span>${escapeHtml(memory.source)}${memory.enabled ? '' : ' · 已停用'}</span>
            </div>
            <label class="switch"><input type="checkbox" data-memory="${escapeHtml(memory.id)}" ${memory.enabled ? 'checked' : ''} aria-label="启用记忆：${escapeHtml(memory.text)}"><span></span></label>
          </div>
        `).join('') : '<p style="margin:0;color:var(--muted);font-size:12px;line-height:1.7">完成实验并反馈后，AI 才会形成可编辑的记忆。</p>'}
        <div class="data-note">这里只展示 AI 会采用的高层偏好，不保存原始对话。关闭一条记忆不会删除你的历史反馈。</div>
      </section>

      <div class="section-label"><span>关于 AI</span><span>当前为可离线演示</span></div>
      <section class="card card-pad">
        <p style="margin:0;color:var(--muted);font-size:11.5px;line-height:1.7">
          AI 负责理解自然语言状态、从安全活动库中排序并解释推荐；服务端会校验模型只能返回既有活动 ID。
          未配置模型或断网时，应用自动切换到透明离线规则。
        </p>
        <div class="data-table" style="margin-top:12px">
          <div class="data-row"><span>AI 状态</span><strong>${escapeHtml(aiStatusLabel())}</strong></div>
          <div class="data-row"><span>服务模式</span><strong>${escapeHtml(state.ai.mode || '尚未连接')}</strong></div>
          <div class="data-row"><span>模型</span><strong>${escapeHtml(state.ai.model || '未配置')}</strong></div>
        </div>
        <button class="secondary-button" type="button" data-action="retry-ai" style="margin-top:13px">检查或连接 AI</button>
      </section>

      <div class="button-stack">
        <button class="secondary-button" type="button" data-action="export">导出本机记录 JSON</button>
        <button class="danger-button" type="button" data-action="reset">清空本机记录</button>
      </div>
      <p class="footer-note">网页原型不会直接访问手机健康权限；Android版通过本地原生桥或云端代理连接设备和模型，不提供诊断或治疗建议。</p>
    `;
  }

  function openCorrectionSheet() {
    sheet.innerHTML = `
      <h2>哪里不太像？</h2>
      <p>系统会降低对应证据的权重，下一次以你的修正为准。</p>
      ${E.CORRECTIONS.map((item) => `
        <button class="correction-option" type="button" data-action="apply-correction" data-value="${item.id}">
          <span>
            <strong>${escapeHtml(item.label)}</strong>
            <span>${escapeHtml(item.detail)}</span>
          </span>
        </button>
      `).join('')}
      <div class="button-stack">
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('button')?.focus();
  }

  function openPrivacySheet() {
    sheet.innerHTML = `
      <h2>这次不推荐</h2>
      <p>你仍然可以记录自己的状态。小有余力不会把“不做”当成失败，也不会继续催促。</p>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="decline-suggestion">好，今天不打扰</button>
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('button')?.focus();
  }

  function openCustomFeelingSheet() {
    sheet.innerHTML = `
      <h2>用自己的话说</h2>
      <p>不需要选一个标准标签。写一个词或一两句话，AI和推荐会把它当作你的真实表达。</p>
      <textarea id="customFeelingInput" maxlength="60" placeholder="例如：刚运动完，身体很累，但脑子很兴奋">${escapeHtml(state.checkIn.customFeeling || '')}</textarea>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="save-custom-feeling">记下这个状态</button>
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    window.setTimeout(() => document.getElementById('customFeelingInput')?.focus(), 80);
  }

  function saveCustomFeeling() {
    const input = document.getElementById('customFeelingInput');
    const value = String(input?.value || '').trim().slice(0, 60);
    if (value.length < 2) {
      toast('请至少写一个词');
      return;
    }
    state.checkIn.feeling = 'custom';
    state.checkIn.customFeeling = value;
    clearAiPlan();
    persist();
    closeSheet(false);
    render();
    toast('已按你的描述记录');
  }

  function openDataInfoSheet() {
    const hasData = state.health.hasData;
    const sourceText = !hasData
      ? '现在还没有健康数据。应用不会先放一组演示数值替你做判断。'
      : state.health.isDemo
      ? '当前页面使用七天演示穿戴数据，用于展示缺失信息、不确定性和推荐流程；不代表真实用户。'
      : '当前状态来自你刚刚手动录入或设备桥接的数据。';
    sheet.innerHTML = `
      <h2>${!hasData ? '还没有健康数据' : state.health.isDemo ? '当前是演示数据' : '当前是我的数据'}</h2>
      <p>${sourceText}</p>
      ${hasData ? `<div class="data-table">
        <div class="data-row"><span>数据来源</span><strong>${escapeHtml(state.health.source)}</strong></div>
        <div class="data-row"><span>最后更新</span><strong>${escapeHtml(state.health.lastSync)}</strong></div>
        <div class="data-row"><span>数据覆盖</span><strong>${Math.round(state.health.coverage * 100)}%</strong></div>
      </div>` : ''}
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="edit-health-data">${hasData ? '编辑健康数据' : '手动填写健康数据'}</button>
        <button class="secondary-button" type="button" data-action="read-device">读取智能穿戴设备</button>
        ${!hasData ? '<button class="quiet-button" type="button" data-action="load-demo-health">载入演示数据（仅用于体验）</button>' : ''}
        <button class="quiet-button" type="button" data-action="close-sheet">关闭</button>
      </div>
      <p class="footer-note" style="text-align:left">Android 正式版将通过 Health Connect、OPPO健康服务或厂商授权接口读取设备数据；网页原型不能直接访问手机健康权限。</p>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('button')?.focus();
  }

  function loadDemoHealthData() {
    Object.assign(state.health, demoHealth());
    state.correction = null;
    clearAiPlan();
    persist();
    closeSheet(false);
    render();
    toast('已载入演示数据，未代表真实用户');
  }

  function openHealthEditor() {
    const health = state.health;
    const field = (id, label, value, attrs) => `
      <label class="health-field">
        <span>${escapeHtml(label)}</span>
        <input id="${id}" type="number" value="${escapeHtml(value)}" ${attrs}>
      </label>
    `;
    sheet.innerHTML = `
      <h2>填写我的健康数据</h2>
      <p>可以填写手表/手环里的数值，也可以手工填入；保存后会标记为“我的数据”，不再标为演示。</p>
      <div class="health-grid">
        ${field('healthSleep', '昨夜睡眠（小时）', health.sleepHours, 'min="0" max="16" step="0.1"')}
        ${field('healthBaseSleep', '平时睡眠（小时）', health.baselineSleepHours, 'min="0" max="16" step="0.1"')}
        ${field('healthHr', '静息心率（次/分）', health.restingHr, 'min="30" max="220" step="1"')}
        ${field('healthBaseHr', '平时静息心率', health.baselineRestingHr, 'min="30" max="220" step="1"')}
        ${field('healthSteps', '近7日日均步数', health.steps7d, 'min="0" max="100000" step="100"')}
        ${field('healthBaseSteps', '平时日均步数', health.baselineSteps, 'min="0" max="100000" step="100"')}
        ${field('healthCoverage', '数据覆盖率（%）', Math.round(health.coverage * 100), 'min="0" max="100" step="1"')}
      </div>
      <label class="health-field full">
        <span>未佩戴或缺失时段</span>
        <input id="healthMissing" type="text" maxlength="60" value="${escapeHtml(health.missingWindow || '')}">
      </label>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="save-health-data">保存我的数据</button>
        <button class="quiet-button" type="button" data-action="open-data-info">返回数据说明</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('input,button')?.focus();
  }

  function saveHealthData() {
    const readNumber = (id) => Number(document.getElementById(id)?.value);
    const next = {
      sleepHours: readNumber('healthSleep'),
      baselineSleepHours: readNumber('healthBaseSleep'),
      restingHr: readNumber('healthHr'),
      baselineRestingHr: readNumber('healthBaseHr'),
      steps7d: readNumber('healthSteps'),
      baselineSteps: readNumber('healthBaseSteps'),
      coverage: readNumber('healthCoverage') / 100,
      missingWindow: String(document.getElementById('healthMissing')?.value || '').trim().slice(0, 60)
    };
    const valid =
      next.sleepHours >= 0 && next.sleepHours <= 16 &&
      next.baselineSleepHours >= 0 && next.baselineSleepHours <= 16 &&
      next.restingHr >= 30 && next.restingHr <= 220 &&
      next.baselineRestingHr >= 30 && next.baselineRestingHr <= 220 &&
      next.steps7d >= 0 && next.steps7d <= 100000 &&
      next.baselineSteps >= 0 && next.baselineSteps <= 100000 &&
      next.coverage >= 0 && next.coverage <= 1;
    if (!valid) {
      toast('有些数值超出合理范围，请检查一下');
      return;
    }
    Object.assign(state.health, next, {
      source: '手动录入数据',
      lastSync: '刚刚手动更新',
      isDemo: false,
      hasData: true
    });
    state.correction = null;
    clearAiPlan();
    persist();
    closeSheet(false);
    render();
    toast('我的健康数据已更新');
  }

  async function readDeviceData() {
    if (typeof window.HuixueHealth?.readLatest !== 'function') {
      sheet.innerHTML = `
        <h2>网页无法直接读取手表</h2>
        <p>当前是浏览器原型，无法申请 Android Health Connect、OPPO健康服务或小米/华为厂商权限。这不是接口报错，而是运行环境限制。</p>
        <div class="learned-box">
          <strong>Android版接入方式</strong>
          <span>Android 页面通过 HuixueHealth 原生桥调用 Health Connect / OPPO健康服务，授权后返回睡眠、步数、活动量和静息心率，并带上来源与更新时间。</span>
        </div>
        <div class="button-stack">
          <button class="primary-button" type="button" data-action="edit-health-data">先手动填写</button>
          <button class="quiet-button" type="button" data-action="open-data-info">返回</button>
        </div>
      `;
      sheetWrap.hidden = false;
      return;
    }
    try {
      const data = await window.HuixueHealth.readLatest();
      Object.assign(state.health, {
        sleepHours: Number(data.sleepHours),
        baselineSleepHours: Number(data.baselineSleepHours ?? state.health.baselineSleepHours),
        restingHr: Number(data.restingHr),
        baselineRestingHr: Number(data.baselineRestingHr ?? state.health.baselineRestingHr),
        steps7d: Number(data.steps7d),
        baselineSteps: Number(data.baselineSteps ?? state.health.baselineSteps),
        coverage: Number(data.coverage ?? 1),
        missingWindow: String(data.missingWindow || ''),
        source: String(data.source || '智能穿戴设备'),
        lastSync: String(data.lastSync || '刚刚'),
        isDemo: false,
        hasData: true
      });
      clearAiPlan();
      persist();
      closeSheet(false);
      render();
      toast('已读取设备数据');
    } catch (error) {
      toast('设备授权失败，可改用手动填写');
    }
  }

  function setScenario(scenarioId) {
    if (!state.scenarios.some((scenario) => scenario.id === scenarioId)) return;
    state.scenario = scenarioId;
    state.plan = null;
    persist();
    render();
    toast('已切换到' + scenarioMeta(scenarioId).label);
  }

  function useHomeScenario(scenarioId) {
    if (!state.scenarios.some((scenario) => scenario.id === scenarioId)) return;
    state.scenario = scenarioId;
    state.plan = null;
    state.tab = 'plan';
    state.screen = 'home';
    persist();
    render();
  }

  function toggleHomeScenario(scenarioId, enabled, keepSheetOpen) {
    const scenario = state.scenarios.find((item) => item.id === scenarioId);
    if (!scenario) return;
    scenario.showOnHome = enabled == null ? !scenario.showOnHome : Boolean(enabled);
    if (!scenario.showOnHome && state.scenario === scenarioId) {
      const fallback =
        state.scenarios.find((item) => item.id !== scenarioId && item.showOnHome) ||
        state.scenarios.find((item) => item.id !== scenarioId);
      if (fallback) state.scenario = fallback.id;
    }
    persist();
    if (keepSheetOpen) {
      toast(scenario.showOnHome ? '已放到首页' : '已从首页移除');
      return;
    }
    render();
    toast(scenario.showOnHome ? '已放到首页' : '已从首页移除');
  }

  function openScenarioEditor() {
    sheet.innerHTML = `
      <h2>添加我的常见场景</h2>
      <p>比如“社团活动”“实习”“开题汇报”，只写你平时真的会遇到的。</p>
      <label class="health-field full">
        <span>场景名称</span>
        <input id="scenarioName" type="text" maxlength="16" placeholder="例如：开题汇报">
      </label>
      <label class="health-field full" style="margin-top:10px">
        <span>一句说明（可选）</span>
        <input id="scenarioHint" type="text" maxlength="30" placeholder="例如：查资料、做汇报、听反馈">
      </label>
      <label class="form-check" style="margin-top:12px">
        <input id="scenarioShowOnHome" type="checkbox" checked>
        <span>显示在 App 首页</span>
      </label>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="save-scenario">保存场景</button>
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    window.setTimeout(() => document.getElementById('scenarioName')?.focus(), 80);
  }

  function saveScenario() {
    const label = String(document.getElementById('scenarioName')?.value || '').trim().slice(0, 16);
    const hint = String(document.getElementById('scenarioHint')?.value || '').trim().slice(0, 30) || '我的常用场景';
    const showOnHome = Boolean(document.getElementById('scenarioShowOnHome')?.checked);
    if (label.length < 2) {
      toast('场景名称至少写两个字');
      return;
    }
    if (state.scenarios.some((scenario) => scenario.label === label)) {
      toast('已经有同名场景了');
      return;
    }
    const scenario = {
      id: 'custom-' + Date.now(),
      label,
      hint,
      custom: true,
      showOnHome
    };
    state.scenarios.push(scenario);
    state.scenario = scenario.showOnHome
      ? scenario.id
      : state.scenarios.find((item) => item.showOnHome)?.id || scenario.id;
    state.plan = null;
    persist();
    closeSheet(false);
    render();
    toast('我的场景已添加');
  }

  function openScenarioManager() {
    sheet.innerHTML = `
      <h2>管理首页常见场景</h2>
      <p>打开“首页”开关的场景，会直接显示在小有余力首页。</p>
      <div class="scenario-manage-list">
        ${state.scenarios.map((scenario) => `
          <div class="setting-row">
            <div class="setting-copy">
              <strong>${escapeHtml(scenario.label)}</strong>
              <span>${escapeHtml(scenario.hint)}</span>
            </div>
            <div class="scenario-row-actions">
              <label class="switch">
                <input type="checkbox" data-scenario-pin="${escapeHtml(scenario.id)}" ${scenario.showOnHome ? 'checked' : ''} aria-label="首页显示${escapeHtml(scenario.label)}">
                <span></span>
              </label>
              ${scenario.custom ? `<button class="text-button" type="button" data-action="remove-scenario" data-value="${escapeHtml(scenario.id)}">删除</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="open-scenario-editor">＋ 添加新场景</button>
        <button class="quiet-button" type="button" data-action="close-scenario-manager">完成</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('button')?.focus();
  }

  function removeScenario(scenarioId) {
    const scenario = state.scenarios.find((item) => item.id === scenarioId);
    if (!scenario || !scenario.custom) return;
    if (!window.confirm('删除自定义场景“' + scenario.label + '”吗？')) return;
    state.scenarios = state.scenarios.filter((item) => item.id !== scenarioId);
    if (state.scenario === scenarioId) {
      state.scenario = state.scenarios[0]?.id || 'exam';
    }
    state.plan = null;
    persist();
    closeSheet(false);
    render();
    toast('场景已删除');
  }

  function loadExampleTasks() {
    const current = scenarioMeta(state.scenario);
    if (!current) {
      toast('先把一个场景放到首页并选中');
      return;
    }
    if (current.custom) {
      toast('自定义场景没有内置示例，直接添加你的任务吧');
      return;
    }
    if (state.tasks.some((task) => !task.demo)) {
      if (!window.confirm('这会替换你手动添加的任务，继续吗？')) return;
    }
    state.tasks = exampleTasksFor(state.scenario);
    state.plan = null;
    persist();
    render();
    toast('已载入' + scenarioMeta(state.scenario).label + '示例');
  }

  function openTaskEditor() {
    sheet.innerHTML = `
      <h2>添加任务或截止时间</h2>
      <p>预计耗时是粗略估计，不需要很准确。它只用于检查计划是否过满。</p>
      <label class="health-field full">
        <span>任务名称</span>
        <input id="taskName" type="text" maxlength="80" placeholder="例如：论文方法部分">
      </label>
      <div class="health-grid">
        <label class="health-field">
          <span>类型</span>
          <select id="taskType">
            <option>复习</option><option>练习</option><option>论文</option>
            <option>比赛</option><option>DDL</option><option>课程</option>
            <option>考试</option><option>其他</option>
          </select>
        </label>
        <label class="health-field">
          <span>截止日期</span>
          <input id="taskDue" type="date" value="${localDateOffset(1)}">
        </label>
        <label class="health-field">
          <span>预计总时长（分钟）</span>
          <input id="taskEstimate" type="number" min="5" max="1440" step="5" value="60">
        </label>
        <label class="health-field">
          <span>当前完成度（%）</span>
          <input id="taskProgress" type="number" min="0" max="100" step="5" value="0">
        </label>
      </div>
      <label class="form-check">
        <input id="taskEvent" type="checkbox">
        <span>这是固定日程或考试日期，只显示日期，不需要标记完成</span>
      </label>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="save-task">保存任务</button>
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    window.setTimeout(() => document.getElementById('taskName')?.focus(), 80);
  }

  function saveTask() {
    const name = String(document.getElementById('taskName')?.value || '').trim().slice(0, 80);
    const type = String(document.getElementById('taskType')?.value || '其他');
    const dueDate = String(document.getElementById('taskDue')?.value || '');
    const estimateMinutes = Number(document.getElementById('taskEstimate')?.value);
    const progress = Number(document.getElementById('taskProgress')?.value);
    const event = Boolean(document.getElementById('taskEvent')?.checked);
    if (name.length < 2) {
      toast('请写清楚任务名称');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      toast('请选择截止日期');
      return;
    }
    if (!Number.isFinite(estimateMinutes) || estimateMinutes < 5 || estimateMinutes > 1440) {
      toast('预计时长应在 5—1440 分钟之间');
      return;
    }
    if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
      toast('完成度应在 0—100% 之间');
      return;
    }
    state.tasks.push({
      id: 'task-' + Date.now(),
      name,
      type: event && type === '其他' ? '日程' : type,
      dueDate,
      estimateMinutes: event ? 0 : Math.round(estimateMinutes),
      progress: event ? 0 : Math.round(progress),
      fixed: event,
      event,
      demo: false
    });
    state.tasks.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
    state.plan = null;
    persist();
    closeSheet(false);
    render();
    toast('任务已加入时间轴');
  }

  function completeTask(taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    task.progress = 100;
    state.plan = null;
    persist();
    render();
    toast('任务已标记完成');
  }

  function removeTask(taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    if (!window.confirm('移除任务“' + task.name + '”吗？')) return;
    state.tasks = state.tasks.filter((item) => item.id !== taskId);
    state.plan = null;
    persist();
    render();
    toast('任务已移除');
  }

  function openBoundaryEditor() {
    const b = state.boundaries;
    sheet.innerHTML = `
      <h2>设置余力底线</h2>
      <p>这些是 AI 规划时不能默认突破的边界。你可以随时修改，但改动前请考虑真实精力。</p>
      <div class="health-grid">
        <label class="health-field"><span>开始安排时间</span><input id="boundaryStart" type="time" value="${escapeHtml(b.startTime || '')}"></label>
        <label class="health-field"><span>不再自动安排</span><input id="boundaryBed" type="time" value="${escapeHtml(b.bedtime || '')}"></label>
        <label class="health-field"><span>今天可安排（分钟）</span><input id="boundaryToday" type="number" min="15" max="1440" step="15" value="${b.availableTodayMinutes ?? ''}" placeholder="例如 120"></label>
        <label class="health-field"><span>本周可用（分钟）</span><input id="boundaryWeek" type="number" min="0" max="10080" step="30" value="${b.weeklyAvailableMinutes ?? ''}" placeholder="例如 600"></label>
        <label class="health-field"><span>连续专注上限</span><input id="boundaryFocus" type="number" min="10" max="180" step="5" value="${b.maxFocusMinutes ?? ''}" placeholder="例如 45"></label>
        <label class="health-field"><span>恢复间隔（分钟）</span><input id="boundaryRest" type="number" min="0" max="60" step="5" value="${b.restMinutes ?? ''}" placeholder="例如 10"></label>
      </div>
      <div class="button-stack">
        <button class="primary-button" type="button" data-action="save-boundaries">保存我的边界</button>
        <button class="quiet-button" type="button" data-action="close-sheet">取消</button>
      </div>
    `;
    sheetWrap.hidden = false;
    sheet.querySelector('input,button')?.focus();
  }

  function saveBoundaries() {
    const get = (id) => document.getElementById(id)?.value;
    const next = {
      startTime: String(get('boundaryStart') || ''),
      bedtime: String(get('boundaryBed') || ''),
      availableTodayMinutes: Number(get('boundaryToday')),
      weeklyAvailableMinutes: Number(get('boundaryWeek')),
      maxFocusMinutes: Number(get('boundaryFocus')),
      restMinutes: Number(get('boundaryRest'))
    };
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    const start = Number(next.startTime.slice(0, 2)) * 60 + Number(next.startTime.slice(3));
    const bed = Number(next.bedtime.slice(0, 2)) * 60 + Number(next.bedtime.slice(3));
    const valid =
      timePattern.test(next.startTime) && timePattern.test(next.bedtime) && start < bed &&
      next.availableTodayMinutes >= 15 && next.availableTodayMinutes <= 1440 &&
      next.weeklyAvailableMinutes >= 0 && next.weeklyAvailableMinutes <= 10080 &&
      next.maxFocusMinutes >= 10 && next.maxFocusMinutes <= 180 &&
      next.restMinutes >= 0 && next.restMinutes <= 60;
    if (!valid) {
      toast('边界数值不合理，请检查时间和分钟数');
      return;
    }
    state.boundaries = next;
    state.plan = null;
    persist();
    closeSheet(false);
    render();
    toast('余力底线已更新');
  }

  function setPlanningMode(mode) {
    if (!['off', 'suggest', 'draft'].includes(mode)) return;
    state.planningMode = mode;
    if (mode === 'off') state.plan = null;
    persist();
    render();
  }

  function parseIcsDate(raw) {
    const value = String(raw || '').trim().replace(/^.*:/, '');
    const digits = value.replace(/[^0-9]/g, '');
    if (digits.length < 8) return null;
    return digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6, 8);
  }

  function parseIcsContent(content) {
    const lines = String(content || '')
      .replace(/\r?\n[ \t]/g, '')
      .split(/\r?\n/);
    const events = [];
    let active = null;
    lines.forEach((line) => {
      if (line === 'BEGIN:VEVENT') {
        active = {};
      } else if (line === 'END:VEVENT') {
        if (active?.summary && active?.dueDate) events.push(active);
        active = null;
      } else if (active) {
        if (line.startsWith('SUMMARY')) active.summary = line.replace(/^.*:/, '').trim().slice(0, 80);
        if (line.startsWith('DTSTART')) active.dueDate = parseIcsDate(line);
      }
    });
    return events.slice(0, 20).map((event, index) => ({
      id: 'ics-' + Date.now() + '-' + index,
      name: event.summary,
      type: '日历',
      dueDate: event.dueDate,
      estimateMinutes: 0,
      progress: 0,
      fixed: true,
      event: true,
      demo: false,
      source: 'ICS'
    }));
  }

  async function importIcsFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseIcsContent(text);
      if (!imported.length) {
        toast('没有在 ICS 中找到带日期和标题的事件');
        return;
      }
      const existingKeys = new Set(state.tasks.map((task) => task.name + '|' + task.dueDate));
      const fresh = imported.filter((task) => !existingKeys.has(task.name + '|' + task.dueDate));
      state.tasks = state.tasks.concat(fresh);
      state.tasks.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
      state.plan = null;
      persist();
      render();
      toast('已导入 ' + fresh.length + ' 个日历事项');
    } catch (error) {
      toast('ICS 读取失败，请检查文件格式');
    }
  }

  async function generatePlan() {
    if (state.planningMode === 'off') return;
    if (!state.tasks.length) {
      toast('先添加至少一个任务');
      return;
    }
    if (!capacitySummary().configured) {
      toast('先设置你的余力底线');
      openBoundaryEditor();
      return;
    }
    if (location.protocol === 'file:') {
      openAiSetupSheet();
      return;
    }

    state.planLoading = true;
    persist();
    render();
    try {
      const response = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scenario: state.scenario,
          planningMode: state.planningMode,
          tasks: state.tasks.slice(0, 20),
          boundaries: state.boundaries,
          checkIn: state.checkIn,
          healthSummary: aiHealthSummary(),
          recentExperienceSummary: recentExperienceSummary(),
          memory: activeMemorySummary(),
          recoveryCandidates: suggestions().map((item) => ({
            id: item.activity.id,
            name: item.activity.name,
            minutes: item.activity.minutes,
            energy: item.activity.energy,
            social: item.activity.social
          }))
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.plan) {
        throw new Error(data.message || data.error || 'PLAN_REQUEST_FAILED');
      }
      state.ai.status = 'ready';
      state.ai.mode = data.meta?.mode || 'live';
      state.ai.provider = data.meta?.provider || state.ai.provider;
      state.ai.model = data.meta?.model || state.ai.model;
      state.plan = Object.assign({}, data.plan, {
        meta: data.meta || {},
        generatedAt: new Date().toISOString()
      });
      state.planLoading = false;
      state.interactionLog.push({
        at: new Date().toISOString(),
        type: 'ai_plan',
        scenario: state.scenario,
        planningMode: state.planningMode,
        blockCount: data.plan.blocks.length
      });
      persist();
      render();
    } catch (error) {
      state.planLoading = false;
      state.plan = null;
      state.ai.status = 'error';
      persist();
      render();
      toast('计划服务暂不可用，任务和边界已保留');
    }
  }

  function closeSheet(returnFocus) {
    sheetWrap.hidden = true;
    sheet.innerHTML = '';
    if (returnFocus !== false) {
      document.querySelector('[data-action="open-correction"]')?.focus();
    }
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(() => toastEl.classList.remove('show'), 1900);
  }

  function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const rest = value % 60;
    return String(minutes).padStart(2, '0') + ':' + String(rest).padStart(2, '0');
  }

  function stopTimer() {
    if (timerId) window.clearInterval(timerId);
    timerId = null;
    state.timer.running = false;
  }

  function updateTimerView() {
    const value = document.getElementById('timerValue');
    const hint = document.getElementById('timerHint');
    const wrap = document.getElementById('timerWrap');
    const button = document.getElementById('timerButton');
    if (!value || !hint || !wrap || !button) return;
    const progress = state.timer.total
      ? 100 - (state.timer.remaining / state.timer.total) * 100
      : 0;
    value.textContent = formatTime(state.timer.remaining);
    hint.textContent = state.timer.running ? '正在计时' : '已暂停';
    wrap.style.setProperty('--progress', progress + '%');
    button.textContent = state.timer.running ? '暂停计时' : '继续计时';
    button.dataset.action = state.timer.running ? 'pause-timer' : 'start-timer';
  }

  function startTimer() {
    if (timerId) return;
    if (state.timer.remaining <= 0) {
      state.timer.remaining = state.timer.total;
    }
    state.timer.running = true;
    render();
    timerId = window.setInterval(() => {
      state.timer.remaining = Math.max(0, state.timer.remaining - 1);
      if (state.timer.remaining <= 0) {
        stopTimer();
        toast('时间到了。完成还是提前停止，都由你决定。');
      }
      updateTimerView();
    }, 1000);
  }

  function pauseTimer() {
    stopTimer();
    updateTimerView();
  }

  function chooseActivity(id) {
    const chosen = optionSet().find((item) => item.activity.id === id);
    if (!chosen) return;
    state.selectedId = id;
    state.timer = {
      total: chosen.activity.minutes * 60,
      remaining: chosen.activity.minutes * 60,
      running: false
    };
    state.screen = 'run';
    state.feedback = defaultFeedback();
    state.interactionLog.push({
      at: new Date().toISOString(),
      type: 'choose',
      activityId: id
    });
    persist();
    render();
  }

  function skipRecommendationSet(index) {
    const id = String(index);
    if (!state.skippedIds.includes(id)) state.skippedIds.push(id);
    state.interactionLog.push({
      at: new Date().toISOString(),
      type: 'skip_card',
      activityId: id
    });
    persist();
    render();
    toast('已换一张，不会记录为失败');
  }

  function submitFeedback() {
    if (!state.feedback.calm) {
      toast('请先选择放松程度');
      return;
    }
    if (!state.feedback.energy) {
      toast('请先选择精力变化');
      return;
    }
    if (!state.feedback.repeat) {
      toast('请选择以后是否愿意再试');
      return;
    }
    if (!state.feedback.interest) {
      toast('请选择这次有没有带来一点兴趣');
      return;
    }
    const note = document.getElementById('feedbackNote');
    state.feedback.note = note ? note.value.trim() : '';
    const record = E.applyFeedback(state.history, state.selectedId, state.feedback);
    rememberFeedback(record);
    state.lastResult = Object.assign({ type: 'feedback' }, E.resultMessage(record, state.history));
    state.interactionLog.push({
      at: new Date().toISOString(),
      type: 'feedback',
      activityId: state.selectedId,
      calm: state.feedback.calm,
      energy: state.feedback.energy,
      burden: state.feedback.burden,
      repeat: state.feedback.repeat,
      interest: state.feedback.interest
    });
    stopTimer();
    state.screen = 'result';
    persist();
    render();
  }

  function upsertMemory(memory) {
    if (!Array.isArray(state.aiMemory)) state.aiMemory = [];
    const existing = state.aiMemory.find((item) => item.id === memory.id);
    if (existing) {
      Object.assign(existing, memory, { enabled: true });
    } else {
      state.aiMemory.unshift(Object.assign({ enabled: true }, memory));
    }
    state.aiMemory = state.aiMemory.slice(0, 8);
  }

  function rememberFeedback(record) {
    const negative =
      record.calm === 'worse' ||
      record.energy === 'worse' ||
      Number(record.burden) >= 4 ||
      record.repeat === 'no';
    if (negative) {
      upsertMemory({
        id: 'avoid-' + record.activityId,
        type: 'avoid-activity',
        value: record.activityId,
        text: '当前状态下，减少“' + record.activityName + '”',
        source: '来自你在本次实验后的明确反馈'
      });
      return;
    }
    if (record.calm === 'better') {
      upsertMemory({
        id: 'prefer-' + record.category,
        type: 'prefer-category',
        value: record.category,
        text: (E.CATEGORY_LABELS[record.category] || record.category) + '类通常更容易让我恢复',
        source: '来自最近一次正向体验'
      });
    }
    if (record.interest && record.interest !== 'restore') {
      upsertMemory({
        id: 'interest-' + record.activityId,
        type: 'interest-activity',
        value: record.activityId,
        text: '“' + record.activityName + '”让我愿意继续探索',
        source: '来自最近一次兴趣反馈'
      });
    }
  }

  function declineSuggestion() {
    state.interactionLog.push({
      at: new Date().toISOString(),
      type: 'decline'
    });
    state.lastResult = {
      type: 'skip',
      title: '好，今天不打扰你',
      body: '有时不行动也是当前最合适的选择。你可以随时回来再试一次。'
    };
    stopTimer();
    closeSheet(false);
    state.screen = 'result';
    persist();
    render();
  }

  function exportData() {
    const data = Object.assign(E.exportState(state.history, state.settings), {
      aiMemory: state.aiMemory,
      aiNote: state.ai.note
    });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'huixue-lab-records.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    toast('记录已导出');
  }

  function resetData() {
    if (!window.confirm('确定清空本机的实验记录吗？这个原型没有云端备份。')) return;
    stopTimer();
    state.history = [];
    state.aiMemory = [];
    state.health = defaultHealth();
    state.checkIn = {
      feeling: null,
      energy: null,
      minutes: null,
      social: null,
      customFeeling: ''
    };
    state.scenario = null;
    state.scenarios = defaultScenarios();
    state.tasks = [];
    state.boundaries = defaultBoundaries();
    state.planningMode = 'draft';
    state.plan = null;
    state.planLoading = false;
    state.chat = { messages: [], loading: false, error: null, lastPlan: null };
    state.interactionLog = [];
    state.selectedId = null;
    state.lastResult = null;
    state.screen = 'home';
    state.tab = 'home';
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      // 无可清除的本地记录。
    }
    render();
    toast('本机记录已清空');
  }

  function setCheckIn(field, value) {
    if (field === 'energy' || field === 'minutes') {
      state.checkIn[field] = Number(value);
    } else {
      state.checkIn[field] = value;
    }
    if (field === 'feeling' && value !== 'custom') {
      delete state.checkIn.customFeeling;
    }
    clearAiPlan();
    persist();
    render();
  }

  function onAction(action, target) {
    switch (action) {
      case 'set-feeling':
        setCheckIn('feeling', target.dataset.value);
        break;
      case 'open-custom-feeling':
        openCustomFeelingSheet();
        break;
      case 'save-custom-feeling':
        saveCustomFeeling();
        break;
      case 'set-energy':
        setCheckIn('energy', target.dataset.value);
        break;
      case 'set-minutes':
        setCheckIn('minutes', target.dataset.value);
        break;
      case 'set-social':
        setCheckIn('social', target.dataset.value);
        break;
      case 'set-scenario':
        setScenario(target.dataset.value);
        break;
      case 'use-home-scenario':
        useHomeScenario(target.dataset.value);
        break;
      case 'toggle-home-scenario':
        toggleHomeScenario(target.dataset.value);
        break;
      case 'manage-scenarios':
        openScenarioManager();
        break;
      case 'open-scenario-editor':
        openScenarioEditor();
        break;
      case 'save-scenario':
        saveScenario();
        break;
      case 'remove-scenario':
        removeScenario(target.dataset.value);
        break;
      case 'close-scenario-manager':
        closeSheet(false);
        render();
        break;
      case 'load-example-tasks':
        loadExampleTasks();
        break;
      case 'open-task-editor':
        openTaskEditor();
        break;
      case 'save-task':
        saveTask();
        break;
      case 'complete-task':
        completeTask(target.dataset.value);
        break;
      case 'remove-task':
        removeTask(target.dataset.value);
        break;
      case 'edit-boundaries':
        openBoundaryEditor();
        break;
      case 'save-boundaries':
        saveBoundaries();
        break;
      case 'set-planning-mode':
        setPlanningMode(target.dataset.value);
        break;
      case 'generate-plan':
        generatePlan();
        break;
      case 'open-correction':
        openCorrectionSheet();
        break;
      case 'open-data-info':
        openDataInfoSheet();
        break;
      case 'edit-health-data':
        openHealthEditor();
        break;
      case 'save-health-data':
        saveHealthData();
        break;
      case 'read-device':
        readDeviceData();
        break;
      case 'load-demo-health':
        loadDemoHealthData();
        break;
      case 'apply-correction':
        state.correction = target.dataset.value;
        clearAiPlan();
        state.interactionLog.push({
          at: new Date().toISOString(),
          type: 'correction',
          value: state.correction
        });
        persist();
        closeSheet(false);
        render();
        toast('已经按你的修正调整');
        break;
      case 'close-sheet':
        closeSheet();
        break;
      case 'show-privacy':
        openPrivacySheet();
        break;
      case 'open-options':
        if (!state.settings.suggestions) {
          toast('你已暂停主动建议');
          return;
        }
        state.skippedIds = [];
        clearAiPlan();
        state.ai.fallbackUsed = true;
        state.screen = 'options';
        render();
        break;
      case 'generate-ai':
        generateAiPlan();
        break;
      case 'open-chat':
        openChat(state.ai.note || '');
        break;
      case 'send-chat':
        sendChat();
        break;
      case 'chat-starter':
        sendChat(target.dataset.value);
        break;
      case 'apply-chat-plan':
        applyChatPlan(target.dataset.value);
        break;
      case 'clear-chat':
        clearChat();
        break;
      case 'focus-ai': {
        const card = document.querySelector('[aria-label="AI 恢复向导"]');
        card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => document.getElementById('aiNote')?.focus(), 260);
        break;
      }
      case 'retry-ai':
        closeSheet(false);
        checkAiConnection().finally(() => {
          render();
          if (state.ai.status === 'ready') toast('AI 服务已连接');
          else openAiSetupSheet();
        });
        break;
      case 'open-offline-options':
        closeSheet(false);
        clearAiPlan();
        state.ai.fallbackUsed = true;
        state.skippedIds = [];
        state.tab = 'home';
        state.screen = 'options';
        render();
        break;
      case 'back-home':
        stopTimer();
        state.screen = 'home';
        state.tab = 'home';
        render();
        break;
      case 'back-options':
        stopTimer();
        state.skippedIds = [];
        state.screen = 'options';
        render();
        break;
      case 'back-run':
        state.screen = 'run';
        render();
        break;
      case 'choose-activity':
        chooseActivity(target.dataset.value);
        break;
      case 'next-set':
        skipRecommendationSet(target.dataset.value);
        break;
      case 'decline-suggestion':
        declineSuggestion();
        break;
      case 'start-timer':
        startTimer();
        break;
      case 'pause-timer':
        pauseTimer();
        break;
      case 'finish-run':
        stopTimer();
        state.screen = 'feedback';
        render();
        break;
      case 'feedback-choice':
        state.feedback[target.dataset.group] = target.dataset.value;
        render();
        break;
      case 'submit-feedback':
        submitFeedback();
        break;
      case 'view-map':
        state.tab = 'map';
        state.screen = 'home';
        render();
        break;
      case 'export':
        exportData();
        break;
      case 'reset':
        resetData();
        break;
      default:
        break;
    }
  }

  document.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      stopTimer();
      state.tab = tab.dataset.tab;
      state.screen = 'home';
      render();
      return;
    }

    const target = event.target.closest('[data-action]');
    if (!target) return;
    onAction(target.dataset.action, target);
  });

  document.addEventListener('change', (event) => {
    const input = event.target;
    if (input.id === 'icsInput') {
      importIcsFile(input.files && input.files[0]);
      input.value = '';
      return;
    }
    if (input.matches('[data-scenario-pin]')) {
      toggleHomeScenario(input.dataset.scenarioPin, input.checked, true);
      return;
    }
    if (input.matches('[data-memory]')) {
      const memory = state.aiMemory.find((item) => item.id === input.dataset.memory);
      if (memory) memory.enabled = input.checked;
      clearAiPlan();
      persist();
      render();
      toast(input.checked ? 'AI 将参考这条记忆' : 'AI 不再使用这条记忆');
      return;
    }
    if (input.matches('[data-setting]')) {
      state.settings[input.dataset.setting] = input.checked;
      if (input.dataset.setting === 'useHealth') clearAiPlan();
      if (input.dataset.setting === 'saveHistory' && !input.checked) {
        toast('本次仍可用，但之后的改动不会继续保存');
      }
      persist();
      render();
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'aiNote') {
      state.ai.note = event.target.value;
    }
    if (event.target.id === 'burdenRange') {
      state.feedback.burden = Number(event.target.value);
      const value = document.getElementById('burdenValue');
      if (value) value.textContent = state.feedback.burden + ' / 5';
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.target.id === 'chatInput' && event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendChat();
      return;
    }
    if (event.key === 'Escape' && !sheetWrap.hidden) closeSheet();
  });

  render();
  checkAiConnection().finally(() => {
    if (state.tab === 'home' && state.screen === 'home') render();
  });
})();

