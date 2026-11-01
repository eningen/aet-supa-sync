export type DialogueState = { level: 'acquaintance' | 'colleague' | 'friend' | 'close'; preferences: string[] };
export function dialogueState(): DialogueState;
export function rememberDialogue(message: string): DialogueState;
export function clearDialogue(): void;
export function serious(message: string): boolean;
export function conversationalLead(message: string, state: DialogueState): string;
export function dialogueReply(message: string, history: unknown[], state: DialogueState): string | null;