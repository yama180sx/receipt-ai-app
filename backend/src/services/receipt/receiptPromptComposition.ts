/** DBの指示と実行時データを区別して構成する。AI向けの調整指示はここに置かない。 */
export function composeReceiptPrompt(input: {
  systemPrompt: string;
  domainHints: Record<string, string> | null;
  repairPrompt?: string;
  previousResponse?: string;
}): string {
  let prompt = input.systemPrompt;
  if (input.domainHints) {
    const hints = Object.entries(input.domainHints).map(([key, value]) => `- ${key}: ${value}`).join('\n');
    prompt += `\n\n### 業態別特別指示:\n${hints}`;
  }
  if (input.repairPrompt !== undefined) {
    if (!input.repairPrompt.trim() || input.previousResponse === undefined) throw new Error('再解析プロンプトまたは前回結果がありません。');
    prompt += `\n\n${input.repairPrompt}\n\n${input.previousResponse}`;
  }
  return prompt;
}
