/**
 * Pure persistence & prompt-context helpers for ChatScreen (Incognito, Persona, Memory).
 */
export function shouldPersistChat({ incognito = false } = {}) {
  return !incognito;
}

export function buildEffectiveRagContext({
  ragContext = '',
  persona = null,
  memories = [],
  memoryEnabled = true,
  incognito = false,
} = {}) {
  const sections = [];
  if (persona?.system_prompt && String(persona.system_prompt).trim()) {
    sections.push(`Active persona (${persona.name || 'Custom'}):\n${persona.system_prompt.trim()}`);
  }
  if (!incognito && memoryEnabled && Array.isArray(memories) && memories.length > 0) {
    const activeLines = memories
      .filter((m) => m && m.enabled !== false && m.content)
      .map((m) => `- [${m.category || 'preference'}] ${String(m.content).trim()}`);
    if (activeLines.length > 0) {
      sections.push(`User saved instructions:\n${activeLines.join('\n')}`);
    }
  }
  if (ragContext && String(ragContext).trim()) {
    sections.push(String(ragContext).trim());
  }
  return sections.join('\n\n');
}
