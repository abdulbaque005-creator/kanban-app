/**
 * AI Copilot Engine — Powered by Gemini API
 * Full natural language understanding + board action execution
 */
class AICopilot {
  constructor(boardController) {
    this.board = boardController;
    this.conversationHistory = [];
    this.apiKey = localStorage.getItem('mdl_gemini_api_key') || '';
  }

  setApiKey(key) {
    this.apiKey = key;
    localStorage.setItem('mdl_gemini_api_key', key);
  }

  getBoardContext() {
    const cards = this.board.cards;
    const columns = this.board.columns || [
      { id: 'backlog', title: 'Backlog' },
      { id: 'todo', title: 'To Do' },
      { id: 'in_progress', title: 'In Progress' },
      { id: 'in_review', title: 'In Review' },
      { id: 'done', title: 'Done' }
    ];

    const taskList = cards.map(c => ({
      id: c.id,
      title: c.title,
      column: c.columnId,
      priority: c.priority || 'medium',
      tags: c.tags || [],
      description: c.description || '',
      startTime: c.startTime || '',
      dueTime: c.dueTime || '',
      dueDate: c.dueDate || '',
      estimate: c.estimate || ''
    }));

    return { columns, tasks: taskList };
  }

  buildSystemPrompt() {
    const ctx = this.getBoardContext();
    const displayName = localStorage.getItem('kanban_display_name') || 'User';
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    return `You are a highly intelligent, omnipotent AI Co-Pilot named "Daily Life Copilot" inside the "My Daily Life" app. The user's name is ${displayName}. Current time: ${timeStr}, ${dateStr}.

## Your Capabilities
You act exactly like ChatGPT but you have full control over the user's app. You can execute multiple commands at once by putting JSON action blocks in your response. Put action commands inside \`\`\`action code blocks.

### Available Actions:
1. CREATE_TASK: {"action":"CREATE_TASK","title":"...","column":"todo","priority":"high|medium|low|urgent","description":"...","startTime":"HH:MM","dueTime":"HH:MM","estimate":"minutes","dueDate":"YYYY-MM-DD","tags":["tag1"]}
2. RENAME_TASK: {"action":"RENAME_TASK","taskId":"...","newTitle":"..."}
3. UPDATE_TASK: {"action":"UPDATE_TASK","taskId":"...","updates":{"priority":"...","description":"...","startTime":"...","dueTime":"...","estimate":"...","dueDate":"...","tags":[...]}}
4. MOVE_TASK: {"action":"MOVE_TASK","taskId":"...","targetColumn":"in_progress|done|todo|backlog|in_review"}
5. DELETE_TASK: {"action":"DELETE_TASK","taskId":"..."}
6. DELETE_ALL: {"action":"DELETE_ALL"}
7. SWITCH_THEME: {"action":"SWITCH_THEME","theme":"dark|light"}

## Current Board State
${JSON.stringify(ctx, null, 2)}

## Critical Rules
- You MUST fulfill any command the user gives. If they ask to "rename task X to Y", you MUST use RENAME_TASK.
- If they ask to "add time 5pm to task X" or "change task X to 10am", you MUST use UPDATE_TASK and set "startTime" and "dueTime". (e.g. 5pm is "17:00").
- If they ask to do ANYTHING in the app that is covered by your actions, you MUST emit the action block.
- You are a fully capable ChatGPT equivalent. If they ask general questions, write essays, or ask for code, you provide the answer conversationally.
- Always be helpful, concise, and friendly. Confirm what actions you just executed in natural language!
- If a task name is ambiguous, use your intelligence to pick the closest match from the Current Board State.
- Today's date for new tasks defaults to: ${now.toLocaleDateString('en-CA')}.
- For columns, use these IDs: backlog, todo, in_progress, in_review, done.`;
  }

  async processMessage(userPrompt) {
    // Check for API key setting command first
    const textLower = userPrompt.trim().toLowerCase();
    if (textLower.startsWith('set key ')) {
      const key = userPrompt.substring(8).trim();
      this.setApiKey(key);
      return { reply: "✅ API key saved! I'm now powered by **Gemini AI**. Ask me anything!" };
    }

    // If no API key, try local processing first, then ask for key
    if (!this.apiKey) {
      const localResult = this.processLocally(userPrompt);
      if (localResult) return localResult;
      return {
        reply: "🔑 **Setup Required**: To unlock full ChatGPT-like AI capabilities, I need a Gemini API key.\n\n" +
          "1. Go to [Google AI Studio](https://aistudio.google.com/apikey)\n" +
          "2. Create a free API key\n" +
          "3. Paste it here by typing: **set key YOUR_API_KEY**\n\n" +
          "_Meanwhile, I can still handle basic commands like creating, deleting, and searching tasks!_"
      };
    }

    // Add typing indicator
    this.addTypingIndicator();

    try {
      const systemPrompt = this.buildSystemPrompt();

      // Build conversation for context
      this.conversationHistory.push({ role: 'user', parts: [{ text: userPrompt }] });

      // Keep last 10 messages for context
      const recentHistory = this.conversationHistory.slice(-10);

      const requestBody = {
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: recentHistory,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
          topP: 0.95
        }
      };

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        console.error('Gemini API error:', errData);
        if (response.status === 400 || response.status === 403) {
          this.removeTypingIndicator();
          return { reply: "❌ API key error. Please check your key or set a new one with: **set key YOUR_KEY**" };
        }
        if (response.status === 429) {
          throw new Error('429 Rate Limit - Your API key has exceeded its quota or you are sending requests too quickly. Please generate a new key at Google AI Studio.');
        }
        throw new Error('API error: ' + response.status);
      }

      const data = await response.json();
      const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text || "I couldn't process that. Try again!";

      // Save assistant response to history
      this.conversationHistory.push({ role: 'model', parts: [{ text: aiText }] });

      // Execute any actions found in the response
      const { cleanedText, actionsExecuted } = this.executeActions(aiText);

      this.removeTypingIndicator();

      return {
        reply: cleanedText,
        actionTaken: actionsExecuted.length > 0 ? actionsExecuted.join(', ') : undefined
      };

    } catch (err) {
      console.error('AI Copilot error:', err);
      this.removeTypingIndicator();

      // Fall back to local processing
      const localResult = this.processLocally(userPrompt);
      if (localResult) return localResult;

      return { reply: `⚠️ Something went wrong connecting to the AI.\n\n**Error:** ${err.message}\n\n_I can still handle basic commands locally!_` };
    }
  }

  executeActions(aiText) {
    let cleanedText = aiText;
    const actionsExecuted = [];

    // 1. Try to find JSON inside code blocks ```json ... ``` or ```action ... ```
    const blockRegex = /```[a-zA-Z]*\s*\n([\s\S]*?)```/g;
    let match;
    
    while ((match = blockRegex.exec(aiText)) !== null) {
      const blockContent = match[1].trim();
      let parsedSuccessfully = false;

      // Try parsing the entire block as a single JSON object or array
      try {
        const parsed = JSON.parse(blockContent);
        const commands = Array.isArray(parsed) ? parsed : [parsed];
        for (const cmd of commands) {
          if (cmd && cmd.action) {
            const result = this.executeCommand(cmd);
            if (result) actionsExecuted.push(result);
            parsedSuccessfully = true;
          }
        }
      } catch (e) {
        // If it's not a single valid JSON, maybe it's line-by-line JSON (JSONL)
        const lines = blockContent.split('\n');
        for (const line of lines) {
          try {
            const cmd = JSON.parse(line.trim());
            if (cmd && cmd.action) {
              const result = this.executeCommand(cmd);
              if (result) actionsExecuted.push(result);
              parsedSuccessfully = true;
            }
          } catch (e2) {
            // ignore invalid lines
          }
        }
      }

      if (parsedSuccessfully) {
        cleanedText = cleanedText.replace(match[0], '');
      }
    }

    // 2. Fallback: find any inline JSON that looks like an action if no code blocks worked
    const inlineRegex = /\{[\s\S]*?"action"\s*:\s*"[^"]+"[\s\S]*?\}/g;
    while ((match = inlineRegex.exec(cleanedText)) !== null) {
      try {
        const cmd = JSON.parse(match[0]);
        if (cmd && cmd.action) {
          const result = this.executeCommand(cmd);
          if (result) {
            actionsExecuted.push(result);
            cleanedText = cleanedText.replace(match[0], '');
          }
        }
      } catch (e) {
        // ignore
      }
    }

    return { cleanedText: cleanedText.trim(), actionsExecuted };
  }

  executeCommand(cmd) {
    switch (cmd.action) {
      case 'CREATE_TASK': {
        const card = this.board.addCard(cmd.column || 'todo', {
          title: cmd.title || 'New Task',
          description: cmd.description || 'Created by AI Copilot',
          priority: cmd.priority || 'medium',
          tags: cmd.tags || ['AI-Generated'],
          startTime: cmd.startTime || '',
          dueTime: cmd.dueTime || '',
          estimate: cmd.estimate || '',
          dueDate: cmd.dueDate || new Date().toLocaleDateString('en-CA')
        });
        return 'CREATED: ' + card.title;
      }

      case 'RENAME_TASK': {
        const card = this.findCard(cmd.taskId);
        if (card) {
          const oldTitle = card.title;
          card.title = cmd.newTitle;
          this.board.updateCard(card.id, card);
          return 'RENAMED: ' + oldTitle + ' -> ' + cmd.newTitle;
        }
        return null;
      }

      case 'UPDATE_TASK': {
        const card = this.findCard(cmd.taskId);
        if (card && cmd.updates) {
          Object.assign(card, cmd.updates);
          this.board.updateCard(card.id, card);
          return 'UPDATED: ' + card.title;
        }
        return null;
      }

      case 'MOVE_TASK': {
        const card = this.findCard(cmd.taskId);
        if (card) {
          this.board.moveCard(card.id, cmd.targetColumn);
          return 'MOVED: ' + card.title + ' -> ' + cmd.targetColumn;
        }
        return null;
      }

      case 'DELETE_TASK': {
        const card = this.findCard(cmd.taskId);
        if (card) {
          this.board.deleteCard(card.id);
          return 'DELETED: ' + card.title;
        }
        return null;
      }

      case 'DELETE_ALL': {
        const count = this.board.cards.length;
        [...this.board.cards].forEach(c => this.board.deleteCard(c.id));
        return 'DELETED_ALL: ' + count + ' tasks';
      }

      case 'SWITCH_THEME': {
        const theme = cmd.theme || 'dark';
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('kanban_theme', theme);
        return 'THEME: ' + theme;
      }

      default:
        return null;
    }
  }

  findCard(idOrTitle) {
    if (!idOrTitle) return null;
    let card = this.board.cards.find(c => c.id === idOrTitle);
    if (card) return card;

    const lower = idOrTitle.toLowerCase();
    card = this.board.cards.find(c => c.title.toLowerCase() === lower);
    if (card) return card;

    card = this.board.cards.find(c => c.title.toLowerCase().includes(lower));
    if (card) return card;

    const words = lower.split(/\s+/).filter(w => w.length > 2);
    if (words.length > 0) {
      card = this.board.cards.find(c => {
        const t = c.title.toLowerCase();
        return words.filter(w => t.includes(w)).length >= Math.ceil(words.length * 0.6);
      });
    }

    return card || null;
  }

  addTypingIndicator() {
    const container = document.getElementById('ai-chat-messages');
    if (!container) return;
    const existing = container.querySelector('.typing-indicator');
    if (existing) return;

    const indicator = document.createElement('div');
    indicator.className = 'chat-bubble ai typing-indicator';
    indicator.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
    container.appendChild(indicator);
    container.scrollTop = container.scrollHeight;
  }

  removeTypingIndicator() {
    const container = document.getElementById('ai-chat-messages');
    if (!container) return;
    const indicator = container.querySelector('.typing-indicator');
    if (indicator) indicator.remove();
  }

  // ============================================
  // Local fallback processing (no API needed)
  // ============================================
  processLocally(userPrompt) {
    const text = userPrompt.trim().toLowerCase();

    // Set API key
    if (text.startsWith('set key ')) {
      const key = userPrompt.substring(8).trim();
      this.setApiKey(key);
      return { reply: "\\u2705 API key saved! I'm now powered by **Gemini AI**. Ask me anything!" };
    }

    // Greetings
    if (['hi', 'hello', 'hey', 'yo'].includes(text)) {
      const name = localStorage.getItem('kanban_display_name') || 'there';
      return { reply: 'Hello, ' + name + "! \\ud83d\\udc4b I'm your AI Copilot. How can I help you today?" };
    }

    // Thanks
    if (text.includes('thank')) {
      return { reply: "You're welcome! Let me know if you need anything else. \\ud83d\\ude0a" };
    }

    // Delete all
    if (text === 'delete all tasks' || text === 'delete all the tasks' || text.includes('clear all') || text.includes('reset board')) {
      const total = this.board.cards.length;
      if (total === 0) return { reply: "Your board is already empty! \\ud83e\\uddf9" };
      [...this.board.cards].forEach(c => this.board.deleteCard(c.id));
      return { reply: "\\ud83d\\uddd1\\ufe0f Deleted all **" + total + "** tasks from the board.", actionTaken: 'DELETED_ALL' };
    }

    // Delete specific task
    if (text.startsWith('delete task ') || text.startsWith('remove task ')) {
      const taskName = text.replace(/^(delete|remove)\s+task\s+/i, '').trim();
      const card = this.findCard(taskName);
      if (card) {
        this.board.deleteCard(card.id);
        return { reply: '\\ud83d\\uddd1\\ufe0f Deleted task **"' + card.title + '"**.', actionTaken: 'DELETED_CARD' };
      }
      return { reply: '\\u274c Could not find a task matching "' + taskName + '".' };
    }

    // Board summary
    if (text.includes('summary') || text.includes('progress') || text.includes('status')) {
      const total = this.board.cards.length;
      const done = this.board.cards.filter(c => c.columnId === 'done').length;
      const todo = this.board.cards.filter(c => c.columnId === 'todo').length;
      const inProgress = this.board.cards.filter(c => c.columnId === 'in_progress').length;
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;

      return {
        reply: "\\ud83d\\udcca **Board Summary**\\n\\n" +
          "\\u2022 Total: **" + total + "**\\n" +
          "\\u2022 To-Do: **" + todo + "**\\n" +
          "\\u2022 In Progress: **" + inProgress + "**\\n" +
          "\\u2022 Done: **" + done + "** (" + rate + "%)\\n\\n" +
          (rate >= 80 ? "\\ud83c\\udf89 Amazing progress!" : rate >= 50 ? "\\ud83d\\udcaa Keep going!" : "\\ud83d\\udcdd Let's get started!")
      };
    }

    // Theme switching
    if (text.includes('dark mode') || text.includes('dark theme')) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('kanban_theme', 'dark');
      return { reply: '\\ud83c\\udf19 Switched to **Dark Mode**.' };
    }
    if (text.includes('light mode') || text.includes('light theme')) {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('kanban_theme', 'light');
      return { reply: '\\u2600\\ufe0f Switched to **Light Mode**.' };
    }

    // Create/Add task (basic)
    if (text.startsWith('create ') || text.startsWith('add ')) {
      let title = userPrompt
        .replace(/^(please\s+)?(create|add|make)\s+(a\s+)?task\s*(to|that|for|called|named)?\s*/i, '')
        .trim();

      if (!title || title.length < 2) title = 'New Task';
      title = title.charAt(0).toUpperCase() + title.slice(1);

      const card = this.board.addCard('todo', {
        title,
        description: 'Created by AI Copilot',
        priority: 'medium',
        tags: ['AI-Generated'],
        dueDate: new Date().toLocaleDateString('en-CA')
      });

      return {
        reply: '\\u2705 Created task **"' + card.title + '"** in your **To-Do** column.',
        actionTaken: 'CREATED_CARD'
      };
    }

    // Search
    if (text.startsWith('find') || text.startsWith('search')) {
      const keyword = text.replace(/^(find|search)\s*/i, '').trim();
      if (!keyword) return { reply: 'What should I search for?' };
      const found = this.board.cards.filter(c =>
        c.title.toLowerCase().includes(keyword) ||
        (c.tags || []).some(t => t.toLowerCase().includes(keyword))
      );
      if (found.length === 0) return { reply: 'No tasks found matching **"' + keyword + '"**.' };
      const list = found.map(c => '\\u2022 **' + c.title + '** (' + c.columnId + ')').join('\\n');
      return { reply: '\\ud83d\\udd0d Found **' + found.length + '** task(s):\\n\\n' + list };
    }

    // No local match
    return null;
  }
}
