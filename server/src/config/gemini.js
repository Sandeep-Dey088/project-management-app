import { GoogleGenerativeAI } from '@google/generative-ai';

let model = null;
let isAIConfigured = false;

if (process.env.GEMINI_API_KEY) {
  try {
    const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = ai.getGenerativeModel({ model: 'gemini-1.5-flash' });
    isAIConfigured = true;
    console.log('Gemini AI Service Configured Successfully.');
  } catch (error) {
    console.error('Error initializing Gemini AI, falling back to simulation:', error.message);
  }
} else {
  console.log('GEMINI_API_KEY missing. Falling back to AI Simulation Engine.');
}

// AI Simulators (Fallback response utilities)
const mockDescriptionGenerator = (title, context) => {
  return `### Task Objective
We need to finalize the execution structure for "${title}". This includes setting up our configurations, writing validations, and building our verification pipeline.

### Scope of Work
- **Analyze requirements**: Map out existing code interfaces.
- **Implementation**: Write the logic for "${title}" adhering to our modular guidelines.
- **Review**: Ensure proper security protocols and API schemas.

### Deliverables
1. Core features implemented and tested.
2. Verified integrations under ${context || 'the active project'}.
3. Proper documentation updated in task details.`;
};

const mockProjectSummarizer = (projectName, completed, total, activeMembers) => {
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  return `### Project Summary: ${projectName}
The project **${projectName}** is currently showing stable progress with a completion rate of **${completionRate}%** (${completed}/${total} tasks finished).

#### Active Contributor Workloads
There are **${activeMembers || 0} active members** currently coordinating workflows. The team shows high velocity in the engineering and review phases, but should monitor backlog accumulation.

#### Key Suggestions
- **Optimize bottleneck areas**: Check tasks that have been in 'In Review' status for more than 48 hours.
- **Rescheduling**: Align next sprints to distribute workload across available designers and backend leads.`;
};

const mockPrioritySuggestor = (title, description, dueDate) => {
  const lowerTitle = title.toLowerCase();
  const lowerDesc = (description || '').toLowerCase();
  
  let priority = 'medium';
  let reasoning = 'This task has typical coordination requirements and normal impact limits.';
  
  if (lowerTitle.includes('hotfix') || lowerTitle.includes('critical') || lowerTitle.includes('broken') || lowerTitle.includes('security') || lowerTitle.includes('auth')) {
    priority = 'urgent';
    reasoning = 'Critical terms detected (hotfix/auth/security/broken). Core system integrity depends on fast delivery.';
  } else if (lowerTitle.includes('deploy') || lowerTitle.includes('release') || lowerTitle.includes('launch') || lowerDesc.includes('blocker')) {
    priority = 'high';
    reasoning = 'Identified as a launch dependency or blocker. Action required to prevent developer idling.';
  } else if (lowerTitle.includes('refactor') || lowerTitle.includes('documentation') || lowerTitle.includes('clean') || lowerTitle.includes('comment')) {
    priority = 'low';
    reasoning = 'Relates to maintenance or refactoring. Can be handled asynchronously without affecting feature rollout.';
  }
  
  return { priority, reasoning };
};

const mockAIChatResponse = (message, context) => {
  const msg = message.toLowerCase();
  
  if (msg.includes('hello') || msg.includes('hi')) {
    return "Hello! I am your Zenith AI assistant. I can help you summarize project updates, write task specs, analyze workloads, or prioritize tasks. What would you like to build today?";
  }
  
  if (msg.includes('status') || msg.includes('project') || msg.includes('how are we doing')) {
    return "Based on active workspaces, you have 3 active projects. The completion velocity has increased by 12% this week. Keep an eye on overdue items in the 'Website Redesign' milestone.";
  }
  
  if (msg.includes('priority') || msg.includes('what should i do')) {
    return "I recommend sorting your tasks by 'Priority: High' or 'Due Date: Immediate'. You have two urgent tasks: 'Configure HTTP-Only Cookie Session' and 'Setup dnd-kit columns'. Would you like to review their details?";
  }
  
  return `I've analyzed your query: "${message}". In this workspace context, here's what we find:
1. **Scope Alignment**: Keep your tasks updated with descriptions.
2. **Resource Allocation**: Balance deadlines across team leads.
3. **AI Recommendation**: Try writing clear, modular acceptance checklists for new tasks to keep details trackable.`;
};

// AI Client Wrapper
export const aiService = {
  isConfigured: () => isAIConfigured,

  generateTaskDescription: async (title, context) => {
    if (isAIConfigured && model) {
      try {
        const prompt = `Write a professional markdown task description for a ticket titled "${title}" in a project context described as "${context || 'General Work'}" following Linear/Notion standards. Include Objectives, Scope of Work, and Deliverables.`;
        const result = await model.generateContent(prompt);
        return result.response.text();
      } catch (error) {
        console.error('Gemini error generating description, using mock fallback:', error);
      }
    }
    // Simulation fallback
    return mockDescriptionGenerator(title, context);
  },

  summarizeProjectProgress: async (projectName, completed, total, activeMembers) => {
    if (isAIConfigured && model) {
      try {
        const prompt = `Write a structured progress report for the project "${projectName}". The project has ${completed} completed tasks out of ${total} total tasks, and has ${activeMembers} active team members. Summarize progress velocity and offer 2 bullet points of advice. Use markdown.`;
        const result = await model.generateContent(prompt);
        return result.response.text();
      } catch (error) {
        console.error('Gemini error summarizing progress, using mock fallback:', error);
      }
    }
    // Simulation fallback
    return mockProjectSummarizer(projectName, completed, total, activeMembers);
  },

  suggestTaskPriority: async (title, description, dueDate) => {
    if (isAIConfigured && model) {
      try {
        const prompt = `Analyze the task details. Title: "${title}". Description: "${description || 'None'}". Due Date: "${dueDate || 'None'}". Suggest a priority from ('low', 'medium', 'high', 'urgent') and give a short 1-sentence reasoning. Output JSON format: { "priority": "...", "reasoning": "..." }`;
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        // Clean markdown JSON wrapper
        const cleanText = text.replace(/```json|```/g, '').trim();
        return JSON.parse(cleanText);
      } catch (error) {
        console.error('Gemini error suggesting priority, using mock fallback:', error);
      }
    }
    // Simulation fallback
    return mockPrioritySuggestor(title, description, dueDate);
  },

  chatWithAssistant: async (chatHistory, message, context) => {
    if (isAIConfigured && model) {
      try {
        // Compile system prompt and chat history
        const systemPrompt = `You are the Zenith AI Assistant. You help users manage tasks, optimize workflows, and structure project details in their workspace. Current context details: ${JSON.stringify(context || {})}. Respond helpfully and concisely using markdown.`;
        const chatSession = model.startChat({
          history: (chatHistory || []).map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }],
          })),
        });
        const result = await chatSession.sendMessage(`${systemPrompt}\n\nUser message: ${message}`);
        return result.response.text();
      } catch (error) {
        console.error('Gemini assistant chat error, using mock fallback:', error);
      }
    }
    // Simulation fallback
    return mockAIChatResponse(message, context);
  }
};
